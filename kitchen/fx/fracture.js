import * as THREE from 'three';

const V = () => new THREE.Vector3();
const cutMaterial = new THREE.MeshPhysicalMaterial({color:0x96b7ae, roughness:.12, metalness:.16, transparent:true,opacity:.68,side:THREE.DoubleSide});
const clayCut = new THREE.MeshStandardMaterial({color:0xd2b99c, roughness:.86, side:THREE.DoubleSide});

// Clip the exported shell, including its inside wall, in impact-centred coordinates.
// Keep normals and UVs attached to each clipped polygon.
function readShell(root, impact) {
  const polys=[], materials=[], normalMatrix=new THREE.Matrix3();
  root.updateWorldMatrix(true,true);
  root.traverse(o=>{
    if(!o.isMesh || (!o.visible && o!==root) || /shadow|reflection|_(coffee|water|milk|liquid|beans|grounds|slurry)$/i.test(o.name)) return;
    for(let p=o;p!==root;p=p.parent) if(p.userData.liquid_kind || /_(coffee|water|milk|liquid)$/i.test(p.name)) return;
    const geo=o.geometry, pos=geo.attributes.position, normal=geo.attributes.normal;
    if(!pos || !normal) return;
    const source=Array.isArray(o.material)?o.material:[o.material];
    const base=materials.length;
    materials.push(...source);
    normalMatrix.getNormalMatrix(o.matrixWorld);
    const vertices=[], weld=new Map();
    // Dense blown glass has many longitudinal subdivisions. Collapse sub-mm
    // neighbours with the same orientation before clipping to keep the impact cheap.
    for(let i=0;i<pos.count;i++){
      const p=V().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(impact);
      const n=V().fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();
      const uv=new THREE.Vector2();
      if(geo.attributes.uv) uv.fromBufferAttribute(geo.attributes.uv,i);
      let v={p,n,uv,mask:0};
      if(pos.count>9000){
        const key=[p.x,p.y,p.z].map(a=>Math.round(a/.0013)).concat([n.x,n.y,n.z].map(a=>Math.round(a*3))).join(',');
        if(weld.has(key)) v=weld.get(key); else weld.set(key,v);
      }
      vertices.push(v);
    }
    const ix=geo.index, groups=geo.groups.length?geo.groups:[{start:0,count:ix?.count??pos.count,materialIndex:0}];
    for(const g of groups)for(let i=g.start;i<g.start+g.count;i+=3){
      const a=vertices[ix?ix.getX(i):i], b=vertices[ix?ix.getX(i+1):i+1], c=vertices[ix?ix.getX(i+2):i+2];
       if(a!==b && b!==c && a!==c)polys.push({v:[a,b,c],mat:base+(source.length>1?g.materialIndex:0)});
    }
  });
  return {polys,materials};
}

function cell(polys) {
  const box=new THREE.Box3();
  for(const p of polys) for(const v of p.v) box.expandByPoint(v.p);
  const size=box.getSize(V()), centre=box.getCenter(V());
  return {polys,size,centre,score:size.lengthSq()/(.025+centre.length())};
}

function bisect(c,bit,crack) {
  const axis=V().set(Math.random()-.5,Math.random()-.5,Math.random()-.5);
  const {size}=c;
  if(size.y>size.x && size.y>size.z) axis.y+=Math.sign(axis.y)||1;
  else if(size.x>size.z) axis.x+=Math.sign(axis.x)||1;
  else axis.z+=Math.sign(axis.z)||1;
  axis.normalize();
  if(crack)axis.copy(crack);
  const offset=crack ? (Math.random()-.5)*.003 : axis.dot(c.centre)+(Math.random()-.5)*.24*size.length();
  const sides=[[],[]];
  for(const poly of c.polys){
    const ds=poly.v.map(v=>axis.dot(v.p)-offset);
    if(ds.every(d=>d>=0)){sides[1].push(poly);continue;}
    if(ds.every(d=>d<=0)){sides[0].push(poly);continue;}
    const clipped=[[],[]];
    for(let j=0;j<ds.length;j++){
      const k=(j+1)%ds.length,a=poly.v[j],b=poly.v[k];
      clipped[+(ds[j]>=0)].push(a);
      if((ds[j]>=0)===(ds[k]>=0)) continue;
      const t=ds[j]/(ds[j]-ds[k]);
      const hit={p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),uv:a.uv.clone().lerp(b.uv,t),mask:(a.mask&b.mask)|bit};
      clipped[0].push(hit);clipped[1].push(hit);
    }
    for(let j=0;j<2;j++)if(clipped[j].length>=3)sides[j].push({v:clipped[j],mat:poly.mat});
  }
  return sides.every(s=>s.length)?sides.map(cell):null;
}

