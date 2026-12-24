import * as THREE from 'three';

// What has been spilled and lies on a surface (turn 29). Each surface keeps a grid of how much
// liquid there is in every cell and what it is made of; it levels out and creeps forward until
// the film is too thin to advance. The grid is only the bookkeeping: the outline, the colour and
// the shine are worked out per pixel from a smooth version of it, so no cell can be seen.
// Single drops are smaller than a cell and are drawn one by one.
const CELL=.023, AREA=CELL*CELL, TILE=6, MARGIN=3, SPOTS=700;
const WETTED=.00002;             // metres of liquid that count as already wet
const DROP=1.5e-7;               // m³: more than this in one place is a puddle, not a drop
const AROUND=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const P=5;                       // kept for each cell: all of it, coffee, milk, syrup, alcohol
const fract=v=>v-Math.floor(v);
const grain=(x,z)=>fract(Math.sin(x*127.1+z*311.7)*43758.5453);
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
  return (grain(i,j)*(1-u)+grain(i+1,j)*u)*(1-v)+(grain(i,j+1)*(1-u)+grain(i+1,j+1)*u)*v;
}

// Shared with film.js: the light a film loses to the coffee, milk and syrup in it. f: millimetres of
// liquid, and of each of those.
export const LIQUID_GLSL=`
  const vec3 coffeeLoss=vec3(1.15,2.25,3.7),syrupLoss=vec3(.16,.62,2.);
  // What the milk in it hides, and the colour it gives back (see blend.js).
  vec4 milkiness(vec4 f){
    vec3 a=(vec3(50.,96.,160.)*f.g+vec3(11.,40.,96.)*f.a)/max(f.r,.001);
    vec3 k=a*vec3(.0028,.0048,.0075)/(f.b/max(f.r,.001)+.015);
    return vec4(vec3(.92,.87,.77)*(1.+k-sqrt(k*k+2.*k)),1.-exp(-7.*f.b));
  }
`;
// Shared by the two passes: how much coffee, milk and syrup there is under a pixel (in mm of
// each) and where the film ends.
const FILM=`
  varying vec3 vWet;
  uniform sampler2D film; uniform vec2 filmFrom,filmSize;
  float wetGrain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float wetNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(wetGrain(i),wetGrain(i+vec2(1.,0.)),f.x),mix(wetGrain(i+vec2(0.,1.)),wetGrain(i+vec2(1.,1.)),f.x),f.y);
  }
  vec2 wander(vec2 p){return vec2(wetNoise(p),wetNoise(p+vec2(37.3,11.9)))-.5;}
  // Cubic, from four filtered taps: the squares of the grid disappear.
  vec4 filmCell(vec2 c){
    vec2 i=floor(c-.5)+.5,f=c-i,g=1.-f;
    vec2 a=g*g*g/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,e=1.-a-b-d;
    vec2 s0=a+b,s1=e+d,t0=(i-1.+b/s0)/filmSize,t1=(i+1.+d/s1)/filmSize;
    return (texture2D(film,t0)*s0.x+texture2D(film,vec2(t1.x,t0.y))*s1.x)*s0.y
      +(texture2D(film,vec2(t0.x,t1.y))*s0.x+texture2D(film,t1)*s1.x)*s1.y;
  }
  vec4 puddleAt(vec2 w){
    return filmCell(w/${CELL}-filmFrom+wander(w*15.)+.26*wander(w*52.)+.05*wander(w*170.));
  }
  #ifdef SPOT
    varying vec4 vSpot; varying vec3 vTurn; varying vec3 vMix;
    vec4 filmAt(vec2 w){
      vec2 q=(w-vSpot.xy)/vSpot.z;
      q=vec2(dot(q,vTurn.xy)/vSpot.w,dot(q,vec2(-vTurn.y,vTurn.x))*sqrt(vSpot.w));
      q+=.34*wander(q*1.1+vTurn.z)+.08*wander(q*3.3+vTurn.z);
      return vec4(1.,vMix)*.55*max(0.,1.-dot(q,q));
    }
  #else
    #define filmAt puddleAt
  #endif
  const float EDGE=.03;
  float wetCover(vec2 w,float h){
    float a=clamp((h-EDGE)/max(fwidth(h),.0008)+.5,0.,1.);
    #ifdef SPOT
      a*=1.-smoothstep(EDGE*.4,EDGE*1.4,puddleAt(w).r);       // swallowed by the puddle
    #endif
    return a;
  }
  // Surface tension: it stands up at the edge and is flat inside.
  float bulge(vec2 w){return .0015*sqrt(clamp((filmAt(w).r-EDGE*.8)/.11,0.,1.));}
  // So right at the edge there is already a body of liquid, with its colour.
  vec4 body(vec4 f){return f*max(1.,.5*smoothstep(EDGE*.5,EDGE+.05,f.r)/max(f.r,.001));}
  vec3 wetNormal(vec2 w){
    const float e=.0016;float h=bulge(w);
    return normalize(vec3(h-bulge(w+vec2(e,0.)),e,h-bulge(w+vec2(0.,e))));
  }
`+LIQUID_GLSL;
const PLACE='varying vec3 vWet;\n#ifdef SPOT\n attribute vec4 spot; attribute vec3 turn; attribute vec4 mixture; varying vec4 vSpot; varying vec3 vTurn; varying vec3 vMix;\n#endif\n';
const PLACED=`vWet=position;
  #ifdef SPOT
    float reach=spot.z*max(spot.w,1.)*1.45;
    vWet=vec3(spot.x+position.x*reach,mixture.w,spot.y+position.z*reach);
    vSpot=spot;vTurn=turn;vMix=mixture.xyz;
  #endif\n`;

