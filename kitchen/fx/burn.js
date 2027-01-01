import * as THREE from 'three';
import {BACK} from './deeper.js';
import {lift,LIFT} from './hours.js';

// What the heat does to things. Every surface of the kitchen is divided into small cells: the
// room and the furniture in one grid of 3 cm, and each thing that can be picked up in its own
// grid, which moves with it. A cell has a temperature, a layer of soot and, if it burns, fuel.
// A flame leaves a black stain on everything. Wood then catches fire near 330 °C, burns and ends as
// charcoal; paper is alight at once and burns away to nothing; glass cracks (fire.js); metal, china,
// stone and the rest stay black. The state is kept in 3D textures, and one shader patch draws it on
// the materials the kitchen already has.
export const WOOD=1,METAL=2,GLASS=3,STONE=4,PAPER=5;
const ROOM_CELL=.03,SIDE=20,COLS=12,ROWS=14;       // a thing's grid: 20 cells a side, 168 of them in one texture
const BRICK=16;
const AMBIENT=21,SIGMA=5.67e-8;
export const IGNITES=330;
// Heat to warm the skin of each kind by one degree, J/(m²·K). Wood is the outer two millimetres;
// metal 1.2 mm of steel; glass 2 mm; paper a fifth of a millimetre.
const CAPACITY=[0,1050,4600,3900,9000,260];
const EVAPORATE=2.4e6;                             // J/kg to heat and evaporate water on the surface
const CREEP=7.2e3;                                 // W/m² that a burning cell gives to the one beside it: two of them light it
const POOL_FEED=30e3;                              // W/m² that a flame gives back to the wood under it

const WOODEN=/KitchenWood|WalnutVeneer|HerringboneParquet|wooden_|Kit walnut|Station shelf/i;
const GLASSY=/Borosilicate|Kit glass|ScaleScreenGlass|HobCeramicGlass/i;
// The liquids end in their name (Cup_Coffee); CoffeeZone is a wall of cupboards, and they do burn.
const LEAVE=/ContactShadow|WarmBulb|_(Coffee|Water|Milk|Liquid|Slurry)(_|$)|Glow/i;

/* ---- The look of burnt things ---------------------------------------------- */
const VERTEX=`
  varying vec3 burnW; varying vec3 burnP; uniform mat4 burnFrom;
  #ifdef BURN_SHARD
    attribute float burnt; varying float burnA;
  #endif
`;
const PLACE=`#include <project_vertex>
  {
    #ifdef BURN_SHARD
      burnA=burnt;
    #endif
    vec4 burnAt=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      burnAt=instanceMatrix*burnAt;
    #endif
    burnAt=modelMatrix*burnAt;burnW=burnAt.xyz;burnP=(burnFrom*burnAt).xyz;
  }`;
