// What runs over the rim of a full vessel (turn 41). The water stands a little above the rim,
// held by its surface tension, until it breaks over at the lowest places; then it clings to the
// wall, gathers in runs that wander and join, reaches the foot and spreads from there, or drips
// if the foot is in the air.
//
// Each vessel gets a skin that follows its outline: the bulge over the mouth, the turn of the rim
// and the wall down to the foot. A small grid laid on that skin keeps the millilitres of every
// cell and lets them run down; the shader takes the thickness from it. The skin is drawn with the
// glass (glass.js), last of all, over a copy of the picture: water bends what is behind it.
import * as THREE from 'three';
import {LIQUID_GLSL} from './puddle.js';
import {GLASS_LAYER} from './glass.js';
import {mixture,copyMix,stirIn,kindOf} from './blend.js';

const AROUND=48, WALL=30, CAP=[0,.5,.8,.94,1], LIP=2, FOOT=2, ROWS=CAP.length+LIP+WALL+FOOT, TOP=CAP.length+LIP;
const TAU=Math.PI*2, G=9.81;
const FINE=.0025, DEEP=132;                 // the outline is measured in rings of 2.5 mm, 33 cm down
const STAYS=.045e-3;                        // m: thinner than this it no longer runs, it only dries
const hash=(i,k=1)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};

const VERTEX=`
  attribute vec2 cell; attribute vec2 pace; attribute vec3 down; attribute float share;
  uniform sampler2D film; uniform vec2 filmSize; uniform float lift;
  varying vec2 vCell; varying vec2 vPace; varying vec3 vAt; varying vec3 vDown; varying vec3 vOut; varying float vShare; varying vec3 vDownE; varying vec3 vOutE; varying float vFocal;
`;
const PLACED=`
  vCell=cell;vPace=pace;vAt=position;vDown=down;vOut=normal;vShare=share;vDownE=normalMatrix*down;vOutE=normalMatrix*normal;vFocal=projectionMatrix[1][1];
  vec3 skin=position;
  // The bulge: flat in the middle, turned down to the rim that holds it.
  if(share>=0.)skin.y+=lift>0.?lift*(1.-.7*share*share*share*share):lift;
  skin+=normal*(.0004+.00115*texture2D(film,cell/filmSize).r);
`;
const SURFACE=LIQUID_GLSL+`
  uniform sampler2D film; uniform vec2 filmSize; uniform vec3 made; uniform float runs,stir,behind,deep; uniform sampler2D kitchenImage; uniform vec2 glassViewport;
  varying vec2 vCell; varying vec2 vPace; varying vec3 vAt; varying vec3 vDown; varying vec3 vOut; varying float vShare; varying vec3 vDownE; varying vec3 vOutE; varying float vFocal;
  float runGrain(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float runNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(runGrain(i),runGrain(i+vec3(1,0,0)),f.x),mix(runGrain(i+vec3(0,1,0)),runGrain(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(runGrain(i+vec3(0,0,1)),runGrain(i+vec3(1,0,1)),f.x),mix(runGrain(i+vec3(0,1,1)),runGrain(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  // Cubic, from four filtered taps, so the cells cannot be seen.
  float filmCell(vec2 c){
    vec2 i=floor(c-.5)+.5,f=c-i,g=1.-f;
    vec2 a=g*g*g/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,e=1.-a-b-d;
    vec2 s0=a+b,s1=e+d,t0=(i-1.+b/s0)/filmSize,t1=(i+1.+d/s1)/filmSize;
    return (texture2D(film,t0).r*s0.x+texture2D(film,vec2(t1.x,t0.y)).r*s1.x)*s0.y
      +(texture2D(film,vec2(t0.x,t1.y)).r*s0.x+texture2D(film,t1).r*s1.x)*s1.y;
  }
  // Millimetres of liquid at a place on the skin. A thin film breaks up into beads.
  float thick(vec3 p,vec2 c){
    vec3 q=p*150.;
    vec2 sway=vec2(runNoise(q),runNoise(q.zxy+7.3))-.5+.45*(vec2(runNoise(q*2.7+3.),runNoise(q.yzx*2.7))-.5);
    float h=filmCell(c+sway*vec2(1.15,.7));
    float bead=runNoise(p*430.)*.6+runNoise(p*210.+4.)*.4;
    return h*mix(smoothstep(.46,.66,bead)*1.5,1.,smoothstep(.05,.14,h));
  }
  const float EDGE=.028;
  // The height of its surface in millimetres: round at the edge, with the ripples that run down it.
  float swell(vec3 p,vec2 c,float along){
    float h=thick(p,c);
    float dome=.95*sqrt(clamp((h-EDGE)/.42,0.,1.4));
    float quick=smoothstep(.09,.3,h);
    vec3 w=vec3(p.x,p.z,along-runs*.21);
    // Long folds that hang down from the rim, and shorter waves that overtake each other on them.
    float wave=(runNoise(vec3(p.x*210.,p.z*210.,along*26.-runs*3.1))-.5)*1.5+(runNoise(w*vec3(260.,260.,125.))-.5)*.75
      +(runNoise(vec3(p.x,p.z,along-runs*.3)*vec3(560.,560.,300.)+5.)-.5)*.22;
    if(vShare>=0.)wave=.4*stir*sin(vShare*26.-runs*31.)*(1.-.6*vShare)+(runNoise(vec3(p.xz*120.,runs*3.))-.5)*.6*stir;
    return dome+quick*wave;
  }
  // Slope along the rim and down the wall.
  vec2 leans(vec3 p,vec2 c,float along){
    const float e=.0007;
    vec3 aside=cross(vDown,vOut);
    float h=swell(p,c,along);
    return vec2(swell(p+aside*e,c+vec2(vPace.x*e,0.),along)-h,swell(p+vDown*e,c+vec2(0.,vPace.y*e),along+e)-h)/(e*1000.);
  }
  float covers(float h){return clamp((h-EDGE)/max(fwidth(h),.004)+.5,0.,1.);}
`;

