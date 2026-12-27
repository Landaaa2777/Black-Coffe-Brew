import * as T from 'three';

export const RANGE = 4;
const SPEED = 10, SLICES = 80, PATCHES = 72, PUFFS = 24, FLECKS = 16;
const CELLS = 24, AREA = CELLS*CELLS, EXTENT = 1.2, DRY = 7;
const V = () => new T.Vector3();
const {smoothstep, clamp} = T.MathUtils;

// A parcel is a short section of the spray, not a billboard. Integrate
// extinction through its oriented box in the jet's frame. Noise travels
// with the discharge, continuously across the ends of adjacent sections.
function sprayMaterial() {
  const bytes = new Uint8Array(32**3);
  let seed = 7849;
  for (let i=0; i<bytes.length; ++i) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const noise = new T.Data3DTexture(bytes,32,32,32);
  noise.format = T.RedFormat;
  noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping;
  noise.magFilter = noise.minFilter = T.LinearFilter;
  noise.needsUpdate = true;
  return new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ field:{value:noise}, samples:{value:5} },
    vertexShader:`
      attribute vec4 spray;
      varying vec4 info;
      varying vec3 entry, ray, vertical;
      void main() {
        mat4 frame = modelMatrix * instanceMatrix;
        vec3 eye = (inverse(frame) * vec4(cameraPosition,1.)).xyz;
        entry = position;
        ray = position - eye;
        info = spray;
        vertical = vec3(normalize(frame[0].xyz).y, normalize(frame[1].xyz).y, normalize(frame[2].xyz).y);
        gl_Position = projectionMatrix * viewMatrix * frame * vec4(position,1.);
      }`,
    fragmentShader:`
      uniform highp sampler3D field;
      uniform int samples;
      varying vec4 info;
      varying vec3 entry, ray, vertical;
      void main() {
        vec3 d = normalize(ray);
        vec3 toEdge = (1. - sign(d)*entry) / max(abs(d),vec3(1e-6));
        float span = min(toEdge.x,min(toEdge.y,toEdge.z));
        vec3 stepV = d * (span / float(samples));
        vec3 p = entry + .5*stepV;
        // x: material coordinate along the stream, y: half length,
        // z: half width, w: distance at centre or negative splash opacity.
        bool splash = info.w < 0.;
        float total = 0., light = 0.;
        for (int i=0; i<samples; ++i) {
          float z = p.z*info.y;
          float s = max(0.,info.w+z);
          float width = splash ? 1. : (.009 + .092*s)/info.z;
          vec3 q = vec3(p.xy/width, splash ? p.z : 0.);
          vec3 uv = vec3(2.7*q.xy,info.x + (splash ? 2.*p.z : z*7.));
          float cloud = texture(field,uv/32.).r;
          float fine = texture(field,(uv*3.7+cloud*1.5)/32.).r;
          float curl = .62*cloud + .38*fine;
          float r = length(q);
          if (!splash) r = max(.0,r+.36*(.52-curl)*smoothstep(.02,.44,s));
          float core = 1.-smoothstep(.07,.58,r);
          float edge = 1.-smoothstep(.16,1.,r);
          float density = edge * smoothstep(.21,.64,curl-.22*r);
          if (!splash) {
            density += core*(.75+3.2*smoothstep(.29,.62,curl))/(1.+.8*s);
            density *= 1.-smoothstep(3.55,4.,s);
          }
          total += density;
          light += density*(.44+1.12*curl+.44*dot(vertical,q));
          p += stepV;
        }
        float path = length(stepV*vec3(1.,1.,info.y/info.z));
        float alpha = 1.-exp(-path*total*(splash ? -info.w : 4.3));
        vec3 color = vec3(1.04,1.085,1.12)*light/max(total,.00001);
        gl_FragColor = vec4(color,alpha);
      }`
  });
}