const COMMON=LIFT+`
  varying vec3 burnW; varying vec3 burnP;
  #ifdef BURN_SHARD
    varying float burnA;                           // a broken piece keeps the stain it had (fracture.js)
  #endif
  uniform sampler3D burnMap; uniform vec3 burnMin,burnDiv,burnLo,burnSpan; uniform float burnOn,burnKind,burnSeat,fireTime;
  uniform vec4 fireAt[3]; uniform vec3 fireTint[3];
  float burnCoal=0.,burnSoot=0.,burnScale=0.,burnHigh=0.; vec3 burnGlow=vec3(0.);
  float burnHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float burnNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(burnHash(i),burnHash(i+vec3(1,0,0)),f.x),mix(burnHash(i+vec3(0,1,0)),burnHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(burnHash(i+vec3(0,0,1)),burnHash(i+vec3(1,0,1)),f.x),mix(burnHash(i+vec3(0,1,1)),burnHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
  // Charred wood splits into blocks: how far the nearest crack is, and a number for each block.
  vec2 burnBlocks(vec3 x){vec3 i=floor(x),f=fract(x);float a=9.,b=9.,id=0.;
    for(int n=0;n<27;n++){vec3 g=vec3(float(n%3),float((n/3)%3),float(n/9))-1.,c=i+g;
      vec3 o=vec3(burnHash(c),burnHash(c+31.7),burnHash(c+74.3));vec3 r=g+.15+.7*o-f;float d=dot(r,r);
      if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}
    return vec2(sqrt(b)-sqrt(a),id);}
  // Glowing charcoal, a muted orange next to the soft flames (firesim.js).
  vec3 burnEmber(float e){e=clamp(e,0.,1.15);return .95*pow(e,2.)*vec3(1.,.23,.03);}
  // How black the soot is: 'soot' is what lies there, 'n' a grain. It ends in smudges, not in a line.
  float burnBlack(float soot,float n,vec3 p){
    float streak=burnNoise(p*vec3(23.,7.,23.));
    return smoothstep(.10,.62,soot+(n*.5+streak*.5-.5)*min(.5,soot*1.6));}
  vec3 burnBump(vec3 pos,vec3 n,float h){
    vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1);
    vec3 b=abs(det)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2);float l=dot(b,b);
    return l>1e-20?b*inversesqrt(l):n;}          // seen edge-on there is no slope to work out
`;
const COLOUR=`#include <color_fragment>
  #ifndef BURN_SHARD
  if(burnOn>.5){
    vec3 at=(burnP-burnMin)*burnDiv;
    vec4 burn=all(greaterThan(at,vec3(0.)))&&all(lessThan(at,vec3(1.)))?texture(burnMap,burnLo+at*burnSpan):vec4(0.);
    if(burn.a>.03&&dot(burn.rgb,vec3(1.))>.002){
      burn.rgb/=burn.a;
      float n=burnNoise(burnP*41.)*.6+burnNoise(burnP*113.)*.4,celsius=burn.g*1200.;
      bool wooden=burnKind<1.5&&burnP.y>burnSeat;
      if(wooden){
        float c=burn.r*1.25,ash=clamp(burn.r*5.-4.,0.,1.);
        float scorch=smoothstep(.015,.3,c+(n-.5)*min(.24,c*3.)),coal=smoothstep(.33,.54,c+(n-.5)*.36);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.235,.13),scorch);
        float ember=0.;
        if(coal>.004){
          // It splits into plates across the grain, with finer cracks in them. They are domed, dark in
          // between and dusted with ash, most of all along their rims.
          vec3 x=burnP+.0022*sin(burnP.zxy*73.+5.*n);
          vec2 block=burnBlocks(x*vec3(40.,52.,40.));
          float fine=1.-smoothstep(.0,.055,abs(burnNoise(x*96.)-.5)),gap=1.-smoothstep(.02,.20,block.x),dome=smoothstep(.0,.42,block.x);
          float dust=smoothstep(.42,.72,n+.22*(block.y-.5))*(1.-gap)*(1.-.5*fine),rim=smoothstep(.10,.22,block.x)*(1.-smoothstep(.22,.46,block.x));
          vec3 black=mix(vec3(.010,.009,.0085),vec3(.052,.046,.041),block.y*.6+n*.4)*(1.-.85*gap)*(1.-.45*fine);
          black=mix(black,vec3(.36,.325,.29),clamp(dust*(.10+.30*rim)+ash*dust*(.45+.5*rim),0.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,black,coal);
          burnHigh=coal*(.0052*dome-.0052-.0012*fine+.0010*n);
          float breath=.55+.45*burnNoise(burnP*19.+vec3(0.,-fireTime*.55,fireTime*.21));
          float live=smoothstep(.30,.58,burn.g),e=clamp((celsius-430.)/520.,0.,1.);
          // The embers show in the cracks, more in some than in others, and light the sides of the plates.
          float vein=smoothstep(.25,.70,burnNoise(burnP*27.+7.));
          ember=live*coal*max((.30+.95*e*breath)*(gap*(.35+.65*vein)+.30*(1.-dome)*vein),e*breath*(.18+.30*vein)*(1.-dust));
        }
        // The bright edge where the fire eats into sound wood.
        float front=c+(n-.5)*.36-.42;
        burnGlow+=burnEmber(max(ember,(.45+.75*n)*smoothstep(.25,.5,burn.g)*smoothstep(.075,.0,abs(front))));
        burnCoal=coal;
      }else if(burnKind<2.5){
        // Metal goes black, first where the flame touches it and then wherever it has been very hot.
        burnScale=smoothstep(372.,470.,burn.r*1200.+(n-.5)*46.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.040,.037,.036),burnScale);
        burnHigh=-burnScale*.0005*n;
      }else if(burnKind>4.5){
        // Paper browns, goes black and is eaten away from a thin glowing edge.
        float c=burn.r+(n-.5)*.26*smoothstep(0.,.15,burn.r);
        if(c>.80)discard;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.31,.15),smoothstep(.02,.15,c));
        burnCoal=smoothstep(.13,.36,c);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.016,.015)*(.6+.9*n),burnCoal);
        burnGlow+=burnEmber(1.1*smoothstep(.11,.0,abs(c-.77))*smoothstep(.2,.45,burn.g));
      }
      burnSoot=burnBlack(burn.b,n,burnP)*(1.-burnCoal);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0052,.0047,.0045)*(.6+.8*n),burnSoot);
    }
  }
  #else
    burnSoot=burnA;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0052,.0047,.0045),burnA);
  #endif`;
// Clear glass has no colour of its own to blacken: the soot lies on it and hides what is behind.
const FILM=`#include <opaque_fragment>
  {
    #ifdef BURN_SHARD
      float soot=burnA,n=.5;
    #else
      float soot=0.,n=.5;vec3 at=(burnP-burnMin)*burnDiv;
      if(burnOn>.5&&all(greaterThan(at,vec3(0.)))&&all(lessThan(at,vec3(1.)))){
        vec4 burn=texture(burnMap,burnLo+at*burnSpan);
        if(burn.a>.03){n=burnNoise(burnP*41.)*.6+burnNoise(burnP*113.)*.4;soot=burnBlack(burn.b/burn.a,n,burnP);}
      }
    #endif
    if(soot>.002){
      float cover=mix(gl_FragColor.a,1.,soot*.985);
      gl_FragColor=vec4(mix(gl_FragColor.rgb*gl_FragColor.a,vec3(.021,.0195,.0185)*(.7+.6*n)+gl_FragColor.rgb*.03,soot*.985)/max(cover,.001),cover);
    }
  }`;
const ROUGH=`#include <roughnessmap_fragment>
  roughnessFactor=mix(mix(roughnessFactor,.70,burnScale*.8),.88,max(burnCoal,burnSoot));`;
const METALNESS=`#include <metalnessmap_fragment>
  metalnessFactor*=(1.-.55*burnScale)*(1.-max(burnCoal,burnSoot));`;