function piece(c,materials,edge,thickness) {
  const positions=[],normals=[],uv=[],geo=new THREE.BufferGeometry();
  const used=[], routes=new Map(), rims=[];
  function vertex(v,inset=0,faceNormal=v.n){
    const p=v.p,n=v.n,centre=c.centre;
    positions.push(p.x-centre.x-inset*n.x,p.y-centre.y-inset*n.y,p.z-centre.z-inset*n.z);
    normals.push(faceNormal.x,faceNormal.y,faceNormal.z);uv.push(v.uv.x,v.uv.y);
  }
  for(const p of c.polys){
    if(!routes.has(p.mat))routes.set(p.mat,[]);
    routes.get(p.mat).push(p);
  }
  for(const [id,list] of routes){
    const start=positions.length/3;
    for(const p of list){
      for(let j=2;j<p.v.length;j++){vertex(p.v[0]);vertex(p.v[j-1]);vertex(p.v[j]);}
      for(let j=0;j<p.v.length;j++){
        const a=p.v[j],b=p.v[(j+1)%p.v.length];
        if(a.mask&b.mask)rims.push([a,b]);
      }
    }
    geo.addGroup(start,positions.length/3-start,used.length);used.push(materials[id]);
  }
  const start=positions.length/3;
  for(const [a,b] of rims){
    const face=V().subVectors(b.p,a.p).cross(a.n).normalize();
    vertex(a,0,face);vertex(b,0,face);vertex(a,thickness,face);
    vertex(b,0,face);vertex(b,thickness,face);vertex(a,thickness,face);
  }
  geo.addGroup(start,positions.length/3-start,used.length);used.push(edge);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeBoundingBox();
  return new THREE.Mesh(geo,used);
}