export function createPuddles({group,levels,environment,onEdge}){
  // First the light that is lost on its way to the wood and back, then what the liquid adds.
  function materials(uniforms,spot){
    const defines=spot?{SPOT:''}:{};
    const stain=new THREE.ShaderMaterial({uniforms,defines,transparent:true,depthWrite:false,
      blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      vertexShader:PLACE+`void main(){${PLACED} gl_Position=projectionMatrix*viewMatrix*vec4(vWet,1.);}`,
      fragmentShader:FILM+`void main(){
        vec4 f=filmAt(vWet.xz);float cover=wetCover(vWet.xz,f.r);if(cover<=0.)discard;
        // It dries a little darker at the edge, as coffee does.
        float rim=1.+.5*exp(-abs(f.r-EDGE)/.03);
        f=body(f);
        vec3 through=vec3(.77,.72,.66)*exp(-(coffeeLoss*f.g*rim+syrupLoss*f.a));
        gl_FragColor=vec4(mix(vec3(1.),through*(1.-milkiness(f).a),cover),1.);
      }`});
    const shine=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.05,ior:1.333,envMap:environment,envMapIntensity:1.15,specularColor:new THREE.Color(1,.85,.66),
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    shine.defines={...shine.defines,...defines};
    shine.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=PLACE+shader.vertexShader.replace('#include <begin_vertex>',`${PLACED} vec3 transformed=vWet;`);
      shader.fragmentShader=FILM+shader.fragmentShader
        .replace('void main() {',`void main() {
          vec4 wetFilm=filmAt(vWet.xz);float wetShare=wetCover(vWet.xz,wetFilm.r);if(wetShare<=0.)discard;
          wetFilm=body(wetFilm);`)
        .replace('#include <color_fragment>',`vec4 white=milkiness(wetFilm);
          // The floor is lit by the warm light of the room: so is the milk on it.
          diffuseColor.rgb=white.rgb*vec3(1.05,.90,.74)*white.a
            +(vec3(.030,.0142,.0056)*(1.-exp(-1.6*wetFilm.g))+vec3(.17,.062,.006)*(1.-exp(-.45*wetFilm.a)))*(1.-white.a);`)
        .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(wetNormal(vWet.xz),0.)).xyz);')
        .replace('#include <opaque_fragment>','diffuseColor.a=wetShare;\n#include <opaque_fragment>');
    };
    shine.customProgramCacheKey=()=>spot?'kitchen-drop-stain':'kitchen-puddle';
    return [stain,shine];
  }
  function sheets(name,geometry,uniforms,spot){
    return materials(uniforms,spot).map((m,i)=>{
      const o=new THREE.Mesh(geometry,m);
      o.name=name+(i?' shine':' stain');o.frustumCulled=false;o.visible=false;o.renderOrder=i-4+(spot?.5:0);
      o.raycast=()=>{};group.add(o);return o;
    });
  }
  const grids=levels.map((b,s)=>{
    const x0=Math.floor(b.min.x/CELL),z0=Math.floor(b.min.z/CELL),w=Math.ceil(b.max.x/CELL)-x0,d=Math.ceil(b.max.z/CELL)-z0,n=w*d;
    const floats=()=>new Float32Array(n);
    const g={s,b,top:b.max.y,x0,z0,w,d,now:Array.from({length:P},floats),move:Array.from({length:P},floats),
      lit:new Uint8Array(n),spirit:false,
      hold:floats(),loose:floats(),wet:[],isWet:new Uint8Array(n),mark:new Uint8Array(n),touched:[],active:0,
      tw:Math.ceil(w/TILE),td:Math.ceil(d/TILE),tiles:0,spots:0,data:new Uint16Array(n*4)};
    // How thick it stays before it creeps on. It varies from place to place: that gives the
    // puddle its lobes instead of a circle.
    for(let i=0;i<n;i++){
      const x=i%w+x0,z=Math.floor(i/w)+z0;
      g.hold[i]=.00098*(.6+.75*noise(x*.13+9,z*.13)+.2*noise(x*.37,z*.37+5));
    }
    g.tile=new Uint8Array(g.tw*g.td);
    g.texture=new THREE.DataTexture(g.data,w,d,THREE.RGBAFormat,THREE.HalfFloatType);
    g.texture.magFilter=g.texture.minFilter=THREE.LinearFilter;g.texture.needsUpdate=true;
    const geo=g.geo=new THREE.BufferGeometry(),most=g.tile.length,index=new Uint16Array(most*6),up=new Float32Array(most*12);
    for(let i=0;i<most;i++){index.set([0,2,1,1,2,3].map(v=>v+i*4),i*6);for(let j=0;j<4;j++)up[i*12+j*3+1]=1;}
    geo.setIndex(new THREE.BufferAttribute(index,1));
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(most*12),3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal',new THREE.BufferAttribute(up,3));geo.setDrawRange(0,0);
    const uniforms={film:{value:g.texture},filmFrom:{value:new THREE.Vector2(x0,z0)},filmSize:{value:new THREE.Vector2(w,d)}};
    g.sheets=sheets('Puddle '+s,geo,uniforms,false);
    const drop=g.drops=new THREE.InstancedBufferGeometry();
    drop.setIndex([0,2,1,1,2,3]);
    drop.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,-1,1,0,-1,-1,0,1,1,0,1],3));
    drop.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));
    for(const [name,size] of [['spot',4],['turn',3],['mixture',4]])
      drop.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(SPOTS*size),size).setUsage(THREE.DynamicDrawUsage));
    drop.instanceCount=0;
    g.dots=sheets('Drops '+s,drop,uniforms,true);
    return g;
  });
  const parts=(mix,vol)=>[vol,(mix.coffee||0)*vol,(mix.milk||0)*vol,((mix.caramel||0)+.4*(mix.vanilla||0))*vol,(mix.alcohol||0)*vol];
  const within=(g,x,z)=>x>=g.b.min.x&&x<=g.b.max.x&&z>=g.b.min.z&&z<=g.b.max.z;
  function touch(g,i){if(!g.mark[i]){g.mark[i]=1;g.touched.push(i);}}
  function showTiles(g,i){
    const x=i%g.w,z=Math.floor(i/g.w),pos=g.geo.attributes.position;
    const a=Math.max(0,Math.floor((x-MARGIN)/TILE)),b=Math.min(g.tw-1,Math.floor((x+MARGIN)/TILE));
    const c=Math.max(0,Math.floor((z-MARGIN)/TILE)),d=Math.min(g.td-1,Math.floor((z+MARGIN)/TILE));
    for(let tz=c;tz<=d;tz++)for(let tx=a;tx<=b;tx++){
      if(g.tile[tz*g.tw+tx])continue;
      g.tile[tz*g.tw+tx]=1;
      for(let j=0;j<4;j++)pos.setXYZ(g.tiles*4+j,
        THREE.MathUtils.clamp((g.x0+(tx+(j&1))*TILE)*CELL,g.b.min.x,g.b.max.x),g.top+.0007,
        THREE.MathUtils.clamp((g.z0+(tz+(j>>1))*TILE)*CELL,g.b.min.z,g.b.max.z));
      g.tiles++;pos.needsUpdate=true;
    }
    g.geo.setDrawRange(0,g.tiles*6);
  }
  const half=THREE.DataUtils.toHalfFloat;
  function settle(){
    for(const g of grids){
      if(!g.touched.length)continue;
      for(const i of g.touched){
        g.mark[i]=0;
        for(let p=0;p<P;p++){
          g.now[p][i]=Math.max(0,g.now[p][i]+g.move[p][i]);g.move[p][i]=0;
          if(p<4)g.data[i*4+p]=half(Math.min(60000,g.now[p][i]/AREA*1000));
        }
        if(!g.isWet[i]&&g.now[0][i]>0){g.isWet[i]=1;g.wet.push(i);showTiles(g,i);}
      }
      g.touched.length=0;g.texture.needsUpdate=true;
      for(const o of g.sheets)o.visible=g.tiles>0;
    }
  }
  // Shared among the four nearest cells, so that it lands where it fell and not on the grid.
  function wet(g,x,z,vol,mix){
    const u=x/CELL-.5-g.x0,v=z/CELL-.5-g.z0,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,amounts=parts(mix,vol),to=[];
    let total=0;
    for(let k=0;k<4;k++){
      const cx=i+(k&1),cz=j+(k>>1),w=(k&1?a:1-a)*(k>>1?b:1-b);
      if(cx<0||cz<0||cx>=g.w||cz>=g.d||w<=0)continue;
      total+=w;to.push([cz*g.w+cx,w]);
    }
    if(!to.length){to.push([THREE.MathUtils.clamp(j,0,g.d-1)*g.w+THREE.MathUtils.clamp(i,0,g.w-1),1]);total=1;}
    for(const [at,w] of to){for(let p=0;p<P;p++)g.move[p][at]+=amounts[p]*w/total;touch(g,at);}
    g.active=12;if(amounts[4]>0)g.spirit=true;
    return to;
  }
  // `velocity`: how it arrived. A drop that comes in slanted leaves a longer mark.
  // `lit`: burning alcohol, which sets fire to where it falls.
  function land(s,pos,vol,mix,velocity,lit){
    const g=grids[s];if(!g||vol<=0)return;
    // Alcohol wets wood so well that a drop of it is a film at once.
    if(mix.alcohol>.4){for(const [i] of wet(g,pos.x,pos.z,vol,mix))if(lit)g.lit[i]=1;return;}
    const at=THREE.MathUtils.clamp(Math.floor(pos.z/CELL)-g.z0,0,g.d-1)*g.w+THREE.MathUtils.clamp(Math.floor(pos.x/CELL)-g.x0,0,g.w-1);
    const heap=g.loose[at]+vol;
    if(heap>DROP||g.now[0][at]/AREA>.00005||g.spots>=SPOTS){
      wet(g,pos.x,pos.z,heap,mix);g.loose[at]=0;return;
    }
    g.loose[at]=heap;
    const {spot,turn,mixture}=g.drops.attributes,n=g.spots++;
    const vx=velocity?.x||0,vz=velocity?.z||0,along=Math.hypot(vx,vz),angle=along>.05?Math.atan2(vz,vx):Math.random()*6.283;
    // A drop of 50 µl spreads to about 12 mm across on varnished wood.
    const r=Math.max(.0016,Math.cbrt(vol)*1.62*(.85+Math.random()*.3));
    spot.setXYZW(n,pos.x,pos.z,r,1+Math.min(1.1,along*.9)*Math.random());
    turn.setXYZ(n,Math.cos(angle),Math.sin(angle),Math.random()*50);
    const [,c,m,y]=parts(mix,1);mixture.setXYZW(n,c,m,y,g.top+.0008);
    for(const a of [spot,turn,mixture])a.needsUpdate=true;
    g.drops.instanceCount=g.spots;
    for(const o of g.dots)o.visible=true;
  }
  // Surface tension rounds the front: it fills hollows first and holds back points.
  function front(g,x,z){
    let wet=0;
    for(const [dx,dz] of AROUND){
      const a=x+dx,b=z+dz;
      if(a>=0&&b>=0&&a<g.w&&b<g.d&&g.now[0][b*g.w+a]/AREA>WETTED)wet++;
    }
    return Math.min(1.6,Math.max(.4,1.6-.2*wet));
  }
  function spread(g,dt){
    const {now,hold,w,d}=g,vol=now[0];let moved=0;
    for(let n=0,count=g.wet.length;n<count;n++){
      const i=g.wet[n],v=vol[i];if(v<1e-10)continue;
      // Alcohol runs out further and thinner than water: it hardly has any surface tension.
      const h=v/AREA,syrup=Math.min(1,now[3][i]/v),keep=hold[i]*(1+1.3*syrup)*(1-.58*Math.min(1,now[4][i]/v)),rate=Math.min(.15,(.058-.049*syrup)*dt/(CELL*.21));
      const x=i%w,z=(i-x)/w;
      const give=(to,j,amount)=>{
        const f=amount/v;
        for(let p=0;p<P;p++){const a=now[p][i]*f;g.move[p][i]-=a;to.move[p][j]+=a;}
        if(now[4][i]>0)to.spirit=true;
        touch(g,i);touch(to,j);moved+=amount;
      };
      for(let k=0;k<8;k++){
        const nx=x+AROUND[k][0],nz=z+AROUND[k][1],share=k<4?1:.5;
        if(nx>=0&&nz>=0&&nx<w&&nz<d){
          const j=nz*w+nx,hn=vol[j]/AREA,diff=hn>WETTED?h-hn:h<keep*.4?0:h-keep*front(g,nx,nz);
          if(diff>.000004)give(g,j,diff*AREA*rate*share);
        }else if(k<4&&h>keep){
          const cx=(g.x0+nx+.5)*CELL,cz=(g.z0+nz+.5)*CELL,amount=(h-keep)*AREA*rate;
          if(g.b.walled?.(AROUND[k][0],AROUND[k][1],cx,cz))continue;     // the tray of the dispenser stands in a recess
          const to=grids.find(o=>o!==g&&o.top<=g.top+.002&&within(o,cx,cz));
          if(!to)continue;
          const room=grids.at(-1).b;
          if(to.top<g.top-.002&&(cx<room.min.x+.04||cx>room.max.x-.04||cz<room.min.z+.04||cz>room.max.z-.04))continue;
          if(to.top>g.top-.002){            // the next counter, at the same height
            give(to,(Math.floor(cz/CELL)-to.z0)*to.w+Math.floor(cx/CELL)-to.x0,amount);to.active=Math.max(to.active,4);
          }else{
            const f=amount/v,[c,m,y,s]=[1,2,3,4].map(p=>now[p][i]/v);
            for(let p=0;p<P;p++)g.move[p][i]-=now[p][i]*f;
            touch(g,i);moved+=amount;
            onEdge(g.s,AROUND[k][0],AROUND[k][1],cx,cz,amount,{coffee:c,milk:m,caramel:y,vanilla:0,alcohol:s},g.lit[i]>0);
          }
        }
      }
    }
    g.active=moved>2e-10?g.active-dt:0;
  }
  /* ---- Spilled alcohol, for fire.js ------------------------------------------ */
  // Every cell with alcohol in it: where it is, its ml, how deep it is (m), how much of the
  // liquid there is alcohol and whether it burns.
  function spirits(){
    const out=[];
    for(const g of grids){
      if(!g.spirit)continue;
      const n=out.length;
      for(const i of g.wet){
        const a=g.now[4][i];if(a<1e-12){if(g.move[4][i]<=0)g.lit[i]=0;continue;}
        const x=i%g.w,z=(i-x)/g.w;
        out.push({g,i,x:(g.x0+x+.5)*CELL,y:g.top,z:(g.z0+z+.5)*CELL,ml:a*1e6,deep:g.now[0][i]/AREA,share:a/g.now[0][i],lit:g.lit[i]>0});
      }
      if(out.length===n&&!g.touched.length)g.spirit=false;
    }
    return out;
  }
  const alcohol={
    cells:spirits,area:AREA,
    get any(){return grids.some(g=>g.spirit);},
    light(c,on=true){c.g.lit[c.i]=on?1:0;c.lit=on;},
    // It burns away or dries: the film gets thinner until nothing is left.
    take(c,ml){
      const v=Math.min(ml*1e-6,c.g.now[4][c.i]);
      c.g.move[0][c.i]-=v;c.g.move[4][c.i]-=v;touch(c.g,c.i);c.g.active=Math.max(c.g.active,.5);
    },
    // The vapour over the film carries the flame from cell to cell.
    creep(cells,burns){
      const next=[];
      for(const c of cells){
        if(!c.lit)continue;
        const {g,i}=c,x=i%g.w,z=(i-x)/g.w;
        for(const [dx,dz] of AROUND){
          const a=x+dx,b=z+dz;if(a<0||b<0||a>=g.w||b>=g.d)continue;
          const j=b*g.w+a;if(!g.lit[j]&&g.now[4][j]>burns*g.now[0][j]&&g.now[4][j]>AREA*1e-5)next.push(g,j);
        }
      }
      for(let n=0;n<next.length;n+=2)next[n].lit[next[n+1]]=1;
      for(const c of cells)c.lit=c.g.lit[c.i]>0;
      return next.length/2;
    },
  };
  return {
    land,alcohol,
    update(dt){
      settle();
      // Two short steps: water runs out fast and then slows down.
      for(let k=0;k<2;k++){for(const g of grids)if(g.active>0)spread(g,dt);settle();}
    },
    // For the tests: what lies on each surface, in ml and cm², and how far it reaches in cm.
    measure(){
      return grids.map(g=>{
        const wide=[Infinity,-Infinity,Infinity,-Infinity];
        for(const i of g.wet){
          if(g.now[0][i]/AREA<=WETTED)continue;
          const x=i%g.w,z=(i-x)/g.w;
          wide[0]=Math.min(wide[0],x);wide[1]=Math.max(wide[1],x);wide[2]=Math.min(wide[2],z);wide[3]=Math.max(wide[3],z);
        }
        const sum=p=>g.wet.reduce((t,i)=>t+g.now[p][i],0)*1e6,loose=g.loose.reduce((t,v)=>t+v,0)*1e6;
        return {y:g.top,ml:sum(0)+loose,coffee:sum(1),milk:sum(2),cm2:g.wet.filter(i=>g.now[0][i]/AREA>WETTED).length*AREA*1e4,drops:g.spots,
          across:[wide[1]-wide[0],wide[3]-wide[2]].map(v=>Math.max(0,v+1)*CELL*100)};
      });
    },
    reset(){
      for(const g of grids){
        for(const a of [...g.now,...g.move,g.loose,g.isWet,g.mark,g.tile,g.data,g.lit])a.fill(0);g.spirit=false;
        g.wet.length=g.touched.length=0;g.active=g.tiles=g.spots=0;
        g.geo.setDrawRange(0,0);g.drops.instanceCount=0;g.texture.needsUpdate=true;
        for(const o of [...g.sheets,...g.dots])o.visible=false;
      }
    },
  };
}