const NORMAL=`#include <normal_fragment_maps>
  if(burnHigh<-1e-6)normal=burnBump(-vViewPosition,normal,burnHigh);`;
const EMIT=`#include <emissivemap_fragment>
  totalEmissiveRadiance*=1.-max(burnCoal,burnSoot);
  vec3 burnLift=lifted(burnW);totalEmissiveRadiance+=burnGlow*burnLift;`;
const COAT=`#include <lights_physical_fragment>
  #ifdef USE_CLEARCOAT
    material.clearcoat*=1.-max(burnScale*.8,max(burnCoal,burnSoot));
  #endif`;
// The light of the flames. The room is lit by baked maps, so no light of three.js reaches it. A
// big fire is a big lamp: close to it the light does not go on growing, and what it leaves on a
// polished surface is a wide glow, not a point.
const LIGHT=`
  float burnR=material.roughness;
  #ifdef USE_CLEARCOAT
    float burnC=material.clearcoatRoughness;
  #endif
  for(int i=0;i<3;i++){
    if(fireAt[i].w<=0.)continue;
    vec3 toFire=fireAt[i].xyz-burnW;float d2=dot(toFire,toFire),fade=max(0.,1.-d2*d2/400.);
    directLight.color=burnLift*fireTint[i]*(fireAt[i].w*fade*fade/(d2+.035+.25*fireAt[i].w));
    // The flames stand out from what burns: they also light the wood they lie against.
    directLight.direction=normalize((viewMatrix*vec4(toFire,0.)).xyz+geometryNormal*min(.4,.12*sqrt(fireAt[i].w)));
    float burnWide=min(.5,.11*sqrt(sqrt(fireAt[i].w)*2.)/sqrt(d2+.02));
    material.roughness=min(1.,sqrt(burnR*burnR+burnWide));
    #ifdef USE_CLEARCOAT
      material.clearcoatRoughness=min(1.,sqrt(burnC*burnC+burnWide));
    #endif
    RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
  }
  material.roughness=burnR;
  #ifdef USE_CLEARCOAT
    material.clearcoatRoughness=burnC;
  #endif
  #include <lights_fragment_end>
  // Soot does not shine: what a polished worktop mirrors would make the stain grey.
  reflectedLight.directSpecular*=1.-.95*burnSoot;reflectedLight.indirectSpecular*=1.-.95*burnSoot;`;
const EDITS=[['#include <color_fragment>',COLOUR],['#include <roughnessmap_fragment>',ROUGH],['#include <metalnessmap_fragment>',METALNESS],
  ['#include <normal_fragment_maps>',NORMAL],['#include <emissivemap_fragment>',EMIT],['#include <lights_physical_fragment>',COAT],['#include <lights_fragment_end>',LIGHT]];

const lights={at:{value:[new THREE.Vector4(),new THREE.Vector4(),new THREE.Vector4()]},
  tint:{value:[new THREE.Color(1,.5,.2),new THREE.Color(1,.5,.2),new THREE.Color(1,.5,.2)]},time:{value:0}};
function volume(nx,ny,nz){
  const t=new THREE.Data3DTexture(new Uint8Array(nx*ny*nz*4),nx,ny,nz);
  t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.minFilter=t.magFilter=THREE.LinearFilter;
  t.unpackAlignment=4;t.needsUpdate=true;return t;
}
const EMPTY=volume(1,1,1),base=new WeakMap();        // base: what a material was before
const seeThrough=mat=>mat.transparent||mat.transmission>.3;
function patch(mat,g,kind){
  const prev=mat.onBeforeCompile,own=Object.prototype.hasOwnProperty.call(mat,'customProgramCacheKey'),prevKey=mat.customProgramCacheKey,source=String(prev);
  const {width,height,depth}=g?g.tex.image:EMPTY.image,film=kind===GLASS&&seeThrough(mat);
  base.set(mat,{prev,own,prevKey,kind});
  const uniforms={burnMap:{value:g?g.tex:EMPTY},burnFrom:g?g.from:{value:new THREE.Matrix4()},burnOn:g?g.on:{value:0},burnKind:{value:kind===GLASS?STONE:kind},
    burnSeat:{value:g?.seat??-1e3},burnMin:{value:g?new THREE.Vector3().copy(g.min):new THREE.Vector3()},
    burnDiv:{value:g?new THREE.Vector3(1/(g.nx*g.cell),1/(g.ny*g.cell),1/(g.nz*g.cell)):new THREE.Vector3(1,1,1)},
    burnLo:{value:g?new THREE.Vector3(g.lo[0]/width,g.lo[1]/height,g.lo[2]/depth):new THREE.Vector3()},
    burnSpan:{value:g?new THREE.Vector3(g.nx/width,g.ny/height,g.nz/depth):new THREE.Vector3(1,1,1)},
    fireTime:lights.time,fireAt:lights.at,fireTint:lights.tint,...lift};
  mat.onBeforeCompile=function(shader,r){
    prev?.call(this,shader,r);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('void main() {',VERTEX+'void main() {').replace('#include <project_vertex>',PLACE);
    let f=shader.fragmentShader.replace('void main() {',COMMON+'void main() {');
    for(const [mark,code] of film?[['#include <opaque_fragment>',FILM]]:EDITS){
      if(!f.includes(mark)&&import.meta.env?.DEV)console.warn('[kitchen/fire] '+(mat.name||mat.type)+' has no '+mark);
      f=f.replace(mark,()=>code);
    }
    shader.fragmentShader=f;
  };
  mat.customProgramCacheKey=function(){return (own?prevKey.call(this):source)+(film?'|soot':'|burn');};
  mat.needsUpdate=true;
  return mat;
}
// The same material for the pieces of something that broke: the stain they had is in each vertex
// (`burnt`, written by fracture.js), since they no longer lie where the cells are.
const shards=new WeakMap();
export function shardMaterial(mat,glass=false){
  if(!shards.has(mat)){
    const c=mat.clone(),was=base.get(mat);
    if(was){c.onBeforeCompile=was.prev;if(was.own)c.customProgramCacheKey=was.prevKey;}
    else for(const key of ['onBeforeCompile','customProgramCacheKey'])if(Object.prototype.hasOwnProperty.call(mat,key))c[key]=mat[key];
    c.defines={...c.defines,BURN_SHARD:''};
    shards.set(mat,patch(c,null,was?.kind===PAPER?STONE:was?.kind??(glass||seeThrough(mat)?GLASS:STONE)));
  }
  return shards.get(mat);
}