export function createFilms({group,levels,environment,glass,land,drop,liquidFx}){
  const clock={value:0},skins=new Map(),worldPoint=new THREE.Vector3(),out=new THREE.Vector3(),turn=new THREE.Quaternion(),tmp=new THREE.Vector3();
  let isPiece=()=>false,vessels=null;
  const uniformsOf=(texture)=>({film:{value:texture},filmSize:{value:new THREE.Vector2(AROUND,ROWS)},made:{value:new THREE.Vector3()},
    runs:clock,stir:{value:0},lift:{value:0},behind:{value:.002},deep:{value:12},kitchenImage:{value:glass.source.texture},glassViewport:{value:glass.viewport}});
  function material(uniforms){
    const skin=new THREE.MeshPhysicalMaterial({name:'Overflow',color:0xffffff,roughness:.05,ior:1.333,envMap:environment,envMapIntensity:1.3,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-24});
    skin.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=VERTEX+shader.vertexShader.replace('#include <begin_vertex>',`${PLACED} vec3 transformed=skin;`);
      shader.fragmentShader=SURFACE+shader.fragmentShader
        .replace('void main() {',`void main() {
          float along=vCell.y/max(vPace.y,1.),h=thick(vAt,vCell),cover=covers(h);
          // In the middle of the mouth all the cells meet: it is whole, and flat.
          if(vShare>=0.&&vShare<.5)cover=1.;
          if(cover<=0.)discard;
          vec2 lean=leans(vAt,vCell,along);
          if(vShare>=0.)lean*=smoothstep(.04,.3,vShare);
          // Over the mouth it is as deep as the vessel.
          float path=vShare>=0.?deep:h;vec4 f=vec4(path,made*path);`)
        .replace('#include <color_fragment>',`vec4 white=milkiness(f);
          diffuseColor.rgb=white.rgb*vec3(1.05,.94,.82)*white.a+(vec3(.034,.0155,.006)*(1.-exp(-1.6*f.g))+vec3(.19,.07,.008)*(1.-exp(-.6*f.a)))*(1.-white.a);`)
        .replace('#include <normal_fragment_maps>',`
          vec3 flat0=normalize(vOutE);
          vec3 below=normalize(vDownE+vec3(0.,0.,1e-5));
          normal=normalize(flat0-lean.x*cross(below,flat0)-lean.y*below);`)
        .replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vViewPosition);
          float facing=clamp(dot(normal,eye),0.,1.),steep=length(lean);
          // Light through it: a run of water is a lens. What stands far behind moves a lot, the wall
          // it clings to hardly.
          vec2 bend=(flat0.xy-normal.xy)*.34*behind*vFocal*.5/max(.1,vViewPosition.z);
          bend.x*=glassViewport.y/glassViewport.x;
          vec2 seen=clamp(gl_FragCoord.xy/glassViewport+bend,.002,.998);
          vec3 back=texture2D(kitchenImage,seen).rgb;
          vec3 through=vec3(.95,.965,.97)*exp(-(coffeeLoss*f.g+syrupLoss*f.a)*1.15)*(1.-white.a);
          float fresnel=.0204+.9796*pow(1.-facing,5.);
          // Dark along its steep sides, bright where it gathers the light, away from the window.
          float rim=smoothstep(.22,1.3,steep);
          vec3 sky=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          vec3 lit=inverseTransformDirection(normal,viewMatrix)-inverseTransformDirection(flat0,viewMatrix);
          float lens=smoothstep(.1,.75,dot(lit,normalize(vec3(.72,-.55,.2))));
          // On a wall it mirrors the window and the lamps; lying flat, the pale ceiling, and that only a little.
          if(vShare>=0.)totalSpecular*=.4;
          float lamp=vShare>=0.?0.:smoothstep(.88,.97,dot(sky,vec3(.42,.86,.29)))+smoothstep(.93,.985,dot(sky,vec3(.77,.52,.37)));
          float card=vShare>=0.?0.:smoothstep(.80,.975,-sky.x)+.55*(1.-smoothstep(.02,.12+min(.17,fwidth(sky.x)),abs(sky.x+.62)))*smoothstep(-.3,.2,sky.y);
          outgoingLight=back*through*(1.-fresnel)*(1.-.42*rim)+totalDiffuse+totalSpecular*1.25
            +back*through*lens*.75+vec3(1.,.98,.94)*(card*(.10+.62*fresnel+.34*smoothstep(.08,.5,steep))+lamp*.5*smoothstep(.05,.3,steep));
          diffuseColor.a=cover;
          #include <opaque_fragment>`);
    };
    skin.customProgramCacheKey=()=>'kitchen-overflow';
    return skin;
  }

  /* ---- The outline of a vessel --------------------------------------------------- */
  // The outermost surface of `body` around the axis of its mouth, in rings from the rim down.
  function* outline(body,mouth,radius){
    let work=0;
    const far=radius*2.4+.07,wall=new Float32Array(AROUND*DEEP),rim=new Float32Array(AROUND).fill(-1),into=new THREE.Matrix4(),m=new THREE.Matrix4();
    body.updateWorldMatrix(true,true);into.copy(body.matrixWorld).invert();
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),p=new THREE.Vector3();
    const put=(x,y,z)=>{
      const r=Math.hypot(x,z);if(r>far||y>.02)return;
      const i=Math.floor((Math.atan2(z,x)/TAU+1)%1*AROUND)%AROUND;
      if(y>-.02&&r>radius*.86&&r<radius*1.35+.008)rim[i]=Math.max(rim[i],y);
      const j=Math.floor(-y/FINE);
      if(j>=0&&j<DEEP&&r>wall[j*AROUND+i])wall[j*AROUND+i]=r;
    };
    let clear=false;
    function* visit(o){
      if(!o.visible||o!==body&&(isPiece(o)||/shadow|rear glass|_(coffee|water|milk|liquid|slurry|grounds)$|cap hinge|_lid$|_cap$/i.test(o.name)))return;
      const pos=o.isMesh&&!o.isInstancedMesh&&!o.userData.liquid_kind&&o.geometry?.attributes.position;
      if(pos){
        m.multiplyMatrices(into,o.matrixWorld);const ix=o.geometry.index,count=ix?ix.count:pos.count;
        const at=(v,n)=>v.fromBufferAttribute(pos,ix?ix.getX(n):n).applyMatrix4(m).sub(mouth);
        if(/glass/i.test(o.material?.name||'')&&!/rim|dark/i.test(o.material.name))clear=true;
        for(let n=0;n+2<count;n+=3){
          at(a,n);at(b,n+1);at(c,n+2);
          if(++work%300===0)yield;
          if(Math.min(a.y,b.y,c.y)>.02||Math.max(a.y,b.y,c.y)<-FINE*DEEP)continue;
          const steps=Math.min(90,Math.max(1,Math.ceil(Math.sqrt(Math.max(a.distanceToSquared(b),b.distanceToSquared(c),c.distanceToSquared(a)))/.0024)));
          work+=steps*steps>>4;
          for(let u=0;u<=steps;u++)for(let v=0;v<=steps-u;v++){
            const s=u/steps,t=v/steps,w=1-s-t;
            put(a.x*w+b.x*s+c.x*t,a.y*w+b.y*s+c.y*t,a.z*w+b.z*s+c.z*t);
          }
        }
      }
      for(const child of o.children)yield* visit(child);
    }
    yield* visit(body);
    const middle=list=>{const s=[...list].filter(v=>v>0).sort((x,y)=>x-y);return s.length?s[s.length>>1]:0;};
    // Ring by ring: a handle or a tap sticks out of a few places only, and the water goes past it.
    const rows=[];let last=0,above=0;
    for(let j=0;j<DEEP;j++){
      const ring=wall.subarray(j*AROUND,(j+1)*AROUND),mid=middle(ring),full=ring.filter(v=>v>0).length;
      if(!mid||full<AROUND*.4){if(!rows.length&&j<6){above++;continue;}break;}
      if(rows.length>3&&mid<last-.011)break;                 // an underside: from there it drips
      const most=mid*1.16+.003,row=new Float32Array(AROUND);
      for(let i=0;i<AROUND;i++)row[i]=ring[i]>0&&ring[i]<=most&&ring[i]>mid*.72?ring[i]:mid;
      rows.push(row);last=mid;
    }
    while(above-->0&&rows.length)rows.unshift(rows[0]);
    while(rows.length<4)rows.push(rows.at(-1)??new Float32Array(AROUND).fill(radius+.003));
    // The rim is round where nothing was found, and even around: only a spout makes a dip in it.
    const crest=middle([...rim].filter(v=>v>-1).map(v=>v+1))-1;
    for(let i=0;i<AROUND;i++)rim[i]=rim[i]<=-1||rim[i]<crest-.016?crest:Math.min(rim[i],crest+.004);
    const even=new Float32Array(AROUND);
    for(let i=0;i<AROUND;i++)even[i]=(rim[(i+AROUND-1)%AROUND]+2*rim[i]+rim[(i+1)%AROUND])/4;
    // Water does not follow every groove: smooth it around and down.
    for(let pass=0;pass<2;pass++)for(let j=0;j<rows.length;j++){
      const up=rows[Math.max(0,j-1)],own=rows[j],low=rows[Math.min(rows.length-1,j+1)],next=new Float32Array(AROUND);
      for(let i=0;i<AROUND;i++)next[i]=Math.max(own[i]-.0004,(up[i]+low[i]+2*own[i]+own[(i+1)%AROUND]+own[(i+AROUND-1)%AROUND])/6);
      rows[j]=next;
    }
    return {rows,clear,rim:even,low:Math.min(...even),foot:-rows.length*FINE};
  }

  /* ---- The skin ------------------------------------------------------------------ */
  function geometry(shape,radius){
    const geo=new THREE.BufferGeometry(),count=(AROUND+1)*ROWS,at=new Float32Array(count*3),normal=new Float32Array(count*3),down=new Float32Array(count*3);
    const cell=new Float32Array(count*2),pace=new Float32Array(count*2),share=new Float32Array(count),index=[];
    const {rows,rim,low,foot}=shape,path=Array.from({length:ROWS},()=>[0,0]);
    let wide=0,length=0;
    for(let i=0;i<=AROUND;i++){
      const n=i%AROUND,angle=(n+.5)/AROUND*TAU,cos=Math.cos(angle),sin=Math.sin(angle);
      const at1=(d)=>{const j=Math.min(rows.length-1,Math.max(0,d/FINE-.5)),k=Math.floor(j),f=j-k;return rows[k][n]*(1-f)+rows[Math.min(rows.length-1,k+1)][n]*f;};
      CAP.forEach((s,j)=>{path[j]=[radius*s,low];});
      const top=rim[n],edge=Math.max(at1(-top+.002),radius+.0012);
      path[CAP.length]=[(radius+edge)/2,top+.0002];
      path[CAP.length+1]=[edge,top-.0008];
      const drop=foot-(top-.002);
      for(let j=0;j<WALL;j++){const y=top-.002+drop*(j+.6)/WALL;path[TOP+j]=[Math.max(at1(-y),.004),y];}
      const base=path[TOP+WALL-1];
      path[ROWS-2]=[base[0]+.0009,foot+.0011];path[ROWS-1]=[base[0]+.0032,foot+.0003];
      let s=0;
      for(let j=0;j<ROWS;j++){
        const v=j*(AROUND+1)+i,[r,y]=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(ROWS-1,j+1)];
        const dr=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dr,dy)||1;
        if(j)s+=Math.hypot(r-a[0],y-a[1]);
        at.set([r*cos,y,r*sin],v*3);
        down.set([dr/l*cos,dy/l,dr/l*sin],v*3);
        normal.set(j<CAP.length?[0,1,0]:[-dy/l*cos,dr/l,-dy/l*sin],v*3);
        cell.set([i+.5,j+.5],v*2);
        pace.set([AROUND/(TAU*Math.max(r,.004)),1/Math.max(.0004,l/((j&&j<ROWS-1)?2:1))],v*2);
        share[v]=j<CAP.length?Math.max(.004,CAP[j]):-1;        // never quite 0: rounding made the middle part of the wall
      }
      wide+=path[TOP+4][0]/(AROUND+1);length+=(s-radius)/(AROUND+1);
    }
    for(let j=0;j<ROWS-1;j++)for(let i=0;i<AROUND;i++){const a=j*(AROUND+1)+i,b=a+AROUND+1;index.push(a,a+1,b,a+1,b+1,b);}
    const set=(name,array,size)=>geo.setAttribute(name,new THREE.BufferAttribute(array,size));
    set('position',at,3);set('normal',normal,3);set('down',down,3);set('cell',cell,2);set('pace',pace,2);set('share',share,1);
    geo.setIndex(index);
    return {geo,wide,step:-(foot-low)/WALL};
  }
  function sheet(name,geo,uniforms){
    const o=new THREE.Mesh(geo,material(uniforms));
    o.name=name;o.frustumCulled=false;o.visible=false;o.matrixAutoUpdate=false;o.renderOrder=20;
    o.userData.layer=GLASS_LAYER;o.layers.set(GLASS_LAYER);o.raycast=()=>{};group.add(o);return o;
  }
  function texture(){
    const t=new THREE.DataTexture(new Uint16Array(AROUND*ROWS),AROUND,ROWS,THREE.RedFormat,THREE.HalfFloatType);
    t.magFilter=t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.needsUpdate=true;return t;
  }
  // One that is never seen, so that the shader is ready before the first spill.
  sheet('Overflow',new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3)),uniformsOf(texture()));

  const mouthAt=new THREE.Vector3(),keyOf=(r,mouth)=>r.body.id+'/'+Math.round(mouth.y*1000);
  function* build(r){
    r.body.updateWorldMatrix(true,false);
    const mouth=r.body.worldToLocal(r.mouth(mouthAt)).clone(),key=keyOf(r,mouth);
    if(skins.has(key))return;
    const shape=yield* outline(r.body,mouth,r.radius);
    if(skins.has(key))return;                                          // it was needed meanwhile
    const {geo,wide,step}=geometry(shape,r.radius),map=texture(),uniforms=uniformsOf(map);
    const pins=new Float32Array(AROUND),lean=hash(r.body.id)*TAU;
    uniforms.behind.value=shape.clear?.11:.003;
    // Nothing stands quite level, and no rim is quite even: it always goes over somewhere first.
    for(let i=0;i<AROUND;i++)pins[i]=shape.rim[i]-shape.low+.0011+.0008*hash(i,r.body.id)+.0006*(1-Math.cos((i+.5)/AROUND*TAU-lean));
    skins.set(key,{r,name:r.name,body:r.body,mouth,shape,uniforms,map,pins,wide:TAU*wide/AROUND,step,area:Math.PI*r.radius**2,
      mesh:sheet('Overflow '+r.name,geo,uniforms),place:new THREE.Matrix4().makeTranslation(mouth),
      over:0,gap:0,full:0,mix:mixture(),wall:new Float32Array(AROUND*WALL),flow:new Float32Array(AROUND*WALL),foot:new Float32Array(AROUND),
      drift:Float32Array.from({length:AROUND*WALL},(_,i)=>hash(i%AROUND,3)-.5),wet:false,wait:0,running:0,stir:0});
  }
  function skinOf(r){
    r.body.updateWorldMatrix(true,false);
    const key=keyOf(r,r.body.worldToLocal(r.mouth(mouthAt)));
    if(!skins.has(key))for(const _ of build(r));
    const s=skins.get(key);s.r=r;return s;
  }
  // The outlines are measured ahead, a little in every frame.
  let ahead=[],going=null;
  function measure(budget){
    const until=performance.now()+budget;
    while((going||ahead.length)&&performance.now()<until){
      going??=build(ahead.shift());
      if(going.next().done)going=null;
    }
  }
  // How far the liquid of a full vessel stands below its rim.
  function headroom(s,r){
    if(r.brink!==undefined)return r.brink;
    if(r.jet.to)liquidFx.getSurfaceWorldPosition(r.jet.to,worldPoint);else if(r.jet.at)r.jet.at.getWorldPosition(worldPoint);else return .002;
    return Math.min(.02,Math.max(0,s.mouth.y+s.shape.low-r.body.worldToLocal(worldPoint).y));
  }
  const held=s=>s.over+s.wall.reduce((a,b)=>a+b,0)+s.foot.reduce((a,b)=>a+b,0);
  // `ml` more than fits in the vessel `r`. It blends with what is there, and that runs over: water
  // poured into a full cup of coffee washes the coffee out of it little by little.
  function pour(r,ml,mix){
    if(ml<=0)return;
    mix=r.rinse?.(ml,mix)??r.tank?.rinse?.(ml,mix)??(r.jet.to?liquidFx.rinse(r.jet.to,ml,mix):null)??mix;
    const s=skinOf(r),had=s.over+(s.wet?held(s)-s.over:0);
    if(had<.02)copyMix(s.mix,mix);else stirIn(s.mix,had,mix,ml);
    if(s.over<.02)s.gap=headroom(s,r);
    s.full=r.ml();s.over+=ml;s.stir=Math.min(1,s.stir+ml*.35);s.wet=true;
  }

  /* ---- Running down ---------------------------------------------------------------- */
  const up=new THREE.Vector3();
  function run(s,dt){
    const {wall,flow,pins}=s,thick=kindOf(s.mix),slow=thick==='caramel'||thick==='vanilla'?90:thick==='milk'?1.8:1;
    const head=s.over*1e-6/s.area-s.gap,per=s.wide*s.step*1e6;           // ml in a cell for each metre of film
    // Over the rim, as over a weir, wherever the head passes what holds it back. Once wet, less does.
    if(head>0){
      let total=0;
      for(let i=0;i<AROUND;i++){
        const over=head-(wall[i]/per>STAYS?.35*pins[i]+.65*(s.shape.rim[i]-s.shape.low):pins[i]);
        const q=over>0?.55*3.13*Math.pow(over,1.5)*s.wide*1e6*dt/Math.sqrt(slow):0;
        flow[i]=q;total+=q;
      }
      const most=Math.max(0,s.over-s.gap*s.area*1e6)*.6,cut=total>most?most/total:1;
      for(let i=0;i<AROUND;i++)wall[i]+=flow[i]*cut;
      s.over-=total*cut;s.running=total*cut/dt;
    }else s.running=0;
    let fast=0;
    flow.fill(0);
    for(let j=WALL-1;j>=0;j--)for(let i=0;i<AROUND;i++){
      const n=j*AROUND+i,v=wall[n];if(v<=0)continue;
      const h=v/per;
      // Down a wall a film runs with the square of its thickness.
      let u=h>STAYS?Math.min(.62,3.1e6*h*h/slow):0;
      fast=Math.max(fast,u);
      let go=h>STAYS?Math.min((h-STAYS*.85)*per,v*Math.min(1,u*dt/s.step)):0;
      go+=Math.min(v-go,v*dt*.05);                                     // the last of it creeps down
      wall[n]-=go;
      const side=s.drift[n],away=go*Math.min(.42,Math.abs(side)*.8),to=side>0?(i+1)%AROUND:(i+AROUND-1)%AROUND;
      if(j===WALL-1){s.foot[i]+=go-away;s.foot[to]+=away;}
      else{wall[n+AROUND]+=go-away;wall[(j+1)*AROUND+to]+=away;}
    }
    // Surface tension levels it along the fall: without this the cells pile up in bands.
    for(let j=0;j<WALL-1;j++)for(let i=0;i<AROUND;i++){
      const n=j*AROUND+i,m=n+AROUND,a=wall[n],b=wall[m];
      if(a<=0||b<=0)continue;
      const move=(a-b)*.23;wall[n]-=move;wall[m]+=move;
    }
    // Sideways: a thick film spreads; thin runs draw together.
    for(let j=0;j<WALL;j++)for(let i=0;i<AROUND;i++){
      const n=j*AROUND+i,m=j*AROUND+(i+1)%AROUND,a=wall[n]/per,b=wall[m]/per,big=Math.max(a,b);
      if(big<STAYS*.5)continue;
      let move=0;
      if(big>.36e-3)move=(a-b)*per*Math.min(.24,dt*9);
      else if(big>STAYS)move=(a>b?-b:a)*per*Math.min(.2,dt*5)*(1-Math.min(a,b)/big);
      wall[n]-=move;wall[m]+=move;
    }
    return fast;
  }
  const later=[],mouthOf=new THREE.Vector3();
  function within(p,body){
    for(const r of vessels?.()??[]){
      if(r.body===body||!seen(r.body))continue;
      r.mouth(mouthOf);
      if(p.y<mouthOf.y+.004&&p.y>mouthOf.y-(r.depth??.08)&&Math.hypot(p.x-mouthOf.x,p.z-mouthOf.z)<r.radius+.002)return r;
    }
    return null;
  }
  // Where it reaches the foot: onto the counter around it, or off the edge in drops.
  function leaves(s,dt){
    s.wait+=dt;if(s.wait<.05)return;s.wait=0;
    const {foot,shape}=s,last=shape.rows.at(-1),kind=kindOf(s.mix);
    s.body.getWorldQuaternion(turn);up.set(0,1,0).applyQuaternion(turn);
    for(let i=0;i<AROUND;i++){
      if(foot[i]<.012&&s.running>0||foot[i]<=0)continue;
      const a=(i+.5)/AROUND*TAU,cos=Math.cos(a),sin=Math.sin(a);
      worldPoint.set(last[i]*cos,shape.foot,last[i]*sin).add(s.mouth);s.body.localToWorld(worldPoint);
      out.set(cos,0,sin).applyQuaternion(turn);
      const on=levels.findIndex(b=>Math.abs(b.max.y-worldPoint.y)<.007&&b.min.x<=worldPoint.x&&b.max.x>=worldPoint.x&&b.min.z<=worldPoint.z&&b.max.z>=worldPoint.z);
      const into=on<0&&s.r.name&&within(worldPoint,s.body);
      if(into){
        // Stacked in another cup: it runs into that one, and over its rim when it is full.
        const ml=foot[i],taken=into.add(ml,kind,s.mix);foot[i]=0;
        if(ml-taken>1e-4)later.push([into,ml-taken,copyMix({},s.mix)]);
      }else if(on>=0){
        land(on,worldPoint.addScaledVector(out,.003+.012*Math.random()),foot[i]*1e-6,s.mix,out.multiplyScalar(.12));foot[i]=0;
      }else{
        // Drops hang until they are heavy enough, and take in what comes to them on either side.
        const j=(i+1)%AROUND,all=foot[i]+foot[j];
        if(all<.055+.05*hash(i,Math.floor(clock.value*3))&&s.wet)continue;
        drop(kind,worldPoint.addScaledVector(out,.0015),tmp.copy(out).multiplyScalar(.05+.05*Math.random()).setY(-.12),all*1e-6,s.mix,s.name);
        foot[i]=foot[j]=0;
      }
    }
  }
  // Coffee and milk over the mouth hide the inside of the vessel, also for the shade in its corners.
  const plain=new THREE.MeshNormalMaterial(),raise=new THREE.Matrix4();
  function drawNormals(renderer,camera){
    const auto=renderer.autoClear;renderer.autoClear=false;
    for(const s of skins.values()){
      if(!s.wet||s.over<=.03||s.mix.coffee+s.mix.milk<.12||!seen(s.body))continue;
      const {mesh}=s,{material}=mesh;
      mesh.matrix.multiply(raise.makeTranslation(0,s.uniforms.lift.value,0));mesh.matrixWorld.copy(mesh.matrix);
      mesh.layers.mask=camera.layers.mask;mesh.material=plain;mesh.visible=true;mesh.geometry.setDrawRange(0,(CAP.length-1)*AROUND*6);
      renderer.render(mesh,camera);
      mesh.geometry.setDrawRange(0,Infinity);mesh.material=material;mesh.visible=true;mesh.layers.set(GLASS_LAYER);
      mesh.matrix.multiplyMatrices(s.body.matrixWorld,s.place);mesh.matrixWorld.copy(mesh.matrix);
    }
    renderer.autoClear=auto;
  }
  const half=THREE.DataUtils.toHalfFloat;
  function show(s){
    const data=s.map.image.data,per=s.wide*s.step*1e3,{wall}=s,cap=s.over>.03?1:0;
    const deep=v=>Math.min(1.6,v/per);                                  // mm: ml over m² is a thousandth of a metre
    for(let j=0;j<CAP.length;j++)for(let i=0;i<AROUND;i++)data[j*AROUND+i]=half(cap&&j<CAP.length-1?1:cap*Math.min(1,.35+deep(wall[i])*3));
    for(let i=0;i<AROUND;i++){
      const top=half(deep(wall[i])*1.15);
      for(let j=0;j<LIP;j++)data[(CAP.length+j)*AROUND+i]=top;
      for(let j=0;j<WALL;j++)data[(TOP+j)*AROUND+i]=half(deep(wall[j*AROUND+i]));
      const low=deep(wall[(WALL-1)*AROUND+i]);
      data[(ROWS-2)*AROUND+i]=half(low*1.25);data[(ROWS-1)*AROUND+i]=half(low*.5);
    }
    s.map.needsUpdate=true;
    const syrup=s.mix.caramel+.4*s.mix.vanilla;
    s.uniforms.made.value.set(s.mix.coffee,s.mix.milk,syrup);
    s.uniforms.lift.value=s.over*1e-6/s.area-s.gap;s.uniforms.deep.value=1e3*(s.gap+(s.r.depth??.05)*.6);s.uniforms.stir.value=s.stir;
  }
  const wipe=s=>{s.over=0;s.wall.fill(0);s.foot.fill(0);s.wet=false;s.mesh.visible=false;};
  function seen(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
  function update(dt){
    clock.value+=dt;
    measure(1);
    for(const [r,ml,mix] of later.splice(0))pour(r,ml,mix);
    for(const s of skins.values()){
      if(!s.wet)continue;
      const visible=seen(s.body);
      s.body.updateWorldMatrix(true,false);
      // It sank below the rim again (poured out, drained, the bulge went back) or it is tipped.
      const e=s.body.matrixWorld.elements;
      if(s.over>0&&(e[5]<.97||s.r.ml()<s.full-.6)){
        const back=Math.min(s.over,s.r.add(s.over,kindOf(s.mix),s.mix)||0);s.over-=back;
        if(e[5]<.97&&s.over>0){                                         // the rest goes over the low side
          const i=Math.floor((Math.atan2(-e[9],-e[1])/TAU+1)%1*AROUND)%AROUND;s.wall[i]+=s.over;s.over=0;
        }
      }
      if(s.over>0&&s.gap>.0002)s.gap=Math.min(s.gap,headroom(s,s.r));      // its level may still be rising
      const steps=Math.min(4,Math.max(1,Math.ceil(dt*.62/(s.step*.9))));
      for(let i=0;i<steps;i++)run(s,dt/steps);
      s.stir*=Math.exp(-dt*3.2);
      leaves(s,dt);
      const left=s.wall.reduce((a,b)=>a+b,0);
      if(left<.03){s.foot[0]+=left;s.wall.fill(0);if(s.over<.03){s.over=0;if(s.foot.every(v=>v<=0))s.wet=false;}}
      show(s);
      s.mesh.visible=visible&&s.wet;s.mesh.matrix.multiplyMatrices(s.body.matrixWorld,s.place);s.mesh.matrixWorldNeedsUpdate=true;
    }
  }
  return {pour,update,drawNormals,
    // What stands open in the kitchen, and what is a piece of its own even when it is mounted on another.
    prepare(list,apart=new Set()){isPiece=o=>apart.has(o);vessels=list;ahead=[...list()];},
    // What is over the rim and on the walls right now, ml.
    total:()=>[...skins.values()].reduce((a,s)=>a+(s.wet?held(s):0),0),
    // Broken: what was on it falls with the pieces.
    burst(name){
      for(const s of skins.values()){
        if(!s.wet||s.name!==name&&s.body.name!==name)continue;
        const all=held(s),n=Math.min(12,Math.max(1,Math.ceil(all/.4)));
        for(let i=0;i<n;i++){
          const a=Math.random()*TAU;worldPoint.set(Math.cos(a)*s.shape.rows[0][0],s.shape.foot*Math.random(),Math.sin(a)*s.shape.rows[0][0]).add(s.mouth);s.body.localToWorld(worldPoint);
          drop(kindOf(s.mix),worldPoint,tmp.set(Math.cos(a)*.3,.2*Math.random(),Math.sin(a)*.3),all*1e-6/n,s.mix,null);
        }
        wipe(s);
      }
    },
    // Back in its place, clean: a restart.
    dry(name){for(const s of skins.values())if(s.name===name)wipe(s);},
    // For the tests: what each wet vessel has above its rim and on its wall (ml), how much of the
    // wall is wet (0..1), how fast it goes over (ml/s) and its outline.
    list:()=>[...skins.values()].filter(s=>s.wet).map(s=>({name:s.name,over:s.over,wall:s.wall.reduce((a,b)=>a+b,0),
      share:s.wall.reduce((n,v)=>n+(v/(s.wide*s.step*1e6)>STAYS?1:0),0)/s.wall.length,rate:s.running,gap:s.gap,
      foot:s.shape.foot,rim:s.shape.low,rows:s.shape.rows.length,width:s.shape.rows.map(r=>r[0])})),
    reset(){for(const s of skins.values())wipe(s);}};
}
