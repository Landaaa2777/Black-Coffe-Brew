import { createSurface } from './surface.js';
import { createAeration, shakeDetector } from './aeration.js';
import { vessels, MOKA_BASE } from './spill.js';
import { PURE, DOSE, DRINK_GLSL, drinkUniforms, showLook, mixture, copyMix, stirIn, kindOf, makeLook, lookOf } from './blend.js';

// What the recipes and the kitchen itself put in each vessel.
const BASE={Cup_Coffee:'espresso',WaterCarafe_Water:'water',MilkBottle_Milk:'milk',SyrupCaramel_Liquid:'caramel',
  SyrupVanilla_Liquid:'vanilla',MokaPot_Water:'water',MokaPot_Coffee:'moka'};
// Millilitres when full, and the inner radius of those that stand open to what falls from above.
const CAPACITY=Object.fromEntries([...Object.values(vessels),MOKA_BASE].map(([id,,m3])=>[id,m3*1e6]));
const OPEN={Cup_Coffee:.04,Mug_Coffee:.037,Server_Coffee:.034,WaterCarafe_Water:.037};
const STEEP=2.5;          // seconds for the grounds to give two thirds of what they have

// --- Liquids (Gemini, encargo 7) ---
export function createLiquidController({ nodes, fxGroup, DYNAMIC_LAYER, THREE, getPreset }) {
  const LIQUID_NAMES = [
    'Cup_Coffee',
    'Server_Coffee',
    'FrenchPress_Coffee',
    'Mug_Coffee',
    'WaterCarafe_Water',
    'MilkBottle_Milk',
    'SyrupCaramel_Liquid',
    'SyrupVanilla_Liquid',
    'MokaPot_Water',
    'MokaPot_Coffee',
  ];

  const KIND_STYLES = {
    water: {
      color: 0xe6f2f6,
      emissive: 0x0b161b,
      roughness: 0.05,
      metalness: 0.0,
      transmission: 0.72,
      opacity: 0.56,
      transparent: true,
      ior: 1.333,
      meniscusColor: 0xf4fbfd,
      meniscusOpacity: 0.42,
      waveDamping: 5.4,
      waveFreq: 18.5,
      tiltSensitivity: 0.75,
    },
    coffee: {
      color: 0x2a1207,
      emissive: 0x090301,
      roughness: 0.11,
      metalness: 0.0,
      // opaque: three leaves transmissive objects out of what glass shows behind it,
      // so coffee with any transmission looked grey through the press and the server
      transmission: 0.0,
      opacity: 0.96,
      transparent: false,
      ior: 1.34,
      meniscusColor: 0x5c3318,
      meniscusOpacity: 0.65,
      waveDamping: 6.2,
      waveFreq: 16.0,
      tiltSensitivity: 0.80,
    },
    crema: {
      color: 0xb67135,
      emissive: 0x160a03,
      roughness: 0.24,
      metalness: 0.0,
      transmission: 0.0,
      opacity: 1.0,
      transparent: false,
      ior: 1.36,
      meniscusColor: 0xd99b56,
      meniscusOpacity: 0.88,
      waveDamping: 8.5,
      waveFreq: 13.0,
      tiltSensitivity: 0.52,
    },
    milk: {
      color: 0xf6f0e4,
      emissive: 0x14120e,
      roughness: 0.18,
      metalness: 0.0,
      transmission: 0.0,
      opacity: 1.0,
      transparent: false,
      ior: 1.35,
      meniscusColor: 0xfffcf5,
      meniscusOpacity: 0.85,
      waveDamping: 7.4,
      waveFreq: 14.5,
      tiltSensitivity: 0.64,
    },
    syrup_caramel: {
      color: 0x6b2b0a,
      emissive: 0x120501,
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.48,
      opacity: 0.90,
      transparent: true,
      ior: 1.44,
      meniscusColor: 0x9c4819,
      meniscusOpacity: 0.72,
      waveDamping: 12.0,
      waveFreq: 9.0,
      tiltSensitivity: 0.35,
    },
    syrup_vanilla: {
      color: 0xd49638,
      emissive: 0x180f03,
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.55,
      opacity: 0.86,
      transparent: true,
      ior: 1.42,
      meniscusColor: 0xebd08a,
      meniscusOpacity: 0.68,
      waveDamping: 11.5,
      waveFreq: 9.5,
      tiltSensitivity: 0.38,
    },
  };

  const DEFAULT_INITIAL_FILL = {
    Cup_Coffee: 0.0,
    Server_Coffee: 0.0,
    FrenchPress_Coffee: 0.0,
    Mug_Coffee: 0.0,
    WaterCarafe_Water: 0.82,
    MilkBottle_Milk: 0.78,
    SyrupCaramel_Liquid: 0.86,
    SyrupVanilla_Liquid: 0.88,
    MokaPot_Water: 0.0,
    MokaPot_Coffee: 0.0,
  };

  const states = new Map();
  // How the shade and the reflections see a liquid: its surface and its side, up to the level.
  const plain = (clippingPlanes,side) => new THREE.MeshNormalMaterial({clippingPlanes,side,blending:THREE.NoBlending});
  const surfaceNormals = plain(null,THREE.DoubleSide);
  const aeration = createAeration({ fxGroup, DYNAMIC_LAYER, getPreset });
  // The glass pass uses the very same world-space cut as the liquid mesh.
  const waterPlane = new THREE.Vector4(0,0,0,-1);
  const planes = {WaterCarafe_Water:waterPlane,Server_Coffee:waterPlane.clone(),FrenchPress_Coffee:waterPlane.clone()};
  const _worldPos = new THREE.Vector3();
  const _transpose = new THREE.Matrix3();
  const _vel = new THREE.Vector3();
  const _upWorld = new THREE.Vector3();
  const _localNormal = new THREE.Vector3();
  const _worldNormal = new THREE.Vector3();
  const _surfaceWorld = new THREE.Vector3();
  const _quatWorld = new THREE.Quaternion();
  const _impact = new THREE.Vector3();
  const _scaleWorld = new THREE.Vector3();

  function inferKind(name, mesh) {
    const raw = (mesh?.userData?.liquid_kind || mesh?.parent?.userData?.liquid_kind || '').toString().toLowerCase();
    if (raw && KIND_STYLES[raw]) return raw;
    if (name === 'Cup_Coffee') return 'crema';
    if (name === 'WaterCarafe_Water') return 'water';
    if (name === 'MilkBottle_Milk') return 'milk';
    if (name === 'SyrupCaramel_Liquid') return 'syrup_caramel';
    if (name === 'SyrupVanilla_Liquid') return 'syrup_vanilla';
    return 'coffee';
  }

  function registerMesh(name, mesh) {
    if (!mesh || !mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    const minY = bb ? bb.min.y : 0.0;
    const maxY = bb ? bb.max.y : 0.08;
    const height = Math.max(0.004, maxY - minY);
    const radius = bb
      ? Math.max(0.008, Math.max(Math.abs(bb.max.x), Math.abs(bb.min.x), Math.abs(bb.max.z), Math.abs(bb.min.z)))
      : 0.036;

    if (/^(Cup|Mug)_Coffee$/.test(name)) {
      mesh.scale.x *= .975;
      mesh.scale.z *= .975;
    }
    const kind = inferKind(name, mesh);
    const style = KIND_STYLES[kind] || KIND_STYLES.coffee;
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);

    // Clonar material para aislar clippingPlanes y propiedades físicas por recipiente
    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const mat = srcMat?.isMeshPhysicalMaterial ? srcMat.clone() : new THREE.MeshPhysicalMaterial();
    if (srcMat?.isMeshStandardMaterial && !srcMat.isMeshPhysicalMaterial) {
      THREE.MeshStandardMaterial.prototype.copy.call(mat, srcMat);
    }
    mat.side = THREE.DoubleSide;
    mat.clippingPlanes = [clipPlane];
    mat.clipShadows = true;
    // Coffee is dark all the way down: the grounds crust and the crema belong to the
    // surface only (the cap below), so the body drops its texture.
    const capMap = mat.map || null;
    if (kind === 'coffee' || kind === 'crema') {
      mat.map = null;
      mat.color.setHex(KIND_STYLES.coffee.color);
    } else if (!mat.map) {
      mat.color.setHex(style.color);
    }
    if (mat.emissive) mat.emissive.setHex(style.emissive);
    mat.roughness = style.roughness;
    mat.metalness = style.metalness;
    if ('transmission' in mat) mat.transmission = style.transmission;
    if ('ior' in mat) mat.ior = style.ior;
    mat.transparent = style.transparent;
    mat.opacity = style.opacity;
    if (kind === 'milk') {
      mat.transmission = 0.05;
      mat.thickness = 0.008;
      mat.attenuationColor.setHex(0xffefd8);
      mat.attenuationDistance = 0.012;
    }
    mat.depthWrite = kind !== 'water' && !kind.startsWith('syrup');
    // The separate wall pass refracts this fully composited liquid, including
    // the transparent amber edge. No nested three.js transmission surfaces.
    mat.transmission = 0;
    if (kind === 'water' || kind.startsWith('syrup')) {
      mat.side = THREE.FrontSide;
      mat.transparent = true;
      mat.opacity = kind === 'water' ? 0.13 : 0.63;
    }
    const opticalLevel = {value:minY};
    // One shader for all of them: light lost along its way through what is in the vessel.
    const bore = Math.min(.11,2*radius), drink = drinkUniforms(), bodyOwn = {value:0};
    mat.side = THREE.FrontSide;
    mat.transparent = true;
    if (kind !== 'milk') mat.color.setRGB(.8,.8,.8);
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,drink,{opticalLevel,fxBore:{value:bore},fxBodyOwn:bodyOwn});
      shader.vertexShader = 'varying vec3 vLiquid;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vLiquid = position;');
      shader.fragmentShader = 'uniform float opticalLevel,fxBore,fxBodyOwn; varying vec3 vLiquid;\n'+DRINK_GLSL+shader.fragmentShader
        .replace('#include <opaque_fragment>',`
          float facing = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float way = max(.004,facing*min(fxBore,.04+2.4*max(0.,opticalLevel-vLiquid.y)));
          vec3 light = totalDiffuse/max(vec3(.02),diffuseColor.rgb);
          float streak = inkStreaks(vLiquid);
          vec4 drink = inkDrink(way,streak,light*vec3(.017,.037,.039)+totalSpecular*1.65+vec3(.008,.02,.025),
            .085+.46*pow(1.-facing,3.),vec3(.68,.62,.54),light,.17+.05*light);
          drink.rgb = drink.rgb*drink.a+totalSpecular*.75*clamp((drink.a-.5)*2.,0.,1.);
          vec4 own = vec4(outgoingLight*diffuseColor.a,diffuseColor.a);
          own = mix(vec4(drink.rgb,drink.a),own,fxBodyOwn);
          outgoingLight = own.rgb/max(own.a,.001);
          diffuseColor.a = own.a;
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'kitchen-drink';
    if (name === 'WaterCarafe_Water') {
      mat.clearcoat=.95;
      mat.clearcoatRoughness=.045;
      mat.roughness=.042;
    }
    if (name === 'Server_Coffee' || name === 'FrenchPress_Coffee') {
      mat.roughness = 0.31;
      mat.envMapIntensity = .29;
      mat.clearcoat = 0.06;
    }
    mat.needsUpdate = true;
    mesh.material = mat;
    mesh.layers.enable(DYNAMIC_LAYER);

    // Superficie superior dinámica (menisco/espuma que se inclina y ondea con el muelle)
    const capMat = new THREE.MeshPhysicalMaterial({
      color: style.meniscusColor,
      transmission: 0,
      thickness: 0.009, ior: style.ior,
      emissive: style.emissive,
      roughness: Math.min(0.95, style.roughness + 0.14),
      metalness: 0.0,
      transparent: true,
      opacity: style.meniscusOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    // Coffee, crema and milk are opaque: a see-through surface showed the inside of the
    // volume below it. Black coffee is near black and glossy from above.
    if (kind === 'coffee' || kind === 'crema' || kind === 'milk') {
      capMat.transparent = false;
      capMat.opacity = 1;
      capMat.depthWrite = true;
    }
    if (kind === 'coffee') {
      capMat.color.setHex(0x1c0c05);
      capMat.roughness = .24;
      capMat.envMapIntensity = .46;
      capMat.specularIntensity = .72;
    }
    if (capMap && (kind === 'crema' || name === 'FrenchPress_Coffee')) {
      capMat.map = capMap;
      // the press crust is the generated foam texture, darkened to sit on black coffee
      capMat.color.setHex(kind === 'crema' ? 0xffffff : 0x6e5040);
      capMat.roughness = kind === 'crema' ? 0.49 : 0.26;
    }
    // Any of them may be diluted later: changing this then would compile a new program.
    capMat.transparent = true;
    if(name==='WaterCarafe_Water'){
      capMat.color.setRGB(.27,.38,.39,THREE.SRGBColorSpace);
      capMat.opacity=.46;
      capMat.roughness=.055;
      capMat.clearcoat=.95;
      capMat.clearcoatRoughness=.04;
      capMat.side=THREE.DoubleSide;
    }
    const surface = createSurface(THREE, mesh, capMat, kind, radius);
    const capMesh = surface.mesh;
    capMesh.name = `${name}_MeniscusCap`;
    capMesh.layers.enable(DYNAMIC_LAYER);
    capMesh.renderOrder = 3;
    fxGroup.add(capMesh);

    mesh.updateWorldMatrix(true, false);
    const initPos = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);

    const initialFill = DEFAULT_INITIAL_FILL[name] ?? 0.0;
    const state = {
      name,
      mesh,
      capMesh,
      surface,
      clipPlane,
      bodyNormals:plain([clipPlane],THREE.FrontSide),
      opticalLevel,
      drink,
      bodyOwn,
      roughness:capMat.roughness,
      base:PURE[BASE[name]||'coffee'],
      mix:mixture(PURE[BASE[name]||'coffee']),     // what is in it
      look:makeLook(),seen:makeLook(),             // the colour that gives, and the one on screen
      stale:true,steep:0,swirl:0,own:1,
      kind,
      style,
      minY,
      maxY,
      height,
      radius,
      isCup: /^(Cup|Mug)_Coffee$/.test(name),
      fill: initialFill,
      targetFill: initialFill,
      // Muelle 2D de oleaje (ángulos en radianes respecto a la vertical del mundo)
      sloshX: 0,
      sloshZ: 0,
      sloshVelX: 0,
      sloshVelZ: 0,
      prevUp: new THREE.Vector3(0, 1, 0),
      prevPos: initPos.clone(),
      prevVel: new THREE.Vector3(),
      shake: surface.bottled ? shakeDetector() : null,
      shaking: 0,
      churn: 0,
      waveDelay: 0,
      initialized: false,
    };

    states.set(name, state);
    applyFillVisibility(state);
  }

  function applyFillVisibility(st) {
    const visible = st.fill > 0.003;
    if (!visible) { st.stale=true; planes[st.name]?.set(0,0,0,-1); }
    if (!visible && st.surface.bottled) {
      aeration.clear(st);
      st.shake.reset();
      st.shaking=st.churn=st.waveDelay=0;
    }
    st.mesh.visible = visible;
    st.capMesh.visible = visible;
    // Asegurar que la escala en Y quede en 1 (el juego antiguo escalaba Y)
    if (Math.abs(st.mesh.scale.y - 1.0) > 1e-4) {
      st.mesh.scale.y = 1.0;
    }
  }

  for (const name of LIQUID_NAMES) {
    if (nodes[name]) registerMesh(name, nodes[name]);
  }

  function setFill(name, value) {
    const st = states.get(name);
    if (!st) return;
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    if (clamped === 0) {st.fill=0;restoreContent(st);}
    // Raised by the recipe itself: the vessel's own drink.
    else if (clamped > st.targetFill) add(st,st.base,clamped-st.targetFill);
    st.targetFill = clamped;
    applyFillVisibility(st);
  }
  function add(st,mix,amount){
    if(!st.targetFill){copyMix(st.mix,mix);st.swirl=0;return;}
    const apart=stirIn(st.mix,st.targetFill,mix,amount);
    st.swirl=Math.min(1,st.swirl+Math.min(1,apart)*amount/st.targetFill*5);
  }

  function restoreContent(st){
    copyMix(st.mix,st.base);st.steep=st.swirl=0;st.stale=true;
  }
  // Poured in by hand: `mix` is what it carries (blend.js), or the plain `kind`. It blends by
  // volume with what is there, so coffee darkens the water it falls into little by little.
  function receive(name,kind,amount,mix=PURE[kind]||PURE.water){
    const st=states.get(name);
    if(!st||amount<=0)return 0;
    const taken=Math.min(amount,1-st.targetFill);
    if(taken<=0)return 0;
    add(st,mix,taken);
    st.targetFill+=taken;
    applyFillVisibility(st);
    return taken;
  }
  // As much again passes through a full vessel: what is in it blends with that. Returns the blend.
  function rinse(name,ml,mix){
    const st=states.get(name);if(!st||st.targetFill<=0)return null;
    const full=st.targetFill*CAPACITY[name],apart=stirIn(st.mix,full,mix,ml);
    st.swirl=Math.min(1,st.swirl+Math.min(1,apart)*ml/full*5);
    return st.mix;
  }
  // Grounds under the water give their coffee to it, and the water changes colour.
  let grounds=null;
  const PRESS='FrenchPress_Coffee';
  function infuse(st,dt){
    if(st.name===PRESS)st.steep=(grounds?.('FrenchPress')||0)*1000;
    if(st.steep<.05)return;
    const ml=st.targetFill*CAPACITY[st.name],goal=Math.min(1.5,st.steep/ml/DOSE);
    if(goal<=st.mix.coffee)return;
    const gained=(goal-st.mix.coffee)*(1-Math.exp(-dt/STEEP));
    st.mix.coffee+=gained;
    st.swirl=Math.max(st.swirl,Math.min(.8,(goal-st.mix.coffee)*.9));
  }
  // A grain of ground coffee falling through the surface of an open vessel stays in it.
  function swallow(from,to,grams){
    for(const st of states.values()){
      if(st.name===PRESS||!st.mesh.visible||st.fill<.01||!OPEN[st.name])continue;
      const y=st.capMesh.matrixWorld.elements[13]+st.minY+st.fill*st.height;
      if(from.y<y||to.y>y)continue;
      _impact.copy(to);st.mesh.worldToLocal(_impact);
      if(Math.hypot(_impact.x,_impact.z)>OPEN[st.name])continue;
      let hidden=false;
      for(let o=st.mesh;o;o=o.parent)if(!o.visible)hidden=true;
      if(hidden)continue;
      st.steep+=grams;
      return true;
    }
    return false;
  }
  // The colour on the screen follows what is in the vessel, a moment behind.
  function tint(st,dt){
    infuse(st,dt);
    const {mix,base,look,seen,drink,surface:{uniforms}}=st,f=st.stale?1:1-Math.exp(-dt*4.2);
    st.stale=false;
    lookOf(mix,look);
    seen.absorb.lerp(look.absorb,f);seen.tone.lerp(look.tone,f);seen.cloud+=(look.cloud-seen.cloud)*f;
    st.swirl*=Math.exp(-dt*.62);
    const strange=Math.max(Math.abs(mix.milk-base.milk),Math.abs(mix.caramel-base.caramel),Math.abs(mix.vanilla-base.vanilla));
    // Bottles show their own look only while nothing else is in them; coffee down to a point.
    let own=1-THREE.MathUtils.smoothstep(strange,0,.06);
    if(base.coffee)own*=THREE.MathUtils.smoothstep(mix.coffee/base.coffee,.42,.92);
    else own*=1-THREE.MathUtils.smoothstep(mix.coffee,0,.03);
    if(st.name===PRESS&&st.steep>.05)own=Math.max(own,.85*THREE.MathUtils.smoothstep(mix.coffee,.05,.5));
    st.own+=(own-st.own)*f;
    for(const u of [uniforms,drink]){
      showLook(u,seen);
      u.fxSwirl.value=st.swirl;u.fxClock.value=uniforms.fxTime.value;
    }
    uniforms.fxOwn.value=st.own;
    st.bodyOwn.value=base.milk?st.own:0;
    st.capMesh.material.roughness=THREE.MathUtils.lerp(.052,st.roughness,Math.max(st.own,Math.min(1,seen.absorb.y/40),seen.cloud));
  }
  // Coffee and milk hide what is behind them, also for the shade in the corners and the
  // reflections: without this the base of the press and the foot of its handle showed through.
  function drawNormals(renderer,camera) {
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    for (const st of states.values()) {
      if(st.fill<=.003||Math.max(st.seen.absorb.y/24,st.seen.cloud/.6)<1)continue;
      let shown=true;
      for(let o=st.mesh.parent;o;o=o.parent)shown&&=o.visible;
      if(!shown)continue;
      for(const [mesh,normals] of [[st.mesh,st.bodyNormals],[st.capMesh,surfaceNormals]]){
        const {material,visible}=mesh;
        mesh.material=normals;mesh.visible=true;
        renderer.render(mesh,camera);
        mesh.material=material;mesh.visible=visible;
      }
    }
    renderer.autoClear=auto;
  }
  function getFill(name) {
    const st = states.get(name);
    return st ? st.targetFill : 0;
  }

  function splash(name, strength = 1.0, worldPoint) {
    const st = states.get(name);
    if (!st) return;
    const s = Math.max(0.05, Math.min(2.5, Number(strength) || 1.0));
    const level = st.minY + st.fill * st.height;
    if (worldPoint) st.mesh.worldToLocal(_impact.copy(worldPoint));
    else _impact.set(0, level, 0);
    st.surface.impact(_impact, level, s);
    const angle = Math.random() * Math.PI * 2;
    const impulse = 1.65 * s * st.style.tiltSensitivity;
    st.sloshVelX += Math.cos(angle) * impulse;
    st.sloshVelZ += Math.sin(angle) * impulse;
  }

  function reset() {
    aeration.reset();
    for (const [name, st] of states.entries()) {
      const f = DEFAULT_INITIAL_FILL[name] ?? 0.0;
      restoreContent(st);
      st.fill = f;
      st.targetFill = f;
      st.sloshX = 0;
      st.sloshZ = 0;
      st.sloshVelX = 0;
      st.sloshVelZ = 0;
      st.surface.reset();
      st.shake?.reset();
      st.shaking=st.churn=st.waveDelay=0;
      st.initialized = false;
      applyFillVisibility(st);
    }
  }

  function update(dt) {
    const step = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
    aeration.begin();

    for (const st of states.values()) {
      const { mesh, capMesh, clipPlane, style } = st;
      mesh.updateWorldMatrix(true, false);
      mesh.matrixWorld.decompose(_worldPos, _quatWorld, _scaleWorld);

      _upWorld.set(0, 1, 0).applyQuaternion(_quatWorld);
      if (!st.initialized) {
        st.prevUp.copy(_upWorld);
        st.prevPos.copy(_worldPos);
        st.prevVel.set(0, 0, 0);
        st.initialized = true;
      }

      // 1. Aceleración lineal del recipiente -> fuerza inercial en el muelle de oleaje
      _vel.subVectors(_worldPos, st.prevPos).divideScalar(step);
      const ax = THREE.MathUtils.clamp((_vel.x - st.prevVel.x) / step, -14, 14);
      const ay = THREE.MathUtils.clamp((_vel.y - st.prevVel.y) / step, -18, 18);
      const az = THREE.MathUtils.clamp((_vel.z - st.prevVel.z) / step, -14, 14);
      st.prevPos.copy(_worldPos);
      st.prevVel.copy(_vel);

      // Angular motion excites the wave. A stationary tilted vessel settles level.
      const turnX = (_upWorld.x - st.prevUp.x) / step;
      const turnZ = (_upWorld.z - st.prevUp.z) / step;
      st.prevUp.copy(_upWorld);

      const omega = style.waveFreq;
      const kSpring = omega * omega;
      const cDamp = style.waveDamping;

      const driveX = (az * 0.045 + turnZ * 0.055) * style.tiltSensitivity;
      const driveZ = (ax * 0.045 + turnX * 0.055) * style.tiltSensitivity;

      const accSpringX = -kSpring * st.sloshX - cDamp * st.sloshVelX + driveX * kSpring;
      const accSpringZ = -kSpring * st.sloshZ - cDamp * st.sloshVelZ + driveZ * kSpring;

      st.sloshVelX += accSpringX * step;
      st.sloshVelZ += accSpringZ * step;
      st.sloshX = THREE.MathUtils.clamp(st.sloshX + st.sloshVelX * step, -0.42, 0.42);
      st.sloshZ = THREE.MathUtils.clamp(st.sloshZ + st.sloshVelZ * step, -0.42, 0.42);

      if(st.surface.bottled){
        st.shaking=st.shake.sample(_vel,turnX,turnZ,step);
        st.churn=THREE.MathUtils.damp(st.churn,st.shaking,st.shaking>st.churn?12:5,step);
        st.surface.uniforms.fxAgitation.value=st.churn;
        st.waveDelay-=step;
      }

      st.fill = THREE.MathUtils.damp(st.fill, st.targetFill, 19, step);
      if (Math.abs(st.fill - st.targetFill) < 0.0001) st.fill = st.targetFill;
      st.surface.uniforms.fxTime.value += step;
      st.surface.uniforms.fxAge.value += step;
      st.surface.uniforms.fxDepth.value = st.height * st.fill;
      applyFillVisibility(st);
      if (!mesh.visible) continue;
      tint(st,step);

      // 3. Normal de la superficie libre en espacio mundo (gravedad + muelle de oleaje)
      _worldNormal.set(
        Math.sin(st.sloshZ),
        Math.cos(st.sloshX) * Math.cos(st.sloshZ),
        Math.sin(st.sloshX)
      ).normalize();

      _transpose.setFromMatrix4(mesh.matrixWorld).transpose();
      _localNormal.copy(_worldNormal).applyMatrix3(_transpose).normalize();
      const level = st.minY + Math.min(.99999,st.fill)*st.height;
      st.opticalLevel.value=level;
      let offset;
      if(st.surface.bottled){
        offset=st.surface.bottlePlane(level,_localNormal);
        _surfaceWorld.copy(_localNormal).multiplyScalar(offset).applyMatrix4(mesh.matrixWorld);
        st.surface.fit(offset,_localNormal,getPreset().particleBudget);
        if(st.churn>.12 && st.waveDelay<=0){
          _impact.copy(st.surface.centre);
          _impact.x+=Math.sin(st.surface.uniforms.fxTime.value*13)*st.radius*.55;
          st.surface.impact(_impact,st.surface.centre.y,st.churn);
          st.waveDelay=.16;
        }
      } else if(st.isCup) {
        const rim = st.maxY*_localNormal.y - st.radius*Math.hypot(_localNormal.x,_localNormal.z);
        const offset = Math.min(level*_localNormal.y, rim-.0007);
        // A plane through this point has dot(normal,point) = offset.
        _surfaceWorld.copy(_localNormal).multiplyScalar(offset).applyMatrix4(mesh.matrixWorld);
        st.surface.fit(offset,_localNormal,getPreset().particleBudget);
      } else {
        _surfaceWorld.set(0,level,0).applyMatrix4(mesh.matrixWorld);
        st.surface.fit(level,_localNormal,getPreset().particleBudget);
      }
      clipPlane.normal.copy(_worldNormal).negate();
      clipPlane.constant = _worldNormal.dot(_surfaceWorld);
      planes[st.name]?.set(-_worldNormal.x,-_worldNormal.y,-_worldNormal.z,clipPlane.constant);
      capMesh.matrix.copy(mesh.matrixWorld);
      capMesh.matrixWorldNeedsUpdate = true;
      for (let parent = mesh.parent; parent; parent = parent.parent) {
        if (!parent.visible) { capMesh.visible = false; break; }
      }
      if(st.surface.bottled)aeration.update(st,_localNormal,offset,step,st.shaking);
    }
    aeration.finish();
  }

  function getSurfaceWorldPosition(name, outVec = new THREE.Vector3()) {
    const st = states.get(name);
    if (!st) return null;
    st.mesh.updateWorldMatrix(true, false);
    if((st.isCup || st.surface.bottled) && st.fill>.003 && st.initialized)
      return outVec.copy(st.surface.centre).applyMatrix4(st.mesh.matrixWorld);
    const localY = st.minY + st.fill * st.height;
    return outVec.set(0, localY, 0).applyMatrix4(st.mesh.matrixWorld);
  }

  function getSurfaceNormal(name, outVec = new THREE.Vector3(0, 1, 0)) {
    const st = states.get(name);
    if (!st) return outVec.set(0, 1, 0);
    return outVec.copy(st.clipPlane.normal).negate();
  }

  return {
    planes,receive,rinse,swallow,drawNormals,
    meshes:[...states.values()].map(st=>st.mesh),groundsIn(fn){grounds=fn;},
    // The nearest plain kind of what is in it (nothing when it is empty), and the exact mixture.
    content(name){const st=states.get(name);return st?.targetFill?kindOf(st.mix):null;},
    mixture:name=>states.get(name)?.mix,
    bottleLip(name,cos,sine){return states.get(name)?.surface.bottleLip(cos,sine);},
    setFill,
    getFill,
    splash,
    reset,
    update,
    getSurfaceWorldPosition,
    getSurfaceNormal,
  };
}