export function createBurn(k){
  const {scene,renderer}=k;
  const grids=[],byName=new Map();
  const v=new THREE.Vector3(),m=new THREE.Matrix4();

  /* ---- Textures ------------------------------------------------------------ */
  // Only the box that changed is sent to the graphics card: the whole room is nine megabytes.
  function send(tex,x,y,z,dx,dy,dz){
    const gl=renderer.getContext(),handle=renderer.properties.get(tex).__webglTexture;if(!handle)return false;
    const {width,height,data}=tex.image,{state}=renderer;
    state.activeTexture(gl.TEXTURE0);state.bindTexture(gl.TEXTURE_3D,handle);
    const set=(a)=>{for(const [key,value] of a)gl.pixelStorei(gl[key],value);};
    set([['UNPACK_FLIP_Y_WEBGL',false],['UNPACK_PREMULTIPLY_ALPHA_WEBGL',false],['UNPACK_ALIGNMENT',4],
      ['UNPACK_ROW_LENGTH',width],['UNPACK_IMAGE_HEIGHT',height],['UNPACK_SKIP_PIXELS',x],['UNPACK_SKIP_ROWS',y],['UNPACK_SKIP_IMAGES',z]]);
    gl.texSubImage3D(gl.TEXTURE_3D,0,x,y,z,dx,dy,dz,gl.RGBA,gl.UNSIGNED_BYTE,data);
    set([['UNPACK_ROW_LENGTH',0],['UNPACK_IMAGE_HEIGHT',0],['UNPACK_SKIP_PIXELS',0],['UNPACK_SKIP_ROWS',0],['UNPACK_SKIP_IMAGES',0]]);
    return true;
  }
  const things=volume(COLS*SIDE,ROWS*SIDE,SIDE);
  let slots=0;
  const out=[0,0,0];

  /* ---- Cells --------------------------------------------------------------- */
  // `e`: the body it belongs to. A carton or a paper bag is all paper, whatever is printed on it.
  const kindOf=(mat,e)=>{
    const name=mat.name||'';
    if(e?.matName==='paper')return PAPER;
    if(WOODEN.test(name))return WOOD;
    if(e?.name==='Kitchen_ShelfArt')return PAPER;  // the print in the frame
    if(name==='Bar Chair')return WOOD;             // the seat; its legs are metal (see `seat`)
    if(mat.transmission>.3||GLASSY.test(name)||(mat.transparent&&mat.opacity<.6))return GLASS;
    return mat.metalness>.45?METAL:STONE;
  };
  // Points spread evenly over every triangle, so a long thin one does not need thousands.
  function surface(mesh,to,step,put){
    const {index,attributes:{position:p}}=mesh.geometry,count=index?index.count:p.count;
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),e=[a,b,c];
    m.multiplyMatrices(to,mesh.matrixWorld);
    for(let i=0;i<count;i+=3){
      for(let j=0;j<3;j++)e[j].fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(m);
      const ab=a.distanceTo(b),bc=b.distanceTo(c),ca=c.distanceTo(a);
      let [o,s,t]=ab>=bc&&ab>=ca?[a,b,c]:bc>=ca?[b,c,a]:[c,a,b];
      n.subVectors(b,a).cross(v.subVectors(c,a));const twice=n.length();if(twice<1e-12)continue;n.multiplyScalar(1/twice);
      const base=o.distanceTo(s),rows=Math.ceil(twice/base/step);
      for(let r=0;r<rows;r++){
        const h=(r+.5)/rows,across=Math.max(1,Math.ceil(base*(1-h)/step));
        for(let q=0;q<across;q++){
          const f=(q+.5)/across*(1-h);
          put(o.x+(s.x-o.x)*f+(t.x-o.x)*h,o.y+(s.y-o.y)*f+(t.y-o.y)*h,o.z+(s.z-o.z)*f+(t.z-o.z)*h,n);
        }
      }
    }
  }
  function makeGrid({name,node,meshes,min,cell,nx,ny,nz,tex,lo,owner=null,seat=-1e3}){
    const index=new Int32Array(nx*ny*nz).fill(-1),at=[],votes=[],cells=[],sum=[];
    const to=node?new THREE.Matrix4().copy(node.matrixWorld).invert():new THREE.Matrix4();
    for(const [mesh,mat] of meshes){
      const own=kindOf(mat,owner),stool=mat.name==='Bar Chair';
      surface(mesh,to,cell*.42,(x,y,z,n)=>{
        const i=Math.floor((x-min.x)/cell),j=Math.floor((y-min.y)/cell),l=Math.floor((z-min.z)/cell);
        if(i<0||j<0||l<0||i>=nx||j>=ny||l>=nz)return;
        const c=(l*ny+j)*nx+i,kind=stool&&y<seat?METAL:own;let s=index[c];
        if(s<0){s=index[c]=cells.length;votes.push(0,0,0,0,0);cells.push(c);at.push(0,0,0,0,0,0);sum.push(0);}
        votes[s*5+kind-1]++;
        const o=s*6;at[o]+=x;at[o+1]+=y;at[o+2]+=z;at[o+3]+=n.x;at[o+4]+=n.y;at[o+5]+=n.z;sum[s]++;
      });
    }
    // A cell is made of what most of the surface in it is.
    const n=cells.length,kinds=cells.map((_,s)=>{let best=0;for(let q=1;q<5;q++)if(votes[s*5+q]>votes[s*5+best])best=q;return best+1;});
    const g={name,node,meshes:meshes.map(([mesh])=>mesh),index,min,cell,nx,ny,nz,tex,lo,n,kind:Uint8Array.from(kinds),cells:Int32Array.from(cells),
      pos:new Float32Array(n*3),normal:new Float32Array(n*3),T:new Float32Array(n).fill(AMBIENT),Q:new Float32Array(n),fuel:new Float32Array(n),
      char:new Float32Array(n),soot:new Float32Array(n),wet:new Float32Array(n),state:new Uint8Array(n),awake:new Uint8Array(n),temper:new Float32Array(n),
      hot:[],burning:0,wood:0,paper:0,lasts:/Carton|Bag|Box/.test(name)?7:2.4,area:cell*cell,dirty:new Set(),stale:false,peak:AMBIENT,mean:AMBIENT,
      on:{value:0},from:{value:to},owner,seat,
      reach:0,centre:new THREE.Vector3(),at:new THREE.Vector3(),id:grids.length,worst:-1};
    for(let s=0;s<n;s++){
      const o=s*6,f=1/sum[s],l=Math.hypot(at[o+3],at[o+4],at[o+5])||1;
      for(let q=0;q<3;q++){g.pos[s*3+q]=at[o+q]*f;g.normal[s*3+q]=at[o+3+q]/l;}
      // Boards are not all alike: some catch and burn sooner than others.
      g.temper[s]=.72+.56*Math.random();
      if(g.kind[s]===WOOD){g.fuel[s]=1;g.wood++;}else if(g.kind[s]===PAPER){g.fuel[s]=1;g.paper++;}
      const [x,y,z]=spot(g,g.cells[s]);
      tex.image.data[(((z)*tex.image.height+y)*tex.image.width+x)*4+3]=255;
    }
    grids.push(g);if(name)byName.set(name,g);
    return g;
  }
  // The texel of a cell.
  function spot(g,c){
    const i=c%g.nx,r=(c-i)/g.nx,j=r%g.ny;
    out[0]=g.lo[0]+i;out[1]=g.lo[1]+j;out[2]=g.lo[2]+(r-j)/g.ny;return out;
  }

  /* ---- Materials ----------------------------------------------------------- */
  function copyOf(mat){
    const c=mat.clone();
    for(const key of ['onBeforeCompile','customProgramCacheKey','onBeforeRender'])if(Object.prototype.hasOwnProperty.call(mat,key))c[key]=mat[key];
    c.userData={...mat.userData};
    return c;
  }

  // Everything that stands in the kitchen at the start. `owner(o)` is the physics body a mesh
  // belongs to, null for the room, undefined for what neither burns nor blackens.
  function prepare(owner){
    scene.updateMatrixWorld(true);
    const sets=new Map(),users=new Map();
    scene.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||!o.material?.isMeshStandardMaterial)return;
      if(LEAVE.test(o.name)||LEAVE.test(o.material.name||'')||o.userData.liquid_kind)return;
      if(o.userData.cafe)return;          // the room and the outside (models/cafe.glb, vista.glb): fire stays in the kitchen
      const e=owner(o);if(e===undefined)return;
      const key=e?.name??'';
      if(!sets.has(key))sets.set(key,{entry:e,meshes:[]});
      sets.get(key).meshes.push([o,o.material]);
      (users.get(o.material)??users.set(o.material,new Set()).get(o.material)).add(key);
    });
    for(const [key,{entry,meshes}] of sets){
      let g=null;
      if(!key){
        const min=new THREE.Vector3(-2.79,-.075,-2.085-BACK);
        const [nx,ny,nz]=[[2.61,min.x],[2.76,min.y],[2.1,min.z]].map(([to,from])=>Math.ceil((to-from)/ROOM_CELL));
        g=makeGrid({name:'',node:null,meshes,min,cell:ROOM_CELL,nx,ny,nz,tex:volume(nx,ny,nz),lo:[0,0,0]});
      }else if(slots<COLS*ROWS){
        const node=entry.node,inv=new THREE.Matrix4().copy(node.matrixWorld).invert(),box=new THREE.Box3();
        for(const [o] of meshes){o.geometry.boundingBox??o.geometry.computeBoundingBox();box.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv,o.matrixWorld)));}
        const size=box.getSize(new THREE.Vector3()),cell=Math.max(.004,Math.max(size.x,size.y,size.z)/(SIDE-2.02));
        const [nx,ny,nz]=[size.x,size.y,size.z].map(s=>Math.min(SIDE,Math.ceil(s/cell)+2));
        const min=box.getCenter(new THREE.Vector3()).sub(v.set(nx,ny,nz).multiplyScalar(cell/2));
        const n=slots++;
        g=makeGrid({name:key,node,owner:entry,meshes,min,cell,nx,ny,nz,tex:things,lo:[n%COLS*SIDE,Math.floor(n/COLS)*SIDE,0],
          seat:/BarStool/.test(key)?box.max.y-.085:-1e3});
        box.getCenter(g.centre);g.reach=size.length()/2;
      }
      const done=new Map();
      for(const [o,mat] of meshes){
        if(!done.has(mat)){
          done.set(mat,patch(users.get(mat).size>1?copyOf(mat):mat,g,kindOf(mat,entry)));
        }
        o.material=done.get(mat);
      }
    }
    // The shared originals are still used by what is built later (the stations of the café).
    for(const [mat,keys] of users)if(keys.size>1)patch(mat,null,kindOf(mat));
    return grids[0];
  }

  /* ---- Heat ---------------------------------------------------------------- */
  function wake(g,s){if(!g.awake[s]){g.awake[s]=1;g.hot.push(s);if(!g.on.value)g.on.value=1;}}
  function heat(g,s,q,most=5.6e4){if(g.Q[s]<most)g.Q[s]=Math.min(most,g.Q[s]+q);wake(g,s);}
  // Soot: how much more of it lies on a cell.
  function soil(g,s,q){if(g.soot[s]<1){g.soot[s]=Math.min(1,g.soot[s]+q);wake(g,s);}}
  // Under a film of liquid nothing gets hotter than the liquid boils (ethanol: 78 degrees).
  function shield(g,s){g.Q[s]=0;if(g.T[s]>78)g.T[s]=Math.max(78,g.T[s]-60);}
  // Every cell of a grid inside a box given in its own frame.
  function within(g,x0,y0,z0,x1,y1,z1,run){
    const c=g.cell,a=Math.max(0,Math.floor((x0-g.min.x)/c)),b=Math.min(g.nx-1,Math.floor((x1-g.min.x)/c)),
      d=Math.max(0,Math.floor((y0-g.min.y)/c)),e=Math.min(g.ny-1,Math.floor((y1-g.min.y)/c)),
      f=Math.max(0,Math.floor((z0-g.min.z)/c)),h=Math.min(g.nz-1,Math.floor((z1-g.min.z)/c));
    for(let l=f;l<=h;l++)for(let j=d;j<=e;j++)for(let i=a;i<=b;i++){const s=g.index[(l*g.ny+j)*g.nx+i];if(s>=0)run(s);}
  }
  const local=(g,p,to)=>g.node?to.copy(p).applyMatrix4(g.from.value):to.copy(p);
  const world=(g,s,to)=>{to.fromArray(g.pos,s*3);return g.node?to.applyMatrix4(g.node.matrixWorld):to;};
  // Which grids come within r of a point: the room always, a thing by its own size.
  function near(p,r,run){
    for(const g of grids){
      if(!g.node){run(g);continue;}
      if(g.owner?.broken||!g.node.visible)continue;
      if(g.at.distanceTo(p)<g.reach+r)run(g);
    }
  }
  // Where each thing is now; also the ones that have never been hot, or a flame would warm the place
  // they were taken from.
  function locate(){for(const g of grids)if(g.node&&!g.owner?.broken){g.at.copy(g.centre).applyMatrix4(g.node.matrixWorld);g.from.value.copy(g.node.matrixWorld).invert();}}
  function paint(g,s){
    const [x,y,z]=spot(g,g.cells[s]),{width,height,data}=g.tex.image,o=((z*height+y)*width+x)*4;
    // Red: how charred (up to .8), then how much of it is ash; for metal, the hottest it has been; for paper, how much is gone.
    const a=Math.round(255*(g.kind[s]===METAL||g.kind[s]===PAPER?Math.min(1,g.char[s]):Math.min(1,g.char[s])*.8+.2*Math.min(1,Math.max(0,g.char[s]-1)))),
      b=Math.round(255*Math.min(1,Math.max(0,g.T[s]-AMBIENT)/1200)),c=Math.round(255*Math.min(1,g.soot[s]));
    if(data[o]===a&&Math.abs(data[o+1]-b)<2&&Math.abs(data[o+2]-c)<2)return;
    data[o]=a;data[o+1]=b;data[o+2]=c;
    if(g.node)g.stale=true;
    else g.dirty.add(Math.floor(x/BRICK)+Math.floor(y/BRICK)*64+Math.floor(z/BRICK)*4096);
  }
  const NEAR=[];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++){const d=Math.hypot(a,b,c);if(d>0&&d<2.3)NEAR.push([a,b,c,d]);}
  const up=new THREE.Vector3();
  // One step of all that is warm, in pieces: it yields every few hundred cells, so a big fire
  // does not take a whole frame (see `heatWork` in fire.js). `lean(g)` is the way the flames point there, in the grid's own
  // frame; what flames give to things further away is worked out in fire.js.
  function* step(dt,lean,events){
    let done=0;
    for(const g of grids){
      if(!g.hot.length)continue;
      if(g.owner?.broken){g.hot.length=0;g.awake.fill(0);g.burning=0;continue;}
      const {T,Q,fuel,char,soot,wet,state,kind,cells,index,nx,ny,nz}=g,list=g.hot;
      lean(g,up);
      let burning=0,peak=AMBIENT,worst=-1;
      // Fire creeps from cell to cell: fast the way the flame points, slowly against it.
      for(let n=0,count=list.length;n<count;n++){
        const s=list[n];if(state[s]!==1)continue;
        if(++done%160===0)yield;
        const c=cells[s],i=c%nx,r=(c-i)/nx,j=r%ny,l=(r-j)/ny,power=Math.min(1,fuel[s]*2.2);
        for(const [a,b,e,d] of NEAR){
          const x=i+a,y=j+b,z=l+e;if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)continue;
          const q=index[(z*ny+y)*nx+x];if(q<0||state[q]===1)continue;
          const along=Math.max(0,(a*up.x+b*up.y+e*up.z)/d),thin=kind[q]===PAPER;
          Q[q]=Math.min(Q[q]+(CREEP+2.4e4*along*along)*(thin?4:1)*power/Math.pow(d,1.3),Math.max(Q[q],thin?1.4e5:5.6e4));wake(g,q);
        }
      }
      for(let n=list.length-1;n>=0;n--){
        if(++done%700===0){yield;if(n>=list.length)continue;}
        const s=list[n],type=kind[s],q=Q[s];let t=T[s];Q[s]=0;
        const hot=t+273,loss=SIGMA*.9*(hot*hot*hot*hot-7.5e9)+11*(t-AMBIENT);
        if(type===WOOD||type===PAPER){
          const paper=type===PAPER,capacity=CAPACITY[type]*g.temper[s],damp=wet[s]>0;
          const feed=state[s]===1?POOL_FEED+q*.35:q;
          t+=(feed-loss)*dt/capacity;
          if(damp){
            // Pay for the heat already in the surface AND the incoming flux. A small dose
            // boils away; what survives keeps the surface cool against the next flame.
            const used=Math.min(wet[s],Math.max(0,t-94)*capacity/EVAPORATE);
            t-=used*EVAPORATE/capacity;
            wet[s]=Math.max(0,wet[s]-used-.012*dt);
            if((state[s]===1||state[s]===2)&&t<(paper?230:IGNITES))state[s]=fuel[s]>.06?0:3;
          }
          if(state[s]===0&&fuel[s]>.06&&(paper?t>230&&q>1500:t>IGNITES&&q>9e3)&&wet[s]<=.02){state[s]=1;events?.lit(g,s);}
          if(paper){
            // A sheet is gone in two or three seconds, a carton in some seven.
            if(state[s]===1||state[s]===2){
              fuel[s]-=dt/(g.lasts*g.temper[s])*Math.min(1.6,.7+q/6e4);t=Math.min(damp?t:Math.max(t,430),state[s]===1?720:560);
              state[s]=fuel[s]<=0?3:fuel[s]<.2?2:1;if(state[s]===3)fuel[s]=0;
              char[s]=Math.max(char[s],1-fuel[s]);
            }else if(t>170&&char[s]<.3)char[s]=Math.min(.3,char[s]+(t-170)*dt*.02);
          }else if(state[s]===1){
            // About a minute and a half of flame for furniture, half of that for a spoon.
            fuel[s]-=dt/((g.node?46:84)*g.temper[s])*(.7+q/6e4);
            char[s]=Math.max(char[s],Math.min(1,(1-fuel[s])*2.4));
            t=Math.min(damp?t:Math.max(t,430),760);
            if(fuel[s]<.24){state[s]=2;}
          }else if(state[s]===2){
            fuel[s]-=dt/(70*g.temper[s]);t+=((fuel[s]>0?610+170*Math.random():40)-t)*Math.min(1,dt*.35);char[s]=1+Math.max(0,.24-Math.max(0,fuel[s]))*3.6;
            if(fuel[s]<=0){state[s]=3;fuel[s]=0;}
          }else if(t>225&&char[s]<1)char[s]=Math.min(.42,char[s]+(t-225)*dt*.0011);
        }else{
          const wetLoss=wet[s]>0?2.2e5*Math.min(1,(t-60)/60):0;
          if(wet[s]>0)wet[s]=Math.max(0,wet[s]-Math.max(0,wetLoss+q)*dt/2.4e6-2e-4*dt);
          t+=(q-loss*(type===METAL?1:.9)-Math.max(0,wetLoss)-(g.cools||0)*Math.max(0,t-70))*dt/CAPACITY[type];
          if(type===METAL&&t>40){
            // Metal carries the heat away along itself (stainless steel: 4.5 mm²/s).
            const c=cells[s];let give=0;
            for(const o of [1,-1,nx,-nx,nx*ny,-nx*ny]){
              const j=index[c+o];if(j===undefined||j<0||kind[j]!==METAL)continue;
              const f=Math.min(.12,4.5e-6*dt/g.area)*(t-T[j]);if(f>.02){T[j]+=f;give+=f;wake(g,j);}
            }
            t-=give;
            char[s]=Math.max(char[s],(t-AMBIENT)/1200);
          }
        }
        if(state[s]===1)burning++;
        T[s]=t=Math.min(1250,Math.max(AMBIENT,t));
        if(t>peak&&type===GLASS){peak=t;worst=s;}
        paint(g,s);
        if(t<AMBIENT+4&&state[s]!==1&&state[s]!==2&&q<=0&&wet[s]<=0){list[n]=list[list.length-1];list.pop();g.awake[s]=0;T[s]=AMBIENT;paint(g,s);}
      }
      // Paper that has burnt out: nothing is left to hold in the hand.
      if(g.paper&&!burning&&g.burning&&g.owner?.matName==='paper'){let gone=0;for(let s=0;s<g.n;s++)if(kind[s]===PAPER&&fuel[s]<.2)gone++;if(gone>g.paper*.6)events?.gone(g);}
      g.burning=burning;g.peak=peak;g.worst=worst;
    }
  }
  // Water on a surface: litres per square metre are kilograms per square metre.
  const impact=new THREE.Vector3();
  function wetAt(p,r,kg){
    let cooled=0;
    near(p,r,g=>{
      if(!g.wood&&!g.paper&&!g.hot.length)return;
      const q=local(g,p,impact);
      within(g,q.x-r,q.y-r,q.z-r,q.x+r,q.y+r,q.z+r,s=>{
        if(!g.awake[s]&&g.kind[s]!==WOOD&&g.kind[s]!==PAPER)return;
        const i=s*3,d2=(g.pos[i]-q.x)**2+(g.pos[i+1]-q.y)**2+(g.pos[i+2]-q.z)**2;
        if(d2>=r*r)return;
        if(g.awake[s]&&g.T[s]>120)cooled++;
        g.wet[s]=Math.min(1.2,g.wet[s]+kg*(1-d2/(r*r)));wake(g,s);
      });
    });
    return cooled;
  }
  // The soot on a body, to give it to the pieces it breaks into: how black it is at a point of the
  // world, or null if it is clean. `node` may be a part of the body.
  function stain(node){
    let g=null;for(let n=node;n&&!g;n=n.parent)g=grids.find(q=>q.node===n);
    if(!g||!g.soot.some(q=>q>.08))return null;
    const from=new THREE.Matrix4().copy(g.node.matrixWorld).invert(),at=new THREE.Vector3(),{index,nx,ny,nz,cell,min,soot}=g;
    return p=>{
      at.copy(p).applyMatrix4(from).sub(min).multiplyScalar(1/cell).addScalar(-.5);
      const i=Math.floor(at.x),j=Math.floor(at.y),l=Math.floor(at.z);let sum=0,w=0;
      for(let c=0;c<8;c++){
        const x=i+(c&1),y=j+(c>>1&1),z=l+(c>>2);if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)continue;
        const s=index[(z*ny+y)*nx+x];if(s<0)continue;
        const f=(1-Math.abs(at.x-x))*(1-Math.abs(at.y-y))*(1-Math.abs(at.z-z));sum+=soot[s]*f;w+=f;
      }
      if(w<.02)return 0;
      const a=sum/w;return THREE.MathUtils.smoothstep(a+(Math.random()-.5)*Math.min(.24,a*.7),.1,.62);
    };
  }
  // As on the first day: all of it, or only what is of one kind.
  function renew(g,only=0){
    for(let s=0;s<g.n;s++){if(only&&g.kind[s]!==only)continue;g.T[s]=AMBIENT;g.Q[s]=g.char[s]=g.soot[s]=g.wet[s]=0;g.fuel[s]=g.kind[s]===WOOD||g.kind[s]===PAPER?1:0;g.state[s]=g.awake[s]=0;paint(g,s);}
    if(only)g.hot.splice(0,g.hot.length,...g.hot.filter(s=>g.awake[s]));else{g.hot.length=0;g.burning=0;}
    g.peak=AMBIENT;g.worst=-1;g.limit=null;
  }
  let sent=0;
  function update(dt){
    lights.time.value+=dt;
    for(const g of grids){
      if(!g.node){
        let n=0;const {width,height,depth}=g.tex.image;
        for(const id of g.dirty){
          const x=(id&63)*BRICK,y=(id>>6&63)*BRICK,z=(id>>12)*BRICK;
          if(!send(g.tex,x,y,z,Math.min(BRICK,width-x),Math.min(BRICK,height-y),Math.min(BRICK,depth-z)))break;
          g.dirty.delete(id);if(++n>=20)break;
        }
        sent+=n;
      }else if(g.on.value&&!g.owner?.broken){
        g.from.value.copy(g.node.matrixWorld).invert();
        if(g.stale&&send(g.tex,g.lo[0],g.lo[1],g.lo[2],g.nx,g.ny,g.nz))g.stale=false;
      }
    }
  }
  return {grids,lights,prepare,patch,step,update,renew,stain,heat,soil,shield,wake,within,near,local,locate,world,wetAt,grid:name=>byName.get(name),
    stats:()=>({grids:grids.length,cells:grids.reduce((t,g)=>t+g.n,0),wood:grids.reduce((t,g)=>t+g.wood,0),burning:grids.reduce((t,g)=>t+g.burning,0),
      warm:grids.reduce((t,g)=>t+g.hot.length,0),sent})};
}
