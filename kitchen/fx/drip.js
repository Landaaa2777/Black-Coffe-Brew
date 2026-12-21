import { createCoffeeStreamMaterial, createImpactCrown } from './coffee-stream.js';

export function createDripFx({ THREE, nodes, fxGroup, liquidFx, getPreset }) {
  const v60ServerObj = (nodes.V60_Server || null);
  const v60DripperObj = nodes.V60_Dripper || null;
  const outlet = new THREE.Vector3();
  if (v60DripperObj?.geometry) {
    v60DripperObj.geometry.computeBoundingBox();
    outlet.y = v60DripperObj.geometry.boundingBox.min.y;
  }
  const POOL_SIZE = 18;
  const dropGeom = new THREE.SphereGeometry(0.0022, 10, 10);


  const optics = createCoffeeStreamMaterial();
  const dropMat = optics.material;
  const jetGeo = new THREE.CylinderGeometry(1, .63, 1, 14, 16, true);
  const jet = new THREE.Mesh(jetGeo, dropMat);
  jet.name = 'V60 extraction stream';
  // The kitchen measures even hidden meshes when building the walking area.
  // Keep the inactive jet at its physical size from the moment it enters the scene.
  jet.scale.set(.0019,.001,.0019);
  const crown = createImpactCrown();
  jet.visible = false;
  fxGroup.add(jet, crown);
  const initial = jetGeo.attributes.position.array.slice();
  const axis = new THREE.Vector3(), up = new THREE.Vector3(0,1,0);

  function updateJet(dt) {
    getSurfaceLevel(_surface);
    getDripTip(_tip);
    axis.subVectors(_tip,_surface);
    const length = axis.length();
    jet.visible = crown.visible = length > .001 && _tip.y > _surface.y;
    if (!jet.visible) return;
    jet.position.lerpVectors(_tip,_surface,.5);
    jet.quaternion.setFromUnitVectors(up,axis.normalize());
    const radius=.0019*Math.sqrt(state.rate/4.5);
    jet.scale.set(radius,length,radius);
    const pos=jetGeo.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=initial[3*i], y=initial[3*i+1], z=initial[3*i+2];
      const t=.5-y, phase=t*12.-optics.time.value*9.;
      const variation=.052*Math.sin(phase+2*Math.atan2(z,x));
      pos.setXYZ(i,x*(1+variation)+.38*t*Math.sin(phase),y,z*(1-variation)+.15*t*Math.cos(phase));
    }
    pos.needsUpdate=true;
    crown.position.copy(_surface);
    crown.rotation.y=.18*Math.sin(optics.time.value*11);
    crown.scale.setScalar(.92+.13*Math.sin(optics.time.value*17));
    state.nextImpact-=dt;
    if(state.nextImpact<=0){
      liquidFx.splash('Server_Coffee',.55,_surface);
      state.nextImpact=.17/getPreset().particleBudget;
    }
  }

  const drops = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(dropGeom, dropMat);
    mesh.visible = false;
    fxGroup.add(mesh);
    drops.push({ mesh, active: false, vy: 0, forming: 0, growTime: 0, radius: 1 });
  }

  const impactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.005, 0.0062, 24),
    new THREE.MeshBasicMaterial({
      color: 0x6e3a1c,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  impactRing.rotation.x = -Math.PI * 0.5;
  impactRing.visible = false;
  fxGroup.add(impactRing);

  const _tip = new THREE.Vector3();
  const _surface = new THREE.Vector3();

  const state = {
    active: false,
    rate: 4.5, // gotas por segundo
    spawnAccum: 0,
    interval: 1,
    splashTimer: 0,
    nextImpact: 0,
  };

  function getDripTip(out) {
    if (v60DripperObj) {
      return v60DripperObj.localToWorld(out.copy(outlet));
    }
    return out.set(0.54, 1.068, -1.60);
  }

  function getSurfaceLevel(out) {
    if (liquidFx.getSurfaceWorldPosition('Server_Coffee', out)) return out;
    if (v60ServerObj) {
      v60ServerObj.getWorldPosition(out);
      out.y += 0.007;
      return out;
    }
    return out.set(0.54, 0.953, -1.60);
  }

  function spawnDrop() {
    let slot;
    const limit = Math.ceil(POOL_SIZE * getPreset().particleBudget);
    for (let i = 0; i < limit; i++) { if (!drops[i].active) { slot = drops[i]; break; } }
    if (!slot) return;
    getDripTip(_tip);
    slot.active = true;
    slot.vy = 0.035;
    slot.forming = 0;
    slot.growTime = 0.045 + 0.055*Math.random();
    slot.radius = 0.82 + 0.28*Math.random();
    slot.mesh.position.set(
      _tip.x + (Math.random() - 0.5) * 0.0014,
      _tip.y,
      _tip.z + (Math.random() - 0.5) * 0.0014
    );
    slot.mesh.scale.set(0.9, 1.2, 0.9);
    slot.mesh.visible = true;
  }

  return {
    // `strength`: 1 is filter coffee; 0, plain water.
    start(rate = 4.5, strength = 1) {
      state.rate = Math.max(0.5, rate);
      optics.strength.value = strength;
      state.active = true;
    },
    stop() {
      state.active = false;
      jet.visible = crown.visible = false;
    },
    reset() {
      state.active = false;
      jet.visible = crown.visible = false;
      state.spawnAccum = 0;
      state.interval = 1;
      state.splashTimer = 0;
      impactRing.visible = false;
      for (const d of drops) {
        d.active = false;
        d.vy = 0;
        d.mesh.visible = false;
      }
    },
    update(dt) {
      optics.time.value+=dt;
      const finalDrops = liquidFx.getFill('Server_Coffee') >= .70;
      const coherent = state.active && state.rate >= 3 && !finalDrops;
      if (coherent) updateJet(dt);
      else jet.visible = crown.visible = false;
      if (state.active && !coherent) {
        state.spawnAccum += dt * (finalDrops ? Math.min(2.4,state.rate) : state.rate) * getPreset().particleBudget;
        while (state.spawnAccum >= state.interval) {
          state.spawnAccum -= state.interval;
          state.interval = 0.62 + 0.78*Math.random();
          spawnDrop();
        }
      }

      getSurfaceLevel(_surface);

      for (const d of drops) {
        if (!d.active) continue;
        if (d.forming < d.growTime) {
          d.forming += dt;
          const size = Math.cbrt(Math.min(1, d.forming/d.growTime))*d.radius;
          d.mesh.scale.set(size, size*1.18, size);
          getDripTip(_tip);
          d.mesh.position.copy(_tip);
          d.mesh.position.y -= 0.002*size;
          continue;
        }
        d.vy += 9.81 * dt;
        d.mesh.position.y -= d.vy * dt;

        const stretch = Math.min(2.4, 1.1 + d.vy * 0.65);
        const width = d.radius/Math.sqrt(stretch);
        d.mesh.scale.set(width, d.radius*stretch, width);

        if (d.mesh.position.y <= _surface.y) {
          d.active = false;
          d.mesh.visible = false;
          d.mesh.position.y = _surface.y;
          liquidFx.splash('Server_Coffee', 0.34, d.mesh.position);
          state.splashTimer = 0.28;
          impactRing.position.set(d.mesh.position.x, _surface.y + 0.001, d.mesh.position.z);
          impactRing.scale.setScalar(0.35);
          impactRing.material.opacity = 0.52;
          impactRing.visible = !nodes.Server_Coffee;
        }
      }

      if (state.splashTimer > 0) {
        state.splashTimer = Math.max(0, state.splashTimer - dt);
        const t = 1 - state.splashTimer / 0.28;
        impactRing.scale.setScalar(0.35 + t * 1.45);
        impactRing.material.opacity = 0.52 * (1 - t);
        if (state.splashTimer === 0) {
          impactRing.visible = false;
        }
      }
    },
  };
}