// A continuous blanket with overlapping, rounded lobes. The skirt rolls
// back under itself, so even on the side of a cup there are no paper edges.
function froth() {
  const g = new T.BufferGeometry(), points = [], uv = [], tint = [], faces = [];
  // Each cap shares vertices around its rings. Inner bubbles blend into
  // the body and the smaller ones break up the silhouette at the rim.
  function cap(cx,cy,cz,width,height,rings,sides,base) {
    const start = points.length/3;
    points.push(cx,cy,cz+height);
    uv.push(cx,cy);
    tint.push(1,1,1);
    for (let i=1; i<=rings; ++i) {
      const angle = (base ? 1.67 : 1.96)*i/rings, t = Math.sin(angle);
      for (let j=0; j<sides; ++j) {
        const a = j*2*Math.PI/sides;
        const r = width*t*(base ? 1+.056*Math.sin(5*a+.8)+.046*Math.sin(9*a)+.026*Math.cos(14*a+.2) : 1);
        const x = cx+r*Math.cos(a), y = cy+r*Math.sin(a);
        const z = Math.cos(angle);
        const relief = base ? 1+.085*Math.sin(8*x+5*y)+.065*Math.cos(10*y-6*x)+.045*Math.sin(21*y+9*x) : 1;
        points.push(x,y,cz+height*z*relief);
        // Arc length keeps the pores round along the steep sides.
        const arc = r*(1+.42*(angle/t-1));
        uv.push(cx+arc*Math.cos(a),cy+arc*Math.sin(a));
        const shade = .65+.35*smoothstep(z,-.1,.73);
        tint.push(shade,shade,shade);
        const k = start+1+(i-1)*sides+j, next = start+1+(i-1)*sides+(j+1)%sides;
        if (i===1) faces.push(start,k,next);
        else faces.push(k-sides,k,next, k-sides,next,next-sides);
      }
    }
  }
  cap(0,0,0,.92,.91,14,56,true);
  for (let i=0; i<105; ++i) {
    const a = i*2.4+.062*Math.sin(i*24), t = Math.sqrt((i+.5)/105);
    const r = .04+(.145-.052*t)*(.5+.5*Math.sin(i*13));
    const x = t*Math.cos(a), y = t*Math.sin(a);
    cap(.91*x,.91*y,.84*Math.sqrt(1-t*t),r,r*1.9,4,8,false);
  }
  for (let i=0; i<36; ++i) {
    const a = i*2.4, d = .97+.13*Math.cos(i*39), r = .016+.04*(.5+.5*Math.sin(17*i));
    cap(d*Math.cos(a),d*Math.sin(a),0,r,r*1.47,3,7,false);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color', new T.Float32BufferAttribute(tint,3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Tileable, tightly packed bubbles. The surface normal catches highlights
// and the narrow seams stay visible even under flat indirect lighting.
function bubbles() {
  const size = 512, field = new Float32Array(size*size);
  const normals = new Uint8Array(size*size*4), colors = new Uint8Array(size*size*4);
  const index = (x,y) => ((y+size)%size)*size+(x+size)%size;
  for (let i=0; i<22000; ++i) {
    const u = Math.floor(Math.random()*size), v = Math.floor(Math.random()*size);
    if (field[index(u,v)]>.45) continue;
    const r = 1.8+9*Math.random()**5, m = Math.ceil(r);
    for (let y=-m; y<=m; ++y) for (let x=-m; x<=m; ++x) {
      const h = r*r-x*x-y*y;
      if (h<=0) continue;
      const k = index(u+x,v+y);
      field[k] = Math.max(field[k],Math.sqrt(h));
    }
  }
  const n = V();
  for (let y=0; y<size; ++y) for (let x=0; x<size; ++x) {
    const i = index(x,y), j = i*4;
    const a = field[index(x-1,y)], b = field[index(x+1,y)];
    const c = field[index(x,y-1)], d = field[index(x,y+1)];
    n.set(a-b,c-d,2.6).normalize();
    normals[j] = 128+127*n.x;
    normals[j+1] = 128+127*n.y;
    normals[j+2] = 128+127*n.z;
    const crease = Math.max(0,(a+b+c+d)*.25-field[i]);
    const shade = 255-110*clamp(crease+.6*(1-n.z),0,1)-30*(1-smoothstep(field[i],0,2));
    colors[j] = colors[j+1] = colors[j+2] = shade;
    normals[j+3] = colors[j+3] = 255;
  }
  function texture(bytes) {
    const map = new T.DataTexture(bytes,size,size);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  return {map:texture(colors),normalMap:texture(normals)};
}

// One small rinse map per footprint in its own tangent plane. Keep the
// accumulated dose as floats so even a fine trickle makes progress.
function rinseMaps(material, geometry) {
  const bytes = new Uint8Array(AREA*PATCHES);
  const map = new T.DataTexture(bytes,CELLS,CELLS*PATCHES,T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const state = new T.InstancedBufferAttribute(new Float32Array(PATCHES*2),2);
  geometry.setAttribute('layer',state.setUsage(T.DynamicDrawUsage));
  material.customProgramCacheKey = () => 'foam drainage v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.rinsed = {value:map};
    const field = `
      uniform sampler2D rinsed;
      varying vec2 foamXY;
      varying vec2 foamLayer;
      float remaining(vec2 point, vec2 layerInfo) {
        vec2 coord = clamp(point/${2*EXTENT}+.5,0.,1.);
        coord = (coord*${CELLS-1}.+.5)/${CELLS}.;
        coord.y = (coord.y+layerInfo.x)/${PATCHES}.;
        float wash = texture2D(rinsed,coord).r;
        // Patches break up at the thin edges first, then between clusters.
        float thin = .4*length(point)+.08*sin(18.*point.x+8.*point.y)*cos(22.*point.y)
                   + .05*cos(29.*point.x-16.*point.y);
        float dry = smoothstep(.53,1.,layerInfo.y)*(1.+max(0.,thin));
        return max(0.,1.-dry-wash);
      }`;
    shader.vertexShader = field+'\nattribute vec2 layer;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        foamXY = position.xy;
        foamLayer = layer;
        transformed.z *= smoothstep(0.,.87,remaining(foamXY,foamLayer));`);
    shader.fragmentShader = field+'\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        float left = remaining(foamXY,foamLayer);
        if (left < .012+.14*(1.-diffuseColor.g)) discard;
        diffuseColor.rgb *= .77+.23*smoothstep(0.,.6,left);`);
  };
  return {map,bytes,state};
}

// Moisture belongs to the spent foam, not to the player's water supply.
// A thin, uneven gloss outlives the bubbles and fades in place.
function dampFilm() {
  const material = new T.MeshPhysicalMaterial({
    color:new T.Color().setRGB(.075,.059,.045,T.SRGBColorSpace), ior:1.333,
    roughness:.11,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  material.customProgramCacheKey = () => 'drained foam film v1';
  material.onBeforeCompile = shader => {
    const varyings = 'varying float wet; varying vec2 point;\n';
    shader.vertexShader = varyings+'attribute float damp;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        wet = damp;
        point = position.xy;`);
    shader.fragmentShader = varyings+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float noise = sin(point.x*12.+point.y*6.)*cos(17.*point.y)
                    + .45*sin(point.x*32.-point.y*20.);
        float d = length(point)+.055*noise;
        float edge = 1.-smoothstep(.95,1.,d);
        float rim = smoothstep(.89,.97,d);
        outgoingLight += vec3(.052,.046,.04)*rim*(1.+.55*noise);
        diffuseColor.a = wet*edge*(.4+.26*rim);
        #include <opaque_fragment>`);
  };
  return material;
}

// Call before kitchen.warm(). All meshes, buffers and textures are shared
// by the entire discharge, including the last parcels after trigger release.
export function createFoam(k, onLand) {
  const group = k.fxGroup ?? k.scene.getObjectByName('Kitchen_FX_Group');
  function pool(name, geometry, material, capacity) {
    const o = new T.InstancedMesh(geometry, material, capacity);
    o.name = name;
    o.layers.set(1);
    o.raycast = () => {};
    o.frustumCulled = o.visible = false;
    o.count = 0;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(o);
    return o;
  }
  const box = new T.BoxGeometry(2,2,2);
  const info = new T.InstancedBufferAttribute(new Float32Array((SLICES+PUFFS)*4),4);
  box.setAttribute('spray', info.setUsage(T.DynamicDrawUsage));
  const spray = pool('Foam spray', box, sprayMaterial(), SLICES+PUFFS);
  spray.renderOrder = 32;
  const white = new T.Color().setRGB(.96,.985,1,T.SRGBColorSpace);
  const deposits = pool('Foam residue', froth(), new T.MeshStandardMaterial({
    color:white, vertexColors:true, roughness:.26, ...bubbles()
  }), PATCHES);
  deposits.receiveShadow = true;
  const rinse = rinseMaps(deposits.material,deposits.geometry);
  const film = pool('Foam moisture',new T.PlaneGeometry(2.4,2.4),dampFilm(),PATCHES);
  const damp = new T.InstancedBufferAttribute(new Float32Array(PATCHES),1);
  film.geometry.setAttribute('damp',damp.setUsage(T.DynamicDrawUsage));
  const drops = pool('Foam droplets', new T.IcosahedronGeometry(1,1),
    new T.MeshStandardMaterial({color:white,roughness:.29}), SLICES*FLECKS+PUFFS*6);

  const patches = Array.from({length:PATCHES}, (_,index) => ({
    index, frame:new T.Matrix4(), world:new T.Matrix4(), life:0, wash:new Float32Array(AREA)
  }));
  const puffs = Array.from({length:PUFFS}, () => ({pos:V(), velocity:V(), life:0}));
  const flecks = Array.from({length:SLICES*FLECKS}, () => {
    const a = Math.random()*Math.PI*2, r = .46+Math.random()*.78;
    return {u:r*Math.cos(a),v:r*Math.sin(a),t:Math.random(),size:.24+.76*Math.random()**2};
  });
  const air = [], free = [];
  const parcel = () => ({origin:V(), dir:V(), normal:V(), point:V(), local:V()});
  for (let i=0; i<SLICES; ++i) free.push(parcel());
  const frame = new T.Matrix4(), inverse = new T.Matrix4();
  const x = V(), y = V(), at = V(), size = V(), scale = V(), direction = V(), centre = V();
  let time = 0, patch = 0, puff = 0, nextPuff = 0, budget = 1, slice = 0;
  let current = null, dirty = false;

  // World-space sources for the mixer. Smooth the actual parcel volumes
  // over a few frames so one slow drop doesn't retrigger a running loop.
  const voice = () => ({at:V(),level:0,amount:0});
  const audio = {impact:voice(), wash:voice(), fizz:voice()};
  const ear = V(), here = V();
  function pulse(channel, point, volume) {
    channel.amount += volume;
    channel.at.lerp(point,volume/channel.amount);
  }
  function envelope(channel, dt, rate) {
    const decay = Math.exp(-dt/.058);
    channel.level = channel.level*decay + (1-decay)*channel.amount/(rate*Math.max(dt,.001));
    if (channel.level<.0001) channel.level = 0;
    channel.amount = 0;
  }

  function align(axis, point) {
    x.set(0,1,0);
    if (Math.abs(axis.y)>.99) x.set(1,0,0);
    x.cross(axis).normalize();
    y.crossVectors(axis,x);
    frame.makeBasis(x,y,axis).setPosition(point);
  }

  function visible(mesh) {
    for (let o=mesh; o; o=o.parent) {
      if (!o.visible) return false;
      if (o===k.scene || o===group) return true;
    }
    return !mesh || !k.scene;
  }

  // Cache the footprint in the struck mesh's own coordinates, never in
  // the nozzle's. Moving, tilting or removing a prop takes its foam with it.
  function impact(p) {
    if (!visible(p.mesh)) return false;
    const n = p.normal;
    at.copy(p.point);
    if (p.mesh) {
      p.mesh.updateWorldMatrix(true,false);
      at.copy(p.local).applyMatrix4(p.mesh.matrixWorld);
      if (at.distanceToSquared(p.point)>.08**2) return false;
    }
    p.point.copy(at);
    align(n,at);
    if (time>=nextPuff) {
      nextPuff = time+.028/budget;
      const a = Math.random()*2*Math.PI, f = puffs[puff++ % PUFFS];
      f.fleck = p.fleck;
      f.pos.copy(at);
      f.velocity.copy(n).multiplyScalar(.36+Math.random()*.48)
        .addScaledVector(x,Math.cos(a)*.84).addScaledVector(y,Math.sin(a)*.84);
      f.age = 0;
      f.life = .11+Math.random()*.10;
    }
    return true;
  }

  // A stationary stream feeds one mound. A sweep leaves overlapping
  // mounds along the stroke, spaced in metres rather than frames.
  function deposit(p, seconds) {
    const spacing = (.036+.012*p.distance)/Math.sqrt(budget);
    for (const r of patches) {
      if (!r.life || r.rinsed || r.age>2 || r.mesh!==p.mesh) continue;
      frame.copy(r.frame);
      if (r.mesh) frame.premultiply(r.mesh.matrixWorld);
      if (centre.setFromMatrixPosition(frame).distanceToSquared(p.point)>Math.min(spacing,r.limit)**2) continue;
      if (direction.setFromMatrixColumn(frame,2).dot(p.normal)<.86) continue;
      r.dose += seconds;
      r.age = 0;
      return;
    }
    const r = patches.find(r=>!r.life) ?? patches[patch++ % PATCHES];
    if (r.rinsed) {
      r.wash.fill(0);
      rinse.bytes.fill(0,r.index*AREA,(r.index+1)*AREA);
      dirty = true;
    }
    r.rinsed = false;
    r.cleared = false;
    r.coverage = 1;
    r.mesh = p.mesh;
    r.dose = seconds;
    r.width = r.height = 0;
    r.age = 0;
    r.life = 48+Math.random()*12;
    r.limit = .17;
    r.spread = .052+.012*p.distance;
    r.rise = (.28+.15*Math.max(p.normal.y,0))*(.9+.2*Math.random());
    if (p.mesh?.geometry) {
      const g = p.mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      g.boundingBox.getSize(size).multiply(scale.setFromMatrixScale(p.mesh.matrixWorld));
      // The short in-plane dimension limits a patch on small utensils.
      const middle = Math.max(Math.min(size.x,size.y), Math.min(size.z,Math.max(size.x,size.y)));
      r.limit = Math.min(r.limit, Math.max(.004,middle*.26));
    }
    const angle = Math.random()*2*Math.PI;
    align(p.normal,p.point);
    frame.multiply(inverse.makeRotationZ(angle));
    if (r.mesh) frame.premultiply(inverse.copy(r.mesh.matrixWorld).invert());
    r.frame.copy(frame);
  }

  // Trace the real water parcel up to its first solid contact. The same
  // projection also works for foam on props which don't deflect liquids.
  const offset = V(), travel = V(), normal = V(), local = V();
  function intersects(r, from, end, margin) {
    const e = r.world.elements;
    normal.setFromMatrixColumn(r.world,2);
    offset.set(from.x-e[12],from.y-e[13],from.z-e[14]);
    travel.subVectors(end,from);
    const h = offset.dot(normal), fall = -travel.dot(normal);
    if (h < -margin || h-fall > margin || fall < -1e-5) return false;
    offset.addScaledVector(travel,clamp(h/(fall||1),0,1));
    local.set(offset.dot(x.setFromMatrixColumn(r.world,0)),offset.dot(y.setFromMatrixColumn(r.world,1)),0);
    return local.lengthSq() < (r.width*1.08+margin)**2;
  }

  function touches(from,end) {
    return deposits.visible && patches.some(r=>r.life && !r.cleared &&
      r.age<r.life && intersects(r,from,end,.002));
  }

  function wash(from,end,ml) {
    if (!deposits.visible || !(ml>0)) return false;
    let hit = false;
    for (const r of patches) {
      if (!r.life || r.cleared || r.age>=r.life || !intersects(r,from,end,.008)) continue;
      const width = r.width, rate = ml/(3+230*r.height);
      const step = 2*EXTENT/(CELLS-1);
      let left = false, cells = 0, clean = 0;
      for (let i=0; i<AREA; ++i) {
        const u = (i%CELLS)*step-EXTENT, v = Math.floor(i/CELLS)*step-EXTENT;
        if (u*u+v*v>1.17**2) continue;
        const d2 = (local.x-width*u)**2+(local.y-.92*width*v)**2;
        // A narrow jet first opens a hole, then the outflow clears its rim.
        const flow = Math.max(0,1-d2/.22**2)/(1+(d2/.072**2)**1.5);
        const value = r.wash[i] = Math.min(1,r.wash[i]+flow*rate);
        rinse.bytes[r.index*AREA+i] = Math.round(255*value);
        if (u*u+v*v<1.08**2) {
          cells++; clean += value;
          if (value<1) left = true;
        }
      }
      r.coverage = 1-clean/cells;
      dirty = hit = r.rinsed = true;
      // The poured water now supplies its own puddle and reflections.
      if (!left) r.cleared = true;
    }
    if (hit) pulse(audio.wash,end,ml);
    return hit;
  }

  function droplet(point, radius, stretch) {
    if (drops.count>=drops.instanceMatrix.count || radius<.0001) return;
    frame.makeBasis(x,y,direction).setPosition(point);
    frame.scale(scale.set(radius,radius,radius*stretch));
    drops.setMatrixAt(drops.count++,frame);
  }

  // Each fleck travels with a fixed part of its parcel, including as
  // the head and tail are clipped at the nozzle and at the first hit.
  function airborne(p) {
    const len = (p.end-p.start)*SPEED;
    direction.copy(p.dir);
    align(direction,p.origin);
    for (let i=0; i<FLECKS*budget; i++) {
      const f = flecks[p.fleck+i], d = (time-p.start)*SPEED-.09*f.t;
      if (.09*f.t>len || d<=0 || d>=p.distance) continue;
      const w = .004+.095*d;
      at.copy(p.origin).addScaledVector(p.dir,d).addScaledVector(x,w*f.u).addScaledVector(y,w*f.v);
      at.y -= .017*d*d;
      const r = f.size*Math.min(.013,.002+.0075*d)*(1-smoothstep(d,3.5,RANGE));
      droplet(at,r,1.6);
    }
  }

  function volume(centre, axis, radius, half, offset, strength) {
    if (spray.count>=SLICES+PUFFS || half<.00001) return;
    align(axis,centre);
    frame.scale(scale.set(radius,radius,half));
    info.setXYZW(spray.count, offset,half,radius,strength);
    spray.setMatrixAt(spray.count++,frame);
  }

  function residue(dt) {
    for (const f of puffs) {
      if (!f.life) continue;
      f.age += dt;
      if (f.age>=f.life) { f.life=0; continue; }
      const t = f.age/f.life;
      at.copy(f.pos).addScaledVector(f.velocity, f.age*(1-.43*t));
      at.y -= 1.8*f.age*f.age;
      volume(at,direction.copy(f.velocity).normalize(),.031+.095*t,.059+.069*t, f.life*83+t,-1.8*(1-t)**2);
      for (let i=0; i<6; ++i) {
        const b = flecks[f.fleck+i];
        centre.copy(at).addScaledVector(x,b.u*.075*t).addScaledVector(y,b.v*.075*t);
        centre.y -= 3.1*f.age*f.age;
        droplet(centre,(.003+.007*b.size)*(1-t*t),1.23);
      }
    }
    // Close, thick patches dominate. Take positions from the attached
    // frames so bubbles on a moving object move with it.
    const fizz = audio.fizz;
    ear.setFromMatrixPosition(k.camera?.matrixWorld ?? group.matrixWorld);
    let weight = 0, amount = 0;
    for (const r of patches) {
      if (!r.life) continue;
      r.age += dt;
      if (r.cleared || r.age>=r.life+DRY || !visible(r.mesh)) { r.mesh=null; r.life=0; continue; }
      const t = Math.min(1,r.age/r.life), expand = 1-Math.exp(-dt*18);
      const radius = Math.min(r.limit,r.spread*Math.cbrt(r.dose/.12));
      // Air drains out first. The base settles and widens slightly, while
      // each bubble cluster thins and breaks away at its own pace.
      r.width += (radius*(1+.06*smoothstep(t,0,.48))-r.width)*expand;
      r.height += (radius*r.rise*(1-t)**1.38-r.height)*expand;
      r.world.copy(r.frame);
      if (r.mesh) {
        r.mesh.updateWorldMatrix(true,false);
        r.world.premultiply(r.mesh.matrixWorld);
      }
      if (t<1 && r.height>.0001) {
        here.setFromMatrixPosition(r.world);
        const mass = r.coverage*r.width*r.height;
        const contribution = mass/(.3+here.distanceToSquared(ear));
        if (contribution>0) {
          amount += mass;
          weight += contribution;
          fizz.at.lerp(here,contribution/weight);
        }
        frame.copy(r.world).scale(scale.set(r.width,.92*r.width,r.height));
        rinse.state.setXY(deposits.count,r.index,t);
        deposits.setMatrixAt(deposits.count++,frame);
      }
      const wet = smoothstep(t,.06,.65)*(1-smoothstep(r.age,r.life,r.life+DRY));
      if (wet>0) {
        const w = r.width*(1.1-.14*smoothstep(r.age,r.life,r.life+DRY));
        frame.copy(r.world).scale(scale.set(w,.92*w,1));
        damp.setX(film.count,wet);
        film.setMatrixAt(film.count++,frame);
      }
    }
    fizz.level = Math.sqrt(Math.min(1,amount/.006));
  }

  function emit(dt, source, hit, normal, mesh) {
    const distance = direction.subVectors(hit,source).length();
    if (!distance) return;
    direction.divideScalar(distance);
    // A slice spans a finite interval of trigger time. Never quantise
    // the delivered dose to whole particles, even for a one-frame tap.
    let start = time;
    while (start<time+dt) {
      if (!current || current.mesh!==mesh || current.contact!==!!normal ||
          current.origin.distanceToSquared(source)>.01**2 || current.dir.dot(direction)<.999) {
        const p = current = free.pop() ?? parcel();
        p.fleck = (slice++ % SLICES)*FLECKS;
        p.start = p.end = start;
        p.origin.copy(source);
        p.dir.copy(direction);
        p.distance = Math.min(RANGE,distance);
        p.contact = !!normal && distance<=RANGE+.00001;
        p.mesh = mesh;
        p.point.copy(hit);
        p.paid = 0;
        if (p.contact) {
          p.normal.copy(normal).normalize();
          if (mesh) mesh.worldToLocal(p.local.copy(hit));
        }
        air.push(p);
      }
      const limit = current.start+.009;
      start = current.end = Math.min(time+dt,limit);
      if (start>=limit) current = null;
    }
  }

  function update(dt, source, hit, normal, seconds, mesh=null) {
    if (!seconds && !air.length && !spray.visible && !deposits.visible && !film.visible && !puff && !audio.wash.level) return;
    budget = clamp(k.fx?.budget?.() ?? k.getPreset?.().particleBudget ?? 1,.2,1);
    spray.material.uniforms.samples.value = budget>.8 ? 5 : 3;
    spray.count = deposits.count = drops.count = film.count = 0;
    if (seconds>0) emit(seconds,source,hit,normal,mesh);
    else current = null;
    time += dt;
    for (let i=air.length-1; i>=0; --i) {
      const p = air[i], arrival = p.start+p.distance/SPEED;
      const head = Math.min(p.distance,(time-p.start)*SPEED);
      const tail = Math.min(p.distance,(time-p.end)*SPEED);
      const mid = (head+tail)*.5;
      at.copy(p.origin).addScaledVector(p.dir,mid);
      volume(at,p.dir,.009+.092*head,(head-tail)*.5,(mid-time*SPEED)*7,mid);
      if (head>tail) airborne(p);
      if (p.contact && time>arrival) {
        const due = Math.min(p.end-p.start,time-arrival);
        if (p.paid===0) p.contact=impact(p);
        if (p.contact && due>p.paid) {
          pulse(audio.impact,p.point,due-p.paid);
          deposit(p,due-p.paid);
          onLand(p.point,due-p.paid);
        }
        p.paid = due;
      }
      if (time>=p.end+p.distance/SPEED) {
        if (current===p) current=null;
        p.mesh=null;
        air.splice(i,1);
        free.push(p);
      }
    }
    envelope(audio.impact,dt,1);      // seconds of discharge per simulated second
    envelope(audio.wash,dt,120);      // ml/s in a full hand pour
    residue(dt);
    if (dirty) { rinse.map.needsUpdate = true; dirty = false; }
    film.visible = film.count>0;
    if (film.visible) film.instanceMatrix.needsUpdate = damp.needsUpdate = true;
    drops.visible = drops.count>0;
    if (drops.visible) drops.instanceMatrix.needsUpdate = true;
    spray.visible = spray.count>0;
    deposits.visible = deposits.count>0;
    if (spray.visible) info.needsUpdate = spray.instanceMatrix.needsUpdate = true;
    if (deposits.visible) deposits.instanceMatrix.needsUpdate = rinse.state.needsUpdate = true;
    if (!air.length && !spray.visible && !deposits.visible && !film.visible && !audio.wash.level) reset();
  }

  function reset() {
    current = null;
    for (const channel of Object.values(audio)) channel.amount = channel.level = 0;
    while (air.length) {
      const p = air.pop();
      p.mesh=null;
      free.push(p);
    }
    for (const r of patches) { r.mesh=null; r.life=0; }
    for (const f of puffs) f.life=0;
    time = patch = puff = nextPuff = 0;
    deposits.count = spray.count = drops.count = film.count = 0;
    deposits.visible = spray.visible = drops.visible = film.visible = false;
  }
  return {update, reset, touches, wash, audio, get active(){ return deposits.visible; }};
}
