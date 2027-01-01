import { Vector3 } from 'three';
import { BACK } from './deeper.js';
import { buildExtinguisher } from './extinguisher.js';
import { createFoam, RANGE } from './foam.js';

// A six-litre canister. Keep the charge in ml, independent of visual quality.
const CAPACITY = 6000, RATE = 400;

export function createSuppression(k, fire) {
  const model = buildExtinguisher(k), {node, muzzle} = model;
  const foam = createFoam(k, (at, seconds) => fire.foam(at, RATE * seconds));
  const rack = k.scene.getObjectByName('Kitchen_FX_Group');
  // Keep the coiled hose clear of the electric brewer's paper filter.
  node.position.set(-1.80, 1.201, -1.50 - BACK);
  node.rotation.y = .25;
  rack.add(node);
  k.nodes.Extinguisher = node;
  let charge = CAPACITY, pressed = false, firing = false;
  const body = {name:'Extinguisher', mat:'metal', push:true, mass:2.4, load:()=>charge/1000, rise:-.065};
  const eye = new Vector3(), view = new Vector3(), aim = new Vector3(), source = new Vector3();
  const direction = new Vector3(), path = new Vector3(), end = new Vector3();
  const cast = (from, dir, length) => fire.sight(from, dir, length, body.name);

  // A free pour can reach a visible patch under the crosshair just like
  // a burning surface. Vessels, obstructions and gravity still intercept it.
  let rinsing = null, lift = 0;
  const rinseAt = new Vector3();
  function rinsePose(dt, name, grip, pressed) {
    rinsing = null;
    if (!foam.active && lift===0) return null;
    k.camera.getWorldPosition(eye);
    k.camera.getWorldDirection(view);
    if (pressed && foam.active && !(fire.power>.02 && fire.aimed(eye,view))) {
      const target = fire.sight(eye,view,2.3,name)?.point;
      if (target && foam.touches(eye,target)) {
        rinseAt.copy(target);
        rinsing = name;
      }
    }
    // Looking down at a counter would otherwise put the spout below it.
    // Lift before the usual hand collision checks, never move the liquid.
    const rise = rinsing ? Math.max(0,Math.min(eye.y-.13,rinseAt.y+.4)-grip.y) : 0;
    lift += (rise-lift)*(1-Math.exp(-dt*16));
    if (!rise && lift<.001) lift = 0;
    grip.y += lift;
    return rinsing ? rinseAt : null;
  }
  function aimWater(name, lip, velocity) {
    if (rinsing!==name || k.nodes[name]?.parent!==k.camera || lip.y-rinseAt.y<.02) return;
    const fall = Math.sqrt(2*(lip.y-rinseAt.y)/9.81);
    velocity.set((rinseAt.x-lip.x)/fall,0,(rinseAt.z-lip.z)/fall).clampLength(0,2.4);
  }
  k.fx.shatter.setFoam({aimWater, wash:foam.wash, active:()=>foam.active});

  // The crosshair chooses where to point the hose. Only the unobstructed
  // path from the nozzle to the first visible surface can deliver foam.
  function trace() {
    muzzle.getWorldPosition(source);
    path.subVectors(source, eye);
    const reach = path.length();
    if (cast(eye, path.normalize(), reach)) return false;
    path.subVectors(aim, source).normalize();
    if (path.dot(view) <= 0) return false;
    return cast(source, path, RANGE);
  }

  function update(dt) {
    const held = node.parent === k.camera;
    const open = pressed && held && charge > 0;
    pressed = false;
    if (held) {
      k.camera.getWorldPosition(eye);
      k.camera.getWorldDirection(view);
      const target = cast(eye, view, RANGE + 1.5);
      if (target) aim.copy(target.point);
      else aim.copy(eye).addScaledVector(view, RANGE + 1.5);
      direction.subVectors(aim, muzzle.getWorldPosition(source)).normalize();
    }
    model.pose(dt, held, open, direction, charge / CAPACITY);
    const hit = open && trace();
    firing = open && hit !== false;
    const seconds = firing ? Math.min(charge / RATE, dt) : 0;
    if (firing) {
      charge -= seconds * RATE;
      if (charge < 1e-6) charge = 0;
      if (hit) end.copy(hit.point);
      else end.copy(source).addScaledVector(path, RANGE);
    }
    foam.update(dt, source, end, hit?.normal ?? null, seconds, hit?.mesh ?? null);
  }

  function reset() {
    charge = CAPACITY;
    lift = 0;
    rinsing = null;
    pressed = firing = false;
    foam.reset();
  }
  return {
    body, node, muzzle, update, reset, rinsePose,
    audio:{nozzle:source,...foam.audio},
    get hasFoam() { return foam.active; },
    press(on) { pressed = !!on; },
    get firing() { return firing; },
    get ml() { return charge; },
    get remaining() { return charge / CAPACITY; }
  };
}
