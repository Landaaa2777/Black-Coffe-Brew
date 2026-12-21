import { DRINK_GLSL, drinkUniforms } from './blend.js';

// Intersect a plane with the lathed liquid volume. Each horizontal GLB ring
// supplies its own radius, including the shoulder of a bottle and the moka flats.
export function createSurface(THREE, volume, material, kind, radius) {
  const rings = new Map();
  const vertex = volume.geometry.attributes.position;
  for (let i = 0; i < vertex.count; i++) {
    const x = vertex.getX(i), z = vertex.getZ(i);
    const y = Math.round(vertex.getY(i) * 1e6) / 1e6;
    const r = Math.hypot(x, z);
    if (!rings.has(y)) rings.set(y, { y, r: 0, angles: new Set() });
    const ring = rings.get(y);
    ring.r = Math.max(ring.r, r);
    if (r > 1e-5) ring.angles.add(Math.round(Math.atan2(z, x) * 1e5));
  }
  const profile = [...rings.values()].sort((a, b) => a.y - b.y);
  const widest = profile.reduce((a, b) => a.r > b.r ? a : b);
  const angles = [...widest.angles].sort((a, b) => a - b);
  const tau = Math.PI * 2;
  const sides = Math.max(3, angles.length);
  const sector = tau / sides;
  const phase = angles[0] / 1e5;
  const apothem = Math.cos(sector * 0.5);
  const segments = 64;
  const fractions = [.09,.18,.28,.40,.54,.69,.82,.91,.96,.985,1];
  const count = 1 + segments * fractions.length;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const uvs = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const edge = new THREE.BufferAttribute(new Float32Array(count), 1);
  const circleX = [], circleZ = [], indices = [];
  for (let i = 0; i < segments; i++) {
    circleX.push(Math.cos(tau * i / segments));
    circleZ.push(Math.sin(tau * i / segments));
    for (let k = 0; k < fractions.length; k++) edge.setX(1 + k * segments + i, fractions[k]);
  }
  const ranges = [];
  for (const stride of [1, 2, 4]) {
    const start = indices.length;
    for (let i = 0; i < segments; i += stride) {
      const j = (i + stride) % segments;
      indices.push(0, 1 + j, 1 + i);
      for (let k = 0; k < fractions.length - 1; k++) {
        const a = 1 + k * segments + i, b = 1 + k * segments + j;
        indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
    ranges.push({ start, count: indices.length-start, stride });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', positions.setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', normals.setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', uvs.setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('rim', edge);
  geo.setIndex(indices);
  uvs.setXY(0, 0.5, 0.5);
  const mesh = new THREE.Mesh(geo, material);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  const axisX = new THREE.Vector3(), axisZ = new THREE.Vector3(), dir = new THREE.Vector3();
  const lastNormal = new THREE.Vector3();
  let lastLevel = Infinity, lastStride = 0, nextWave = 0;
  const waves = Array.from({length: 4}, () => new THREE.Vector4(0, 0, -10, 0));
  const bottom = profile[0].y, top = profile[profile.length - 1].y;
  const bottled = kind === 'powder' || kind === 'water' && volume.name==='WaterCarafe_Water' || kind === 'milk' || kind.startsWith('syrup');
  function radiusAt(y) {
    for(let i=1;i<profile.length;i++){
      const lo=profile[i-1],hi=profile[i];
      if(y<=hi.y)return THREE.MathUtils.lerp(lo.r,hi.r,THREE.MathUtils.clamp((y-lo.y)/(hi.y-lo.y),0,1));
    }
    return profile.at(-1).r;
  }
  // Integrate horizontal slices of the actual bottle. The area below an
  // inclined plane in each slice is a circular segment. Solve for its height
  // with the same volume as the upright fill, even past a 90 degree tilt.
  const slices=[];
  let volumeSum=0;
  if(bottled)for(let i=1;i<profile.length;i++){
    const lo=profile[i-1],hi=profile[i];
    const steps=Math.max(3,Math.ceil((hi.y-lo.y)/.00125)),dy=(hi.y-lo.y)/steps;
    for(let j=0;j<steps;j++){
      const y=lo.y+(j+.5)*dy,r=radiusAt(y),weight=r*r*dy;
      slices.push({y,r,weight,dy});
      volumeSum+=weight;
    }
  }
  function volumeBelow(h,tilt,sine){
    let sum=0;
    for(const row of slices){
      const t=(h-row.y*tilt)/(row.r*sine);
      if(t>=1)sum+=row.weight;
      else if(t>-1)sum+=row.weight*(Math.acos(-t)+t*Math.sqrt(1-t*t))/Math.PI;
    }
    return sum;
  }
  // The neck can be much narrower than the body. Use the lowest point of
  // the mouth to find how much liquid can remain at the current angle.
  const lip={radius:profile.at(-1).r,retained:1};
  function bottleLip(cos,sine){
    if(!bottled)return null;
    if(sine<1e-5){lip.retained=cos<=0?0:1;return lip;}
    let left=volumeBelow(top*cos-lip.radius*sine,cos,sine);
    lip.retained=1;
    for(const row of slices){
      if(left<row.weight){
        lip.retained=(row.y+row.dy*(left/row.weight-.5)-bottom)/(top-bottom);
        break;
      }
      left-=row.weight;
    }
    return lip;
  }
  let lastTilt=2, lastFill=-1, cachedOffset=0;
  function bottlePlane(level,normal){
    const tilt=normal.y;
    if(Math.abs(lastTilt-tilt)<1e-5 && Math.abs(lastFill-level)<1e-6)return cachedOffset;
    lastTilt=tilt;lastFill=level;
    if(tilt>.99998)return cachedOffset=level;
    const sine=Math.max(.000001,Math.hypot(normal.x,normal.z));
    let wanted=0;
    for(const row of slices)wanted+=row.weight*THREE.MathUtils.clamp((level-row.y)/row.dy+.5,0,1);
    let lo=Math.min(bottom*tilt,top*tilt)-radius*sine,hi=Math.max(bottom*tilt,top*tilt)+radius*sine;
    if(wanted>=volumeSum)return cachedOffset=hi-.000001;
    for(let i=0;i<16;i++){
      const h=.5*(lo+hi);
      const sum=volumeBelow(h,tilt,sine);
      if(sum<wanted)lo=h;else hi=h;
    }
    return cachedOffset=(lo+hi)*.5;
  }
  const uniforms = {
    ...drinkUniforms(),fxOwn:{value:1},fxBase:{value:kind==='water'?.46:.36},fxWaves: { value: waves }, fxTime: { value: 0 }, fxDepth: { value: 0 }, fxWet: { value: 0 },
    fxImpact: { value: new THREE.Vector2() }, fxAge: { value: 10 }, fxAgitation: {value:0},
  };
  const coffee = kind === 'coffee' || kind === 'crema';
  material.customProgramCacheKey = () => 'kitchen-surface-' + kind;
  if(kind!=='powder')material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute float rim; varying float vRim; varying vec2 vPool; uniform float fxTime,fxAgitation,fxAge,fxWet; uniform vec2 fxImpact;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vRim = rim; vPool = 2.0*uv-1.0;
       float swell = sin(dot(vPool,vec2(4.,2.))+fxTime*11.)+.5*cos(vPool.y*7.-fxTime*14.);
       float d=length(vPool-fxImpact);
       float rim=1.-smoothstep(.78,1.,vRim);
       float cavity=fxWet*exp(-fxAge*10.)*(.0025*exp(-pow(abs(d-.173)*11.,2.))-.004*exp(-d*d*87.));
       transformed += normal * rim * (.0028 * fxAgitation * swell + cavity);`);
    shader.fragmentShader = `
      varying float vRim; varying vec2 vPool;
      uniform float fxTime, fxAge, fxDepth, fxWet, fxAgitation, fxOwn, fxBase;
      uniform vec2 fxImpact;
      uniform vec4 fxWaves[4];
      float grain(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 4375.5453); }
      float poolNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
                   mix(grain(i+vec2(0,1)),grain(i+1.0),f.x),f.y);
      }
    ` + DRINK_GLSL + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float dist = length(vPool-fxImpact);
      float packet = exp(-5.0*dist-1.8*fxAge) * fxWet;
      float wave = 0.0;
      for (int w = 0; w < 4; w++) {
        vec4 hit = fxWaves[w];
        float age = fxTime - hit.z;
        float d = length(vPool-hit.xy);
        float front = d - age * 2.7;
        float echo = front + 2.0*(1.0-vRim);
        wave += hit.w * exp(-2.5*age) *
          (exp(-18.0*front*front)*sin(36.0*front)
           + 0.38*exp(-14.0*echo*echo)*sin(36.0*echo));
      }
      ${coffee ? `float path = fxDepth * mix(1.0,0.06,pow(vRim,6.0));
      vec3 through = exp(-path * vec3(48.0,112.0,160.0));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.17,0.048,0.014), through);
      diffuseColor.a *= 1.0 - 0.18*through.r*pow(vRim,8.0);` : ''}
      ${kind === 'crema' ? `vec2 swirl = vPool*5.0 + vec2(.06*sin(fxTime*.15),.04*cos(fxTime*.12));
      float marbling = poolNoise(swirl + .75*poolNoise(swirl.yx*2.0));
      float fine = poolNoise(vPool*98.0);
      float variation = .66*marbling + .34*fine;
      vec3 hazelnut = mix(vec3(.30,.134,.041),vec3(.62,.377,.155),variation);
      float opening = .28*exp(-dist*dist*180.)*fxWet*exp(-3.*fxAge);
      diffuseColor.rgb = mix(hazelnut,vec3(.12,.046,.012),opening);
      diffuseColor.rgb *= 1.0-.10*smoothstep(.91,1.,vRim);` : ''}
      ${kind === 'coffee' ? `float fleck = poolNoise(vPool*91.);
      float scum = smoothstep(.88, .986, vRim + .038*poolNoise(vPool*17.));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.48,.256,.084),
        scum*smoothstep(.26,.68,fleck)*.86);` : ''}
      ${kind === 'coffee' ? `float foamWave = exp(-pow((dist-.10-.19*fxAge)/.040,2.));
      float aerated = foamWave*fxWet*exp(-2.8*fxAge)*smoothstep(.16,.76,poolNoise(vPool*115.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.29,.095),aerated);` : ''}
      // The surface of the vessel's own drink (its crema, its crust, its milk) gives way to
      // what is really in it: seen from above, the colour of the whole depth.
      if(fxOwn<.999){
        float fall=1.5*fxDepth*mix(1.,.06,pow(vRim,6.));
        vec4 drink=inkDrink(fall,inkStreaks(vec3(vPool.x,fxDepth*9.,vPool.y)*.04),vec3(.247,.366,.393),fxBase,vec3(.52,.49,.44),vec3(1.),vec3(.45));
        vec4 own=vec4(diffuseColor.rgb*diffuseColor.a,diffuseColor.a);
        own=mix(vec4(drink.rgb*drink.a,drink.a),own,fxOwn);
        diffuseColor=vec4(own.rgb/max(own.a,.001),own.a);
      }
      vec2 cells = vPool * 35.0;
      vec2 jitter = .32*(vec2(grain(floor(cells)),grain(floor(cells)+17.3))-.5);
      float bubble = length(fract(cells)-0.5-jitter);
      float bubbles = step(0.72,grain(floor(cells))) * (1.0-smoothstep(0.04,0.14,abs(bubble-0.22)));
      diffuseColor.rgb += vec3(0.15,0.10,0.06)*bubbles*fxWet*exp(-3.0*dist-1.3*fxAge);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 along = normalize(dFdx(vViewPosition) + vec3(1e-7));
      vec3 across = normalize(dFdy(vViewPosition) + vec3(1e-7));
      float ring=exp(-pow(abs(dist-.16)*10.,2.))-.87*exp(-dist*dist*92.);
      float height = ring*.29*fxWet*exp(-fxAge*9.)+wave * 0.082 + 0.065 * smoothstep(0.94,1.0,vRim);
      height += fxAgitation * .16 * (poolNoise(vPool*7.+fxTime*.65) + .35*sin(vPool.x*14.+fxTime*11.));
      normal = normalize(normal + along*clamp(dFdx(height)*2.6,-0.09,0.09)
                                + across*clamp(dFdy(height)*2.6,-0.09,0.09));
    `);
  };

  // A tilted cup can retain a wedge whose free surface never crosses its axis.
  // Slice its closed lathed wall and sample the resulting convex section.
  const isCup = /^(Cup|Mug)_Coffee$/.test(volume.name);
  const ringEdges = [], intersections = [], centre = new THREE.Vector3();
  if (isCup || bottled) {
    const rowSize = sides;
    const rows = profile.map(r => Array.from({length:rowSize}, (_,i) =>
      new THREE.Vector3(r.r*.988*Math.cos(phase+i*sector), r.y, r.r*.988*Math.sin(phase+i*sector))));
    for(let j=0;j<rows.length;j++) for(let i=0;i<rowSize;i++) {
      ringEdges.push([rows[j][i], rows[j][(i+1)%rowSize]]);
      if(j) ringEdges.push([rows[j-1][i], rows[j][i]]);
    }
    for(const _ of ringEdges) intersections.push(new THREE.Vector3());
  }
  function fitCup(offset, normal, range) {
    let count=0;
    centre.set(0,0,0);
    for (const [a,b] of ringEdges) {
      const da=normal.dot(a)-offset, db=normal.dot(b)-offset;
      if ((da<0)===(db<0)) continue;
      const p=intersections[count++].lerpVectors(a,b,da/(da-db));
      centre.add(p);
    }
    if(count<3) { geo.setDrawRange(0,0); return; }
    centre.divideScalar(count);
    positions.setXYZ(0,centre.x,centre.y,centre.z);
    normals.setXYZ(0,normal.x,normal.y,normal.z);
    const contour=intersections.slice(0,count);
    for(const p of contour) {
      p.sub(centre);
      p.angle=Math.atan2(p.dot(axisZ),p.dot(axisX));
    }
    contour.sort((a,b)=>a.angle-b.angle);
    for(let i=0;i<segments;i+=range.stride) {
      const t=i*count/segments, j=Math.floor(t);
      dir.lerpVectors(contour[j],contour[(j+1)%count],t-j);
      for(let k=0;k<fractions.length;k++){
        const f=fractions[k], n=1+k*segments+i;
        positions.setXYZ(n,centre.x+f*dir.x,centre.y+f*dir.y,centre.z+f*dir.z);
        normals.setXYZ(n,normal.x,normal.y,normal.z);
        uvs.setXY(n,.5+.5*f*dir.dot(axisX)/radius,.5+.5*f*dir.dot(axisZ)/radius);
      }
    }
    positions.needsUpdate=normals.needsUpdate=uvs.needsUpdate=true;
  }

  function fit(level, normal, budget) {
    const range = ranges[budget < 0.5 ? 2 : budget < 0.9 ? 1 : 0];
    if (range.stride === lastStride && Math.abs(level-lastLevel) < 1e-6 && normal.distanceToSquared(lastNormal) < 1e-8) return;
    geo.setDrawRange(range.start, range.count);
    lastStride = range.stride;
    lastLevel = level;
    lastNormal.copy(normal);
    axisX.set(1, 0, 0);
    if (Math.abs(normal.x) > 0.95) axisX.set(0, 0, 1);
    axisX.addScaledVector(normal, -axisX.dot(normal)).normalize();
    axisZ.crossVectors(axisX, normal);
    if(isCup || bottled) { fitCup(level,normal,range); return; }
    centre.set(0,level,0);
    positions.setXYZ(0, 0, level, 0);
    normals.setXYZ(0, normal.x, normal.y, normal.z);
    for (let i = 0; i < segments; i += range.stride) {
      dir.copy(axisX).multiplyScalar(circleX[i]).addScaledVector(axisZ, circleZ[i]);
      const a = ((Math.atan2(dir.z, dir.x) - phase) % sector + sector) % sector;
      const radial = Math.hypot(dir.x, dir.z) * Math.cos(a-sector/2) / apothem;
      let reach = Infinity;
      if (dir.y > 1e-7) reach = (top-level) / dir.y;
      if (dir.y < -1e-7) reach = (bottom-level) / dir.y;
      for (let k = 1; k < profile.length; k++) {
        const lo = profile[k-1], hi = profile[k];
        const slope = (hi.r-lo.r)/(hi.y-lo.y);
        const t = (lo.r + slope*(level-lo.y))/(radial - slope*dir.y);
        const y = level + t*dir.y;
        if (t > 0 && y >= lo.y-1e-7 && y <= hi.y+1e-7) reach = Math.min(reach,t);
      }
      reach = Number.isFinite(reach) ? Math.max(0,reach*0.997) : 0;
      for (let k = 0; k < fractions.length; k++) {
        const r = reach * fractions[k], j = 1 + k*segments + i;
        const lift = k === fractions.length-1 ? 0.00016 : 0;
        positions.setXYZ(j, dir.x*r + normal.x*lift, level+dir.y*r + normal.y*lift, dir.z*r + normal.z*lift);
        normals.setXYZ(j, normal.x, normal.y, normal.z);
        uvs.setXY(j, 0.5+0.5*circleX[i]*r/radius, 0.5+0.5*circleZ[i]*r/radius);
      }
    }
    positions.needsUpdate = normals.needsUpdate = uvs.needsUpdate = true;
  }
  function impact(local, level, strength) {
    local.y -= level;
    uniforms.fxImpact.value.set(local.dot(axisX)/radius, local.dot(axisZ)/radius);
    const uv = uniforms.fxImpact.value;
    waves[nextWave].set(uv.x, uv.y, uniforms.fxTime.value, Math.min(strength, 1));
    nextWave = (nextWave+1) % waves.length;
    uniforms.fxAge.value = 0;
    uniforms.fxWet.value = Math.min(1, strength);
  }
  function reset() {
    uniforms.fxAge.value = 10;uniforms.fxWet.value=0;
    uniforms.fxAgitation.value = 0;
    uniforms.fxTime.value = 0;
    for (const wave of waves) wave.set(0, 0, -10, 0);
  }
  return { mesh, uniforms, fit, impact, reset, centre, bottled, bottlePlane, bottleLip, radiusAt };
}
