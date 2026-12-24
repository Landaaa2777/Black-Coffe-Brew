import * as THREE from 'three';
import { shardMaterial } from './burn.js';

const V = () => new THREE.Vector3();
const cutMaterial = new THREE.MeshPhysicalMaterial({color:0x96b7ae, roughness:.12, metalness:.16, transparent:true,opacity:.68,side:THREE.DoubleSide,forceSinglePass:true});
const clayCut = new THREE.MeshStandardMaterial({color:0xd2b99c, roughness:.86, side:THREE.DoubleSide});

// Clip the exported shell, including its inside wall, in impact-centred coordinates.
// Keep normals and UVs attached to each clipped polygon.
function readShell(root, impact, apart) {
  const polys=[], materials=[], normalMatrix=new THREE.Matrix3();
  root.updateWorldMatrix(true,true);
  root.traverse(o=>{
    if(!o.isMesh || (!o.visible && o!==root) || /shadow|reflection|_(coffee|water|milk|liquid|beans|grounds|slurry)$/i.test(o.name)) return;
    for(let p=o;p!==root;p=p.parent) if(apart?.has(p) || p.userData.liquid_kind || /_(coffee|water|milk|liquid)$/i.test(p.name)) return;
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
  geo.setAttribute('burnt',new THREE.BufferAttribute(new Uint8Array(positions.length/3),1,true));
  geo.computeBoundingBox();
  return new THREE.Mesh(geo,used);
}

// One mesh per material out of many pieces that have stopped moving. It is done a little at
// a time: a generator that pauses every few thousand vertices.
function* weld(meshes) {
  const runs=new Map(),out=[];
  for(const mesh of meshes){
    mesh.updateMatrix();
    for(const g of mesh.geometry.groups){
      const m=mesh.material[g.materialIndex];
      if(!g.count)continue;
      if(!runs.has(m))runs.set(m,[]);
      runs.get(m).push([mesh,g]);
    }
  }
  let credit=0;
  for(const [material,list] of runs){
    const count=list.reduce((n,[,g])=>n+g.count,0);
    const pos=new Float32Array(count*3),nor=new Float32Array(count*3),uv=new Float32Array(count*2),burnt=new Uint8Array(count);
    let i=0;
    for(const [mesh,g] of list){
      const {position,normal,uv:map,burnt:black}=mesh.geometry.attributes,P=position.array,N=normal.array,e=mesh.matrix.elements;
      uv.set(map.array.subarray(g.start*2,(g.start+g.count)*2),i*2);
      burnt.set(black.array.subarray(g.start,g.start+g.count),i);
      for(let j=g.start*3,end=j+g.count*3,k=i*3;j<end;j+=3,k+=3){
        const x=P[j],y=P[j+1],z=P[j+2],a=N[j],b=N[j+1],c=N[j+2];
        pos[k]=e[0]*x+e[4]*y+e[8]*z+e[12];pos[k+1]=e[1]*x+e[5]*y+e[9]*z+e[13];pos[k+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
        nor[k]=e[0]*a+e[4]*b+e[8]*c;nor[k+1]=e[1]*a+e[5]*b+e[9]*c;nor[k+2]=e[2]*a+e[6]*b+e[10]*c;
      }
      i+=g.count;credit+=g.count;
      if(credit>12000){credit=0;yield;}
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    geo.setAttribute('burnt',new THREE.BufferAttribute(burnt,1,true));
    geo.computeBoundingSphere();
    const still=new THREE.Mesh(geo,material);
    still.name='Broken pieces at rest';still.layers.set(1);still.raycast=()=>{};
    still.matrixAutoUpdate=false;
    out.push(still);
  }
  return out;
}

export function createFracture({group,getPreset,environment}) {
  // What breaks stays broken. Each breakage is a heap of rigid pieces: while they move,
  // each one is its own mesh; once all of them are asleep the heap is drawn as one, and
  // it comes apart again when something knocks it.
  const heaps=[], optical=new Map();
  function stand(heap,whole){
    if(whole){
      heap.welding ??= weld(heap.shards.map(s=>s.mesh));
      const {done,value}=heap.welding.next();
      if(!done)return;
      heap.welding=null;heap.still=value;
      for(const m of heap.still)group.add(m);
    }else{
      for(const m of heap.still){m.removeFromParent();m.geometry.dispose();}
      heap.still=null;
    }
    heap.quiet=0;
    for(const s of heap.shards)s.mesh.visible=!whole;
  }
  const surface=src=>shardMaterial(plain(src));
  function plain(src){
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
    const materials=new Set([shardMaterial(cutMaterial,true),shardMaterial(clayCut)]);
    for(const name of ['Kitchen_LatteGlass_1','WaterCarafe','BeanJar','Cup','Mug','Kitchen_CappuccinoCup_1','Kitchen_PottedPlant']){
      nodes[name]?.traverse(o=>{
        if(!o.isMesh||Array.isArray(o.material)||/shadow|reflection|liquid|water|milk|beans|coffee/i.test(o.name))return;
        materials.add(surface(o.material));
      });
    }
    return [...materials];
  }
  // Everything that can break is cut while the kitchen loads: cutting a glass live took
  // up to 40 ms, a visible jerk at the worst moment. The impact still decides where each
  // piece starts and how hard it is pushed.
  // The cut pieces are kept, so a replacement breaks as smoothly as the first one.
  const prepared=new WeakMap();
  const upright=V().set(0,1,0);
  // Returns the new meshes, for their buffers to be uploaded before they are needed.
  // `apart` are the nodes that come off whole, such as the dripper standing on its server.
  function prepare(object,glass,world,apart){
    if(prepared.has(object))return [];
    const budget=getPreset().particleBudget,light=[];
    const result=cut(object,object.getWorldPosition(V()),glass,budget,upright,9,false,light,apart);
    if(!result)return [];
    const pieces=[...new Set([...result,...light])];
    for(const c of pieces){
      c.mesh.geometry.computeBoundingSphere();
      c.hull=world?.hull?.(c.mesh);
    }
    prepared.set(object,{result,light,glass,rotation:object.getWorldQuaternion(new THREE.Quaternion())});
    return pieces.map(c=>c.mesh);
  }
  function cut(object,point,glass,budget,face,speed,burst,light=null,apart=null){
    const {polys,materials}=readShell(object,point,apart);
    if(!polys.length)return;
    for(let i=0;i<materials.length;i++)materials[i]=surface(materials[i]);
    // The glass releases a stopper or a steel lid in one piece.
    const shell=[],fittings=new Map();
    for(const p of polys){
      if(glass && /steel|chrome|brass|copper|walnut|cork|bakelite|rubber/i.test(materials[p.mat].name)){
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
      mesh:piece(c,materials,glass?shardMaterial(cutMaterial,true):shardMaterial(clayCut),glass?.0012:.0024)
    };
    if(light)for(let i=0;i<light.length;i++)light[i]=build(light[i]);
    return cells.map(build);
  }
  // The soot it had when it broke goes with every piece, vertex by vertex.
  function blacken(mesh,stain){
    const from=mesh.geometry,geo=new THREE.BufferGeometry(),pos=from.attributes.position,burnt=new Uint8Array(pos.count),p=V();
    mesh.updateMatrix();
    for(let i=0;i<pos.count;i++)burnt[i]=255*stain(p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix));
    for(const [name,a] of Object.entries(from.attributes))geo.setAttribute(name,a);
    geo.setAttribute('burnt',new THREE.BufferAttribute(burnt,1,true));
    for(const g of from.groups)geo.addGroup(g.start,g.count,g.materialIndex);
    geo.boundingBox=from.boundingBox;geo.boundingSphere=from.boundingSphere;
    mesh.geometry=geo;
  }
  function breakShell({object,point,material,speed,velocity,physics,normal,stain},burst=false) {
    if(!object)return;
    const glass=material==='glass',budget=getPreset().particleBudget;
    const face=normal?.clone().normalize() ?? upright.clone();
    if(velocity && face.dot(velocity)>0)face.negate();
    const cached=prepared.get(object);
    let cells;
    // Several things at once use fewer pieces.
    let turn=null;
    if(cached&&cached.glass===glass){
      cells=((burst||speed<6)&&cached.light.length?cached.light:cached.result)
        .map(c=>({...c,centre:c.centre.clone(),mesh:new THREE.Mesh(c.mesh.geometry,c.mesh.material)}));
      const rotation=object.getWorldQuaternion(new THREE.Quaternion()).multiply(cached.rotation.clone().invert());
      const offset=object.getWorldPosition(V()).sub(point);
      for(const c of cells)c.centre.applyQuaternion(rotation).add(offset);
      turn=rotation;
    }else cells=cut(object,point,glass,budget,face,speed,burst);
    if(!cells)return;
    const tangent=V().set(Math.random()-.5,Math.random()-.5,Math.random()-.5).cross(face).normalize();
    const incoming=velocity?.clone() ?? face.clone().multiplyScalar(-speed);
    const slide=incoming.clone().addScaledVector(face,-incoming.dot(face));
    const approach=Math.max(0,-incoming.dot(face));
    const heap={shards:[],still:null,quiet:0};
    for(const c of cells){
      const mesh=c.mesh;
      mesh.name='Fractured '+object.name;mesh.layers.set(1);mesh.raycast=()=>{};
      mesh.position.copy(point).add(c.centre);if(turn)mesh.quaternion.copy(turn);group.add(mesh);
      if(stain)blacken(mesh,stain);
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
      heap.shards.push({mesh,impulse,spin,world:physics,physics:null,glass:glass&&!c.fitting,hull:c.hull});
    }
    if(heap.shards.length)heaps.push(heap);
  }
  function update(dt){
    let welded=false;
    for(const heap of heaps){
      if(heap.still){
        if(heap.shards.some(s=>s.physics?.awake()))stand(heap,false);
        else continue;
      }
      let moving=false;
      for(const s of heap.shards){
        s.physics ??= s.world?.fragment(s.mesh,s.impulse,s.spin,s.glass,s.hull);
        if(!s.physics)continue;
        s.physics.sync(dt);
        if(s.physics.awake())moving=true;
      }
      heap.quiet=moving?0:heap.quiet+dt;
      if(moving)heap.welding=null;
      if(heap.quiet>.5&&!welded){stand(heap,true);welded=true;}
    }
  }
  function reset(){
    for(const heap of heaps){
      if(heap.still)stand(heap,false);
      for(const s of heap.shards){s.physics?.dispose();s.mesh.removeFromParent();}
    }
    heaps.length=0;
  }
  return {prepare,warmMaterials,breakShell,update,reset,
    stats(){return {heaps:heaps.length,pieces:heaps.reduce((n,h)=>n+h.shards.length,0),
      still:heaps.filter(h=>h.still).length};}};
}