export function createFracture({group,getPreset,environment}) {
  const shards=[], optical=new Map();
  function remove(s){
    s.physics?.dispose();s.mesh.removeFromParent();s.mesh.geometry.dispose();
  }
  function surface(src){
    if(src.name!=='Borosilicate_2mm'&&!src.lightMap&&!(src.transmission>.5))return src;
    if(!optical.has(src)){
      const m=src.clone();m.lightMap=null;
      if(src.transmission>.5){
         m.transmission=0;m.transparent=true;m.opacity=.17;m.depthWrite=false;
         m.color.setRGB(.31,.39,.37,THREE.SRGBColorSpace);
         m.side=THREE.FrontSide;m.envMap=environment;m.roughness=.045;m.clearcoat=1;
         m.onBeforeCompile=shader=>{
           shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
             float grazing = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
             diffuseColor.a = .12 + .58 * grazing;
             outgoingLight += reflectedLight.indirectSpecular * 1.6;
             #include <opaque_fragment>`);
         };
      }
      optical.set(src,m);
    }
    return optical.get(src);
  }
  function warmMaterials(nodes){
    const materials=new Set([cutMaterial,clayCut]);
    for(const name of ['Kitchen_LatteGlass_1','WaterCarafe','BeanJar','Cup','Mug','Kitchen_CappuccinoCup_1','Kitchen_PottedPlant']){
      nodes[name]?.traverse(o=>{
        if(!o.isMesh||Array.isArray(o.material)||/shadow|reflection|liquid|water|milk|beans|coffee/i.test(o.name))return;
        materials.add(surface(o.material));
      });
    }
    return [...materials];
  }
  // Prepare a single-use set for intact rigid vessels. Work in the initial
  // world orientation, in metres, just as for a live cut. The impact still
  // determines where each shard starts and how much impulse it receives.
  const prepared=new WeakMap();
  const hullSamples=[];
  const upright=V().set(0,1,0);
  function prepare(nodes,stage){
    const glasses=['Kitchen_LatteGlass_1','Kitchen_LatteGlass_2','Kitchen_ShotGlass_1','Kitchen_ShotGlass_2',
      'Kitchen_Chemex','WaterCarafe','MilkBottle','BeanJar','Kitchen_CinnamonJar','Kitchen_BrownSugarJar',
      'SyrupVanilla','SyrupCaramel','Kitchen_Grinder_HopperGlass'];
    const ceramics=['Kitchen_CappuccinoCup_1','Kitchen_CappuccinoCup_2','Cup','Mug',
      'Kitchen_WarmerCup_1','Kitchen_WarmerCup_2','Kitchen_WarmerCup_3','Kitchen_WarmerCup_4',
      'Kitchen_ShelfCup_0','Kitchen_ShelfCup_1'];
    let bytes=0;
    for(const name of [...glasses,...ceramics]){
      const object=nodes[name];
      if(!object||bytes>20*1024*1024)continue;
      const glass=glasses.includes(name),budget=getPreset().particleBudget;
      const origin=object.getWorldPosition(V());
      const light=[];
      const result=cut(object,origin,glass,budget,upright,9,false,light);
      if(!result)continue;
      const pieces=new Set([...result,...light]);
      for(const c of pieces){
        const geometry=c.mesh.geometry;
        geometry.computeBoundingSphere();
        bytes+=geometry.attributes.position.count*32;
        stage.add(c.mesh);
        if(glass&&hullSamples.length<18)hullSamples.push(c.mesh);
      }
      prepared.set(object,{result,light,budget,glass,rotation:object.getWorldQuaternion(new THREE.Quaternion())});
    }
  }
  function warmPhysics(world){
    // Prime the actual convex hull and rigid body paths, then remove the
    // temporary bodies before the first world step. No simulated impacts.
    if(!world?.fragment)return;
    for(const mesh of hullSamples)world.fragment(mesh,V(),V(),true).dispose();
    hullSamples.length=0;
  }
  function cut(object,point,glass,budget,face,speed,burst,light=null){
    const {polys,materials}=readShell(object,point);
    if(!polys.length)return;
    for(let i=0;i<materials.length;i++)materials[i]=surface(materials[i]);
    // The glass releases a stopper or a steel lid in one piece.
    const shell=[],fittings=new Map();
    for(const p of polys){
      if(glass && /steel|chrome|brass|walnut|cork|bakelite|rubber/i.test(materials[p.mat].name)){
        if(!fittings.has(p.mat))fittings.set(p.mat,[]);
        fittings.get(p.mat).push(p);
      }else shell.push(p);
    }
    const cells=shell.length?[cell(shell)]:[];
    const tangent=V().set(Math.random()-.5,Math.random()-.5,Math.random()-.5).cross(face).normalize();
    const strike=THREE.MathUtils.clamp((speed-3)/7,0,1);
    const target=Math.round((burst?(glass?8:6):glass?18+11*strike:11+7*strike)*budget);
    // The first cracks fan out from the contact. Secondary splits favour
    // the impact zone, leaving larger curved sections on the opposite side.
    let bit=1;
    if(glass && cells.length){
      for(let i=0;i<2;i++){
        const crack=tangent.clone().applyAxisAngle(face,i*(1.25+Math.random()*.55));
        for(const c of cells.slice()){
          const halves=bisect(c,1<<bit++,crack);
          if(halves)cells.splice(cells.indexOf(c),1,...halves);
        }
      }
    }
    // Retain the larger pieces before the last splits for gentle drops.
    const gentle=Math.round((glass?20:12)*budget);
    while(cells.length && cells.length<target && bit<31){
      if(light&&!light.length&&cells.length>=gentle)light.push(...cells);
      cells.sort((a,b)=>b.score-a.score);
      const halves=bisect(cells[0],1<<bit++);
      if(halves)cells.splice(0,1,...halves);else cells[0].score=0;
    }
    for(const fitting of fittings.values()){
      const c={...cell(fitting),fitting:true};
      cells.push(c);if(light?.length)light.push(c);
    }
    // A cell shared by both strengths needs only one set of GPU buffers.
    const build=c=>c.shard??={
      centre:c.centre,size:c.size,fitting:c.fitting,
      mesh:piece(c,materials,glass?cutMaterial:clayCut,glass?.0012:.0024)
    };
    if(light)for(let i=0;i<light.length;i++)light[i]=build(light[i]);
    return cells.map(build);
  }
  function breakShell({object,point,material,speed,velocity,physics,normal},burst=false) {
    if(!object)return;
    const glass=material==='glass',budget=getPreset().particleBudget;
    const face=normal?.clone().normalize() ?? upright.clone();
    if(velocity && face.dot(velocity)>0)face.negate();
    const cached=prepared.get(object);
    let cells;
    // Bursts use fewer pieces, and changing quality invalidates the count.
    if(cached&&!burst&&cached.budget===budget&&cached.glass===glass){
      cells=speed<6&&cached.light.length?cached.light:cached.result;
      const unused=cells===cached.light?cached.result:cached.light;
      for(const c of unused)if(!cells.includes(c))c.mesh.geometry.dispose();
      prepared.delete(object);
      const rotation=object.getWorldQuaternion(new THREE.Quaternion()).multiply(cached.rotation.invert());
      const offset=object.getWorldPosition(V()).sub(point);
      for(const c of cells){
        c.mesh.frustumCulled=true;
        c.centre.applyQuaternion(rotation).add(offset);
        if(Math.abs(rotation.w)<.999999)c.mesh.geometry.applyQuaternion(rotation);
      }
    }else cells=cut(object,point,glass,budget,face,speed,burst);
    if(!cells)return;
    const tangent=V().set(Math.random()-.5,Math.random()-.5,Math.random()-.5).cross(face).normalize();
    const incoming=velocity?.clone() ?? face.clone().multiplyScalar(-speed);
    const slide=incoming.clone().addScaledVector(face,-incoming.dot(face));
    const approach=Math.max(0,-incoming.dot(face));
    for(const c of cells){
      const mesh=c.mesh;
      mesh.name='Fractured '+object.name;mesh.layers.set(1);mesh.raycast=()=>{};
      mesh.position.copy(point).add(c.centre);group.add(mesh);
      const radius=Math.max(.006,c.size.length()*.5);
      const scatter=THREE.MathUtils.clamp(.032/radius,.38,1.45)*(c.fitting?.42:glass?1:.75);
      const outward=c.centre.clone().addScaledVector(face,-c.centre.dot(face));
      outward.addScaledVector(tangent,(Math.random()-.5)*.009).normalize();
      const impulse=slide.clone().multiplyScalar(.27+Math.random()*.17);
      impulse.addScaledVector(outward,Math.min(2.5,speed*.21)*scatter*(.46+Math.random()*.65));
      // The side nearest the contact rebounds first. The far side keeps
      // moving towards the support under the original impact momentum.
      const near=Math.exp(-Math.max(0,c.centre.dot(face))/.055);
      impulse.addScaledVector(face,approach*((.11+.16*Math.random())*near-.12*(1-near)));
      impulse.clampLength(0,4.8);
      const spin=outward.clone().cross(face).multiplyScalar(Math.min(34,speed*.09/radius)*(.48+Math.random()));
      spin.addScaledVector(face,(Math.random()-.5)*speed*1.4);
      mesh.position.addScaledVector(outward,.00065);
      shards.push({mesh,impulse,spin,world:physics,physics:null,glass:glass&&!c.fitting});
    }
    trim();
  }
  function trim(){while(shards.length>Math.floor(74*getPreset().particleBudget)) remove(shards.shift());}
  function update(dt){
    trim();
    for(const s of shards){
      s.physics ??= s.world?.fragment(s.mesh,s.impulse,s.spin,s.glass);
      s.physics?.sync(dt);
    }
  }
  return {prepare,warmPhysics,warmMaterials,breakShell,update,reset(){for(const s of shards)remove(s);shards.length=0;}};
}
