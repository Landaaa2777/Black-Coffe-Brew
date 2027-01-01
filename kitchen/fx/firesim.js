import * as THREE from 'three';

// The flames of burning things are a gas in three dimensions, worked out on the graphics card while
// the game runs. Every fire has a box of cells around it: in it the hot gas rises, spins, spreads
// over what burns and is carried off by the wind, and burns out after a while. Nothing is a picture:
// the box is looked through ray by ray, so a flame has depth from every side.
//
// The cells of a box lie in one flat texture, slice beside slice. The gas (what is left to burn, its
// heat, a grain) has twice as many cells each way as the air that carries it (speed and pressure).
const LAYER=1,BLOCK=8;
export const SIMS=3;
const ROOM={lo:[-2.5,0,-2],hi:[2.5,2.62,2]};
const LADDER=1.13;                                 // cell sizes: each a little larger than the last
const FINEST=.0044;
// How it is drawn: only light, hiding only a little of what is behind it
// (just enough to be seen before a white wall). BASE is the soft blue of fresh gas, TIP the
// cream of its tips (AgX softens both on the screen); the fourth number is how much each hides. In the
// middle of a flame the two add up to a pale lilac: the player chose these tones, keep them.
const LOOK={BASE:'vec4(.0,.36,1.,1.5)',TIP:'vec4(1.5,.33,-.08,1.)',HIDE:.30};
// Tuned by eye against films of real fires, in metres and seconds.
const AIR={buoyancy:15,swirl:7,churn:15,cooling:.30,rounds:14};

const GRID=`
  precision highp int;
  // o: corner of the box in the world, and the size of a cell. n: cells each way, and slices in a row.
  ivec2 spot(ivec3 c,ivec4 n){return ivec2(c.x+(c.z%n.w)*n.x,c.y+(c.z/n.w)*n.y);}
  bool within(vec3 x,vec4 o,ivec4 n){vec3 p=(x-o.xyz)/o.w;return all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(n.xyz)));}
  vec4 cells(sampler2D t,vec3 p,ivec4 n){
    p=clamp(p,vec3(.5),vec3(n.xyz)-.5);
    float z=p.z-.5,a=floor(z),b=min(a+1.,float(n.z)-1.),w=float(n.w);vec2 s=1./vec2(textureSize(t,0)),m=vec2(n.xy);
    return mix(textureLod(t,(vec2(mod(a,w),floor(a/w))*m+p.xy)*s,0.),textureLod(t,(vec2(mod(b,w),floor(b/w))*m+p.xy)*s,0.),z-a);
  }
  vec4 look(sampler2D t,vec3 x,vec4 o,ivec4 n){return cells(t,(x-o.xyz)/o.w,n);}`;
const HERE=`
  uniform vec4 o; uniform ivec4 n;
  ivec3 here(){ivec2 f=ivec2(gl_FragCoord.xy),t=f/n.xy;int z=t.x+t.y*n.w;if(z>=n.z||t.x>=n.w)discard;return ivec3(f-t*n.xy,z);}
  vec3 place(ivec3 c){return o.xyz+(vec3(c)+.5)*o.w;}`;
const FLAT='void main(){gl_Position=vec4(position.xy,0.,1.);}';

// A small block of smooth noise that repeats: one value, and a field that only turns (no sources).
function noiseBlock(){
  const N=32,n3=N*N*N,at=(x,y,z)=>((x+N)%N)+((y+N)%N)*N+((z+N)%N)*N*N;
  const smooth=()=>{let f=new Float32Array(n3).map(()=>Math.random()*2-1);
    for(let r=0;r<2;r++)for(const d of [[1,0,0],[0,1,0],[0,0,1]]){const g=new Float32Array(n3);for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)g[at(x,y,z)]=.25*f[at(x-d[0],y-d[1],z-d[2])]+.5*f[at(x,y,z)]+.25*f[at(x+d[0],y+d[1],z+d[2])];f=g;}
    return f;};
  const [a,b,c,v]=[smooth(),smooth(),smooth(),smooth()],out=new Uint8Array(n3*4),spread=(f)=>Math.sqrt(f.reduce((s,q)=>s+q*q,0)/n3);
  const curl=[new Float32Array(n3),new Float32Array(n3),new Float32Array(n3)];
  for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=at(x,y,z);
    curl[0][i]=c[at(x,y+1,z)]-c[at(x,y-1,z)]-b[at(x,y,z+1)]+b[at(x,y,z-1)];
    curl[1][i]=a[at(x,y,z+1)]-a[at(x,y,z-1)]-c[at(x+1,y,z)]+c[at(x-1,y,z)];
    curl[2][i]=b[at(x+1,y,z)]-b[at(x-1,y,z)]-a[at(x,y+1,z)]+a[at(x,y-1,z)];}
  const sv=spread(v),sc=spread(curl[0]),byte=q=>Math.max(0,Math.min(255,Math.round(127.5+q*127.5)));
  for(let i=0;i<n3;i++){out[i*4]=byte(v[i]/sv/2.4);for(let d=0;d<3;d++)out[i*4+1+d]=byte(curl[d][i]/sc/2.8);}
  const t=new THREE.Data3DTexture(out,N,N,N);t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t;
}

export function createFireSim(k,group,shared,SOFT,{texels=3.8e6}={}){
  const renderer=k.composer.renderer,W=2048,H=Math.max(512,Math.ceil(texels*1.18/W/128)*128),grain=noiseBlock();
  const half=THREE.HalfFloatType,rt=(w,h,format=THREE.RGBAFormat,type=half,filter=THREE.LinearFilter)=>{
    const t=new THREE.WebGLRenderTarget(w,h,{type,format,minFilter:filter,magFilter:filter,depthBuffer:false,generateMipmaps:false});t.texture.colorSpace=THREE.NoColorSpace;return t;};
  const cw=W/2,ch=Math.ceil(H/2/32)*32,NEAR=THREE.NearestFilter;
  // Work space, used by one box after another.
  const work={fine:[rt(W,H),rt(W,H)],air:[rt(cw,ch),rt(cw,ch)],feed:rt(cw,ch),spin:rt(cw,ch),leak:rt(cw,ch,THREE.RGBAFormat,half,NEAR),press:rt(cw,ch,THREE.RedFormat,half)};

  /* ---- The steps of the simulation ------------------------------------------- */
  const U=v=>({value:v}),mat=(uniforms,fragmentShader,more)=>new THREE.ShaderMaterial({uniforms:{o:U(new THREE.Vector4()),n:U([1,1,1,1]),...uniforms},vertexShader:FLAT,fragmentShader:GRID+HERE+fragmentShader,depthTest:false,depthWrite:false,blending:THREE.NoBlending,...more});
  const grid=()=>({o:U(new THREE.Vector4()),n:U([1,1,1,1])});
  const S0=grid(),V0=grid(),V1=grid(),T0=grid();
  const time=U(0),dt=U(1/60),wind=U(new THREE.Vector3()),closed=U([0,0,0,0,0,0]);
  const zero=mat({},'void main(){gl_FragColor=vec4(0.);}');

  // The air: it carries itself, hot gas lifts it, small eddies stir it, the wind of the room drags it.
  const carryAir=mat({air:U(null),gas:U(null),wall:U(null),so:S0.o,sn:S0.n,vo:V0.o,vn:V0.n,time,dt,wind,grain:U(grain),scale:U(8),lift:U(AIR.buoyancy),churn:U(AIR.churn)},`
    uniform sampler2D air,gas,wall; uniform highp sampler3D grain; uniform vec4 so,vo; uniform ivec4 sn,vn; uniform float time,dt,scale,lift,churn; uniform vec3 wind;
    void main(){
      ivec3 c=here();if(texelFetch(wall,spot(c,n),0).r>.5){gl_FragColor=vec4(0.);return;}
      vec3 x=place(c),u=within(x,vo,vn)?look(air,x,vo,vn).xyz:wind,b=x-u*dt;
      vec3 v=within(b,vo,vn)?look(air,b,vo,vn).xyz:wind;
      vec4 s=within(b,so,sn)?look(gas,b,so,sn):vec4(0.);float hot=s.g;
      v.y+=dt*lift*hot;
      vec3 e=texture(grain,x*scale-vec3(0.,time*1.1,0.)).gba*2.-1.,f=texture(grain,x*scale*2.3+vec3(.3,-time*2.4,.1)).gba*2.-1.;
      v+=dt*churn*hot*(e+.7*f);
      v=mix(v,wind,(1.-exp(-dt*2.2))*(1.-min(1.,hot*2.)));
      gl_FragColor=vec4(clamp(v,vec3(-9.),vec3(9.)),0.);
    }`);
  const spin=mat({air:U(null)},`uniform sampler2D air;
    vec3 at(ivec3 c){return texelFetch(air,spot(clamp(c,ivec3(0),n.xyz-1),n),0).xyz;}
    void main(){ivec3 c=here();
      vec3 a=at(c+ivec3(1,0,0)),b=at(c-ivec3(1,0,0)),d=at(c+ivec3(0,1,0)),e=at(c-ivec3(0,1,0)),f=at(c+ivec3(0,0,1)),g=at(c-ivec3(0,0,1));
      vec3 w=vec3(d.z-e.z-f.y+g.y,f.x-g.x-a.z+b.z,a.y-b.y-d.x+e.x)/(2.*o.w);gl_FragColor=vec4(w,length(w));}`);
  // What the grid smooths away of the eddies is given back.
  const whirl=mat({air:U(null),curl:U(null),wall:U(null),dt,swirl:U(AIR.swirl)},`uniform sampler2D air,curl,wall; uniform float dt,swirl;
    float at(ivec3 c){return texelFetch(curl,spot(clamp(c,ivec3(0),n.xyz-1),n),0).w;}
    void main(){ivec3 c=here();ivec2 i=spot(c,n);vec3 v=texelFetch(air,i,0).xyz;vec4 w=texelFetch(curl,i,0);
      vec3 g=vec3(at(c+ivec3(1,0,0))-at(c-ivec3(1,0,0)),at(c+ivec3(0,1,0))-at(c-ivec3(0,1,0)),at(c+ivec3(0,0,1))-at(c-ivec3(0,0,1)));
      v+=dt*swirl*o.w*cross(g/(length(g)+1e-3),w.xyz)*min(1.,60./(w.w+1e-3)+.25);
      gl_FragColor=vec4(texelFetch(wall,i,0).r>.5?vec3(0.):v,0.);}`);
  // r: how much more air leaves a cell than comes in, less what the fire puts there. g: its walls, a bit each.
  const leak=mat({air:U(null),feed:U(null),wall:U(null),closed},`uniform sampler2D air,feed,wall; uniform float closed[6];
    bool stop(ivec3 c){return texelFetch(wall,spot(c,n),0).r>.5;}
    vec3 at(ivec3 c){return texelFetch(air,spot(c,n),0).xyz;}
    void main(){ivec3 c=here();ivec2 i=spot(c,n);vec3 v=texelFetch(air,i,0).xyz;float bits=0.,d=0.;
      #define SIDE(T,D,A,EDGE,BIT,SIGN) {bool e=EDGE;if(e?closed[BIT]>.5:stop(c+D))bits+=T;else d+=SIGN*(e?v.A:at(c+D).A);}
      SIDE(1.,ivec3(-1,0,0),x,c.x==0,0,-1.) SIDE(2.,ivec3(1,0,0),x,c.x==n.x-1,1,1.)
      SIDE(4.,ivec3(0,-1,0),y,c.y==0,2,-1.) SIDE(8.,ivec3(0,1,0),y,c.y==n.y-1,3,1.)
      SIDE(16.,ivec3(0,0,-1),z,c.z==0,4,-1.) SIDE(32.,ivec3(0,0,1),z,c.z==n.z-1,5,1.)
      gl_FragColor=vec4(d/(2.*o.w)-texelFetch(feed,i,0).g,bits,stop(c)?1.:0.,0.);}`);
  const SIDES=`
    vec3 lo,hi;
    float side(ivec3 c,ivec3 d,int bit,int bits,bool edge,float own){return (bits&bit)!=0?own:edge?0.:texelFetch(press,spot(c+d,n),0).r;}
    void sides(ivec3 c,int bits,float own){
      lo=vec3(side(c,ivec3(-1,0,0),1,bits,c.x==0,own),side(c,ivec3(0,-1,0),4,bits,c.y==0,own),side(c,ivec3(0,0,-1),16,bits,c.z==0,own));
      hi=vec3(side(c,ivec3(1,0,0),2,bits,c.x==n.x-1,own),side(c,ivec3(0,1,0),8,bits,c.y==n.y-1,own),side(c,ivec3(0,0,1),32,bits,c.z==n.z-1,own));}`;
  const press=mat({press:U(null),leak:U(null)},'uniform sampler2D press,leak;'+SIDES+`
    void main(){ivec3 c=here();ivec2 i=spot(c,n);vec4 q=texelFetch(leak,i,0);if(q.b>.5){gl_FragColor=vec4(0.);return;}
      sides(c,int(q.g+.5),texelFetch(press,i,0).r);gl_FragColor=vec4((dot(lo+hi,vec3(1.))-o.w*q.r)/6.,0.,0.,1.);}`);
  const level=mat({press:U(null),leak:U(null),air:U(null)},'uniform sampler2D press,leak,air;'+SIDES+`
    void main(){ivec3 c=here();ivec2 i=spot(c,n);vec4 q=texelFetch(leak,i,0);if(q.b>.5){gl_FragColor=vec4(0.);return;}
      sides(c,int(q.g+.5),texelFetch(press,i,0).r);gl_FragColor=vec4(texelFetch(air,i,0).xyz-.5*(hi-lo),0.);}`);
  const moved=mat({press:U(null),to:T0.o,tn:T0.n},'uniform sampler2D press; uniform vec4 to; uniform ivec4 tn; void main(){vec3 x=place(here());gl_FragColor=within(x,to,tn)?look(press,x,to,tn):vec4(0.);}');

  // The gas goes with the air. Three passes (there, back, and there again without the error the trip
  // back showed) keep its thin layers from blurring.
  const BLOW=`uniform sampler2D air; uniform highp sampler3D grain; uniform vec4 vo; uniform ivec4 vn; uniform float dt,time,scale,fray; uniform vec3 wind;
    vec3 blow(vec3 x){if(!within(x,vo,vn))return wind;vec3 u=look(air,x,vo,vn).xyz;
      // Eddies smaller than the cells of the air.
      vec3 e=texture(grain,x*scale*3.1-vec3(0.,time*1.9,0.)).gba*2.-1.,f=texture(grain,x*scale*7.3+vec3(.2,-time*3.7,.6)).gba*2.-1.;
      return u+fray*(e+.6*f)*min(1.,length(u)*1.2);}`;
  const blowing={air:U(null),grain:U(grain),vo:V1.o,vn:V1.n,dt,time,wind,scale:U(8),fray:U(.2)};
  const there=mat({gas:U(null),to:T0.o,tn:T0.n,sign:U(-1),...blowing},'uniform sampler2D gas; uniform vec4 to; uniform ivec4 tn; uniform float sign;'+BLOW+`
    void main(){vec3 x=place(here()),b=x+sign*blow(x)*dt;gl_FragColor=within(b,to,tn)?look(gas,b,to,tn):vec4(0.);}`);
  const back=mat({gas:U(null),first:U(null),to:T0.o,tn:T0.n,...blowing},'uniform sampler2D gas,first; uniform vec4 to; uniform ivec4 tn;'+BLOW+`
    void main(){ivec3 c=here();vec3 x=place(c),b=x+blow(x)*dt;vec4 s=texelFetch(gas,spot(c,n),0);
      gl_FragColor=within(b,to,tn)?s+.5*(s-look(first,b,to,tn)):s;}`);
  const carryGas=mat({gas:U(null),mended:U(null),feed:U(null),wall:U(null),to:T0.o,tn:T0.n,life:U(.3),cool:U(AIR.cooling),tongues:U(9),...blowing},'uniform sampler2D gas,mended,feed,wall; uniform vec4 to; uniform ivec4 tn; uniform float life,cool,tongues;'+BLOW+`
    bool solid(vec3 x){ivec3 c=ivec3(floor((x-vo.xyz)/vo.w));return all(greaterThanEqual(c,ivec3(0)))&&all(lessThan(c,vn.xyz))&&texelFetch(wall,spot(c,vn),0).r>.5;}
    void main(){
      vec3 x=place(here()),b=x-blow(x)*dt;vec4 s=vec4(0.);
      if(solid(x)){gl_FragColor=s;return;}
      // It does not come through a worktop or a shelf: it slides along it.
      if(solid(.5*(x+b)))b=x+.2*(b-x);else if(solid(b))b=.5*(x+b);
      if(within(b,to,tn)){
        s=look(mended,b,to,tn);
        ivec3 q=clamp(ivec3(floor((b-to.xyz)/to.w-.5)),ivec3(0),tn.xyz-2);vec4 lo=vec4(9.),hi=vec4(-9.);
        for(int i=0;i<8;i++){vec4 v=texelFetch(gas,spot(q+ivec3(i&1,(i>>1)&1,i>>2),tn),0);lo=min(lo,v);hi=max(hi,v);}
        s=clamp(s,lo,hi);
      }
      float was=s.r;
      // Nothing is cut off at the top of the box: what gets there is burnt out.
      float top=smoothstep(.80,.97,(x.y-o.y)/(float(n.y)*o.w));
      // The thin edges meet more air and burn out first.
      s.r=max(0.,s.r-dt/life*(.72+.75*exp(-s.r*5.))-top*dt*14.);
      s.ba*=was>1e-4?s.r/was:0.;
      s.g=s.r>.03?mix(s.g,1.,1.-exp(-dt*22.)):s.g*exp(-dt/cool);
      vec4 e=look(feed,x,vo,vn);
      if(e.a>.02){
        // It leaves the wood in tongues that come and go, not as an even layer.
        float a=texture(grain,vec3(x.x,x.y*.6,x.z)*tongues+vec3(0.,-time*.55,time*.21)).r,g=texture(grain,x*tongues*2.7-vec3(time*.3,time*1.3,0.)).r;
        float out1=e.r/e.a*smoothstep(.10,.30,e.a-1.02*smoothstep(.38,.62,a)-.16*(g-.5))*(.62+.76*texture(grain,x*tongues*.9+vec3(.5,-time*.8,time*.3)).r);
        if(out1>s.r)s=vec4(out1,max(s.g,.35),0.,out1*mix(texture(grain,x*tongues*1.7+vec3(time*.5,-time*1.1,.4)).r,g,.25));
      }
      gl_FragColor=s;
    }`);
  // Where there is anything to see: the largest value in every pair of cells, then in every block.
  const pairs=mat({gas:U(null),sn:S0.n},'uniform sampler2D gas; uniform ivec4 sn; void main(){ivec3 c=here()*2;float m=0.;for(int i=0;i<8;i++)m=max(m,texelFetch(gas,spot(c+ivec3(i&1,(i>>1)&1,i>>2),sn),0).r);gl_FragColor=vec4(m,0.,0.,1.);}');
  const blocks=mat({gas:U(null),vn:V1.n},`uniform sampler2D gas; uniform ivec4 vn; void main(){ivec3 c=here()*${BLOCK/2};float m=0.;
    for(int z=-1;z<=${BLOCK/2};z++)for(int y=-1;y<=${BLOCK/2};y++)for(int x=-1;x<=${BLOCK/2};x++)m=max(m,texelFetch(gas,spot(clamp(c+ivec3(x,y,z),ivec3(0),vn.xyz-1),vn),0).r);gl_FragColor=vec4(m>.004?1.:0.);}`);

  // What is looked at is a smoothed copy, or the cells would show as steps. The gas next to a wall is
  // not thinned by the empty cells inside it: the flame reaches the surface.
  const soften=mat({gas:U(null),wall:U(null),blocks:U(null),vn:V1.n,bn:U([1,1,1,1])},`uniform sampler2D gas,wall,blocks; uniform ivec4 vn,bn;
    void main(){
      ivec3 c=here();if(texelFetch(blocks,spot(c/${BLOCK},bn),0).r<.5){gl_FragColor=vec4(0.);return;}
      // Four looks between the cells of a slice add up nine of them.
      vec4 s=vec4(0.);vec2 one=1./vec2(textureSize(gas,0)),lo=max(vec2(c.xy),vec2(.5)),hi=min(vec2(c.xy)+1.,vec2(n.xy)-.5);
      #define SLICE(Z,W) {vec2 t=vec2(spot(ivec3(0,0,clamp(c.z+Z,0,n.z-1)),n));s+=W*(textureLod(gas,(t+lo)*one,0.)+textureLod(gas,(t+vec2(hi.x,lo.y))*one,0.)+textureLod(gas,(t+vec2(lo.x,hi.y))*one,0.)+textureLod(gas,(t+hi)*one,0.));}
      SLICE(-1,1.) SLICE(0,2.) SLICE(1,1.)
      ivec3 a=c/2,b=clamp(a+(c%2)*2-1,ivec3(0),vn.xyz-1);float air=0.;
      for(int i=0;i<8;i++){bvec3 k=bvec3(i&1,(i>>1)&1,i>>2);ivec3 q=ivec3(k.x?b.x:a.x,k.y?b.y:a.y,k.z?b.z:a.z);
        if(texelFetch(wall,spot(q,vn),0).r<.5)air+=(k.x?.25:.75)*(k.y?.25:.75)*(k.z?.25:.75);}
      gl_FragColor=s/16./max(air,.12);
    }`);

  /* ---- Balls of cells: what burns, and what stands in the way ------------------ */
  const MOST=9000,DEEP=26;
  const balls=(fragmentShader,blending)=>{
    const g=new THREE.InstancedBufferGeometry(),pos=[],index=[];
    for(let d=0;d<DEEP;d++){const i=d*4;pos.push(0,0,d,1,0,d,1,1,d,0,1,d);index.push(i,i+1,i+2,i,i+2,i+3);}
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);
    for(const name of ['ball','kind'])g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(MOST*4),4).setUsage(THREE.DynamicDrawUsage));
    const m=new THREE.ShaderMaterial({uniforms:{o:U(new THREE.Vector4()),n:U([1,1,1,1]),page:U(new THREE.Vector2())},depthTest:false,depthWrite:false,...blending,
      vertexShader:GRID+`uniform vec4 o; uniform ivec4 n; uniform vec2 page; attribute vec4 ball,kind; varying vec4 what; varying vec4 mid; varying vec3 tile;
        void main(){
          vec3 c=(ball.xyz-o.xyz)/o.w;float r=max(ball.w/o.w,.87),z=ceil(c.z-r-.5)+position.z;what=kind;mid=vec4(c,r);
          gl_Position=vec4(2.,2.,0.,1.);if(z<0.||z>=float(n.z)||z+.5>c.z+r)return;
          vec2 lo=clamp(floor(c.xy-r),vec2(0.),vec2(n.xy)),hi=clamp(ceil(c.xy+r),vec2(0.),vec2(n.xy)),t=vec2(spot(ivec3(0,0,int(z)),n));
          tile=vec3(t,z);gl_Position=vec4((t+mix(lo,hi,position.xy))/page*2.-1.,0.,1.);
        }`,
      fragmentShader:'varying vec4 what,mid; varying vec3 tile; void main(){float d=length(vec3(gl_FragCoord.xy-tile.xy,tile.z+.5)-mid.xyz)/mid.w;'+fragmentShader+'}'});
    const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;const scene=new THREE.Scene();scene.add(mesh);
    const [a,b]=[g.attributes.ball,g.attributes.kind];
    return {scene,m,g,a:a.array,b:b.array,send(count,cell){
      let r=0;for(let i=0;i<count;i++)r=Math.max(r,a.array[i*4+3]);
      g.instanceCount=count;g.setDrawRange(0,6*Math.min(DEEP,Math.ceil(2*Math.max(r/cell,.87))+1));
      for(const q of [a,b]){q.clearUpdateRanges();q.addUpdateRange(0,count*4);q.needsUpdate=true;}}};
  };
  // r: how long it will burn, times how much of the cell it fills (a). g: gas given off. 
  const feeding=balls('float a=1.-smoothstep(.45,1.,d);if(a<=0.)discard;gl_FragColor=vec4(what.x*a,what.y*a,0.,a);',{blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor});
  const standing=balls('if(d>1.)discard;gl_FragColor=vec4(1.);',{blending:THREE.NoBlending});

  const flat=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1),tri=new THREE.BufferGeometry();
  tri.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const sheet=new THREE.Mesh(tri,zero);sheet.frustumCulled=false;flat.add(sheet);
  const set=(u,g)=>{u.o.value.set(g.o[0],g.o[1],g.o[2],g.h);u.n.value=[g.n[0],g.n[1],g.n[2],g.cols];};
  const run=(material,target,g,scene=flat)=>{
    if(scene===flat)sheet.material=material;
    set({o:material.uniforms.o,n:material.uniforms.n},g);
    target.viewport.set(0,0,Math.min(target.width,g.n[0]*g.cols),Math.min(target.height,g.n[1]*Math.ceil(g.n[2]/g.cols)));
    renderer.setRenderTarget(target);renderer.render(scene,camera);
  };
  const coarse=g=>({o:g.o,h:g.h*2,n:g.n.map(q=>q/2),cols:g.cols});
  const block=g=>({o:g.o,h:g.h*BLOCK,n:g.n.map(q=>q/BLOCK),cols:g.cols});

  /* ---- Looking through it ------------------------------------------------------- */
  const cube=new THREE.BoxGeometry(1,1,1);cube.translate(.5,.5,.5);
  const viewer=()=>{
    const u={...shared,gas:U(null),blocks:U(null),o:U(new THREE.Vector4()),n:U([1,1,1,1]),bn:U([1,1,1,1]),thin:U(1),fold:U(new THREE.Vector3()),grain:U(grain)};
    const mesh=new THREE.Mesh(cube,new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.BackSide,
      blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation,uniforms:u,
      vertexShader:'varying vec3 P; varying float far; void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;vec4 q=viewMatrix*w;far=-q.z;gl_Position=projectionMatrix*q;}',
      fragmentShader:GRID+SOFT+`
        uniform sampler2D gas,blocks; uniform vec4 o; uniform ivec4 n,bn; uniform float thin,time; uniform vec3 fold; uniform highp sampler3D grain; varying vec3 P; varying float far;
        // Wrinkles smaller than the cells, that climb with the gas. The larger the cells, the more they add.
        vec4 gasAt(vec3 p){
          vec3 x=((p*o.w+o.xyz)*fold.y-vec3(0.,time*fold.z,0.))*vec3(1.,.5,1.);
          p+=fold.x*((texture(grain,x).gba*2.-1.)+.35*(texture(grain,x*2.3+vec3(.3,-time*fold.z*.5,.1)).gba*2.-1.));
          return cells(gas,p,n);
        }
        // How much of the way from a to b lies within w of c. A thin layer is added up whole, however the
        // steps of the ray fall: nothing jumps from one pixel to the next.
        float band(float a,float b,float c,float w){
          float d=b-a,m=(.5*(a+b)-c)/w;if(abs(d)<.02*w)return exp(-m*m);
          return .886*w*(tanh(1.2*(b-c)/w)-tanh(1.2*(a-c)/w))/d;
        }
        void main(){
          vec3 e=(cameraPosition-o.xyz)/o.w,d=normalize(P-cameraPosition),i=1./(d+vec3(1e-7)),p0=-e*i,p1=(vec3(n.xyz)-e)*i,l=min(p0,p1),m=max(p0,p1);
          float t=max(max(l.x,max(l.y,l.z)),0.),end=min(m.x,min(m.y,m.z));
          float d0=texture2D(depth,gl_FragCoord.xy/screen).r;
          if(d0>0.)end=min(end,length(P-cameraPosition)/far*(lens.x*lens.y/(lens.y-(lens.y-lens.x)*d0))/o.w);
          if(end<=t)discard;
          float last=t,clear=1.;vec3 light=vec3(0.);vec4 a=vec4(0.);bool known=false;
          t+=.7*fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588*mod(time*60.,64.),vec2(.06711056,.00583715))));
          for(int k=0;k<300;k++){
            if(last>=end||clear<.015)break;
            t=min(t,end);
            vec3 p=e+d*t;ivec3 q=clamp(ivec3(floor(p/${BLOCK}.)),ivec3(0),bn.xyz-1);
            if(texelFetch(blocks,spot(q,bn),0).r<.5){
              vec3 x=(vec3(q)+step(0.,d))*${BLOCK}.;x=(x-e)*i;last=t;t=max(t,min(x.x,min(x.y,x.z)))+.02;known=false;continue;
            }
            vec4 b=gasAt(p);
            if(known&&max(a.r,b.r)>.004){
              float r=.5*(a.r+b.r),run=(t-last)*o.w*thin;
              // Blue where the gas is fresh and near what burns, cream where it is nearly burnt out and high up.
              float tip=smoothstep(.52,.16,r)*smoothstep(.10,.45,p.y/float(n.y));
              // Bright where a layer of gas is seen edge on, and a little everywhere inside.
              float skin=band(a.r,b.r,.12,.07),mid=band(a.r,b.r,.42,.09);
              vec4 c=(BASE*((5.2*skin+3.4*mid+.35*smoothstep(.06,.5,r))*(1.-.85*tip))+TIP*(tip*(5.*skin+.8)))*run;
              light+=clear*c.rgb;clear*=exp(-HIDE*c.a);
            }
            a=b;known=true;last=t;t+=b.r>.002||a.r>.002?.7:1.4;
          }
          if(max(light.r,light.b)<.002)discard;
          gl_FragColor=vec4(light*bright(),1.-clear);
        }`.replace(/\b(BASE|TIP|HIDE)\b/g,q=>typeof LOOK[q]==='number'?LOOK[q].toFixed(3):LOOK[q])}));
    mesh.frustumCulled=false;mesh.layers.set(LAYER);mesh.raycast=()=>{};mesh.renderOrder=30;mesh.castShadow=mesh.receiveShadow=false;mesh.visible=false;group.add(mesh);return {mesh,u};
  };

  const sims=Array.from({length:SIMS},()=>({grid:null,gas:rt(W,H),soft:rt(W,H),air:rt(cw,ch),press:rt(cw,ch,THREE.RedFormat,half),wall:rt(cw,ch,THREE.RGBAFormat,THREE.UnsignedByteType,NEAR),blocks:rt(W/BLOCK,Math.ceil(H/BLOCK/8)*8,THREE.RGBAFormat,THREE.UnsignedByteType,NEAR),
    view:viewer(),box:null,idle:9,life:.3,thin:1,wind:new THREE.Vector3(),fresh:true}));

  // Cells for a box: the smallest that fit the budget and the texture.
  function fit(lo,hi,h){
    const size=[0,1,2].map(i=>hi[i]-lo[i]),n=size.map(s=>Math.max(BLOCK*2,Math.ceil(s/h/BLOCK)*BLOCK));
    const cols=Math.floor(W/n[0]),rows=Math.floor(H/n[1]);
    return {n,cols,ok:cols>0&&cols*rows>=n[2]&&Math.ceil(n[2]/2/cols)*n[1]/2<=ch};
  }
  function plan(sim,box,budget){
    const pad=i=>.035+.10*(box.hi[i]-box.lo[i]);
    const want={lo:box.lo.map((v,i)=>Math.max(ROOM.lo[i]-.004,v-pad(i))),hi:box.hi.map((v,i)=>Math.min(ROOM.hi[i]+.004,v+pad(i)))};
    const good=h=>{const f=fit(want.lo,want.hi,h);return f.ok&&f.n[0]*f.n[1]*f.n[2]<=budget?f:null;};
    let step=0,f;while(!(f=good(FINEST*LADDER**step))&&step<40)step++;
    const g=sim.grid;
    if(g&&!sim.fresh){
      const inside=box.lo.every((v,i)=>Math.max(v,ROOM.lo[i])>=g.o[i]-1e-4&&Math.min(box.hi[i],ROOM.hi[i])<=g.o[i]+g.n[i]*g.h+1e-4),same=Math.abs(step-g.step)<=2;
      if(inside&&same)return g;
      if(same){const q=good(g.h);if(q){step=g.step;f=q;}}
    }
    const h=FINEST*LADDER**step,two=h*2;
    // Corners on a lattice that never moves: shifting the box moves the gas by whole cells.
    const o=want.lo.map((v,i)=>{const slack=f.n[i]*h-(want.hi[i]-want.lo[i]);return Math.floor((v-(want.lo[i]<=ROOM.lo[i]?0:slack/2))/two+1e-4)*two;});
    return {o,h,n:f.n,cols:f.cols,step};
  }

  /* ---- One step ------------------------------------------------------------------- */
  // `emit(sim, a, b, most)` writes what burns in this box; `walls(lo, hi, a, most)` the surfaces in it.
  function advance(sim,seconds,{emit,walls,budget}){
    const old=sim.grid,g=plan(sim,sim.box,budget),first=!old||sim.fresh,from=first?g:old,shifted=first||g!==old;
    const C=coarse(g),B=coarse(from);sim.grid=g;sim.fresh=false;
    if(first){run(zero,sim.gas,g);run(zero,sim.air,C);run(zero,sim.press,C);}
    if(shifted){
      const hi=g.o.map((v,i)=>v+g.n[i]*g.h);
      closed.value=[0,1,2].flatMap(i=>[g.o[i]<=ROOM.lo[i]+.012?1:0,hi[i]>=ROOM.hi[i]-.012?1:0]);sim.closed=closed.value;
      const many=walls(g.o,hi,C.h,standing.a,MOST);standing.b.fill(0,0,many*4);
      run(zero,sim.wall,C);
      if(many){standing.send(many,C.h);standing.m.uniforms.page.value.set(C.n[0]*C.cols,C.n[1]*Math.ceil(C.n[2]/C.cols));run(standing.m,sim.wall,C,standing.scene);}
      if(!first){moved.uniforms.press.value=sim.press.texture;set(T0,B);run(moved,work.press,C);[sim.press,work.press]=[work.press,sim.press];}
    }
    closed.value=sim.closed;dt.value=seconds;wind.value.copy(sim.wind);
    const count=emit(sim,feeding.a,feeding.b,MOST);
    run(zero,work.feed,C);
    if(count){feeding.send(count,C.h);feeding.m.uniforms.page.value.set(C.n[0]*C.cols,C.n[1]*Math.ceil(C.n[2]/C.cols));run(feeding.m,work.feed,C,feeding.scene);}
    // Eddies and tongues of the size of this fire.
    const scale=Math.min(9,.42/Math.max(.05,sim.size))/2,q=carryAir.uniforms;
    q.scale.value=scale;blowing.scale.value=scale;blowing.fray.value=.10+.22*Math.min(1,sim.size);carryGas.uniforms.tongues.value=Math.min(6.5,.62/Math.max(.05,sim.size));
    set(S0,from);set(V0,B);
    q.air.value=sim.air.texture;q.gas.value=sim.gas.texture;q.wall.value=sim.wall.texture;run(carryAir,work.air[0],C);
    spin.uniforms.air.value=work.air[0].texture;run(spin,work.spin,C);
    whirl.uniforms.air.value=work.air[0].texture;whirl.uniforms.curl.value=work.spin.texture;whirl.uniforms.wall.value=sim.wall.texture;run(whirl,work.air[1],C);
    leak.uniforms.air.value=work.air[1].texture;leak.uniforms.feed.value=work.feed.texture;leak.uniforms.wall.value=sim.wall.texture;run(leak,work.leak,C);
    press.uniforms.leak.value=work.leak.texture;
    for(let i=0;i<AIR.rounds;i++){press.uniforms.press.value=sim.press.texture;run(press,work.press,C);[sim.press,work.press]=[work.press,sim.press];}
    level.uniforms.press.value=sim.press.texture;level.uniforms.leak.value=work.leak.texture;level.uniforms.air.value=work.air[1].texture;run(level,sim.air,C);
    // The gas.
    set(V1,C);blowing.air.value=sim.air.texture;
    there.uniforms.gas.value=sim.gas.texture;set(T0,from);run(there,work.fine[0],g);
    back.uniforms.gas.value=sim.gas.texture;back.uniforms.first.value=work.fine[0].texture;set(T0,g);run(back,work.fine[1],from);
    const c=carryGas.uniforms;c.gas.value=sim.gas.texture;c.mended.value=work.fine[1].texture;c.feed.value=work.feed.texture;c.wall.value=sim.wall.texture;c.life.value=sim.life;set(T0,from);run(carryGas,work.fine[0],g);
    [sim.gas,work.fine[0]]=[work.fine[0],sim.gas];
    set(S0,g);pairs.uniforms.gas.value=sim.gas.texture;run(pairs,work.spin,C);
    blocks.uniforms.gas.value=work.spin.texture;run(blocks,sim.blocks,block(g));
    soften.uniforms.gas.value=sim.gas.texture;soften.uniforms.wall.value=sim.wall.texture;soften.uniforms.blocks.value=sim.blocks.texture;soften.uniforms.bn.value=[...block(g).n,g.cols];run(soften,sim.soft,g);
    const v=sim.view;set(v.u,g);v.u.gas.value=sim.soft.texture;v.u.blocks.value=sim.blocks.texture;v.u.bn.value=[...block(g).n,g.cols];v.u.thin.value=sim.thin;v.u.fold.value.set(Math.min(.95,Math.max(0,(g.h-.005)*110)),1/(38*g.h),1.7/(38*g.h));
    v.mesh.position.set(...g.o);v.mesh.scale.set(...g.n.map(m=>m*g.h));v.mesh.updateMatrixWorld();
  }
  const held={target:null,auto:true};
  const hold=()=>{held.target=renderer.getRenderTarget();held.auto=renderer.autoClear;renderer.autoClear=false;};
  const release=()=>{renderer.autoClear=held.auto;renderer.setRenderTarget(held.target);};

  let owed=0;
  return {sims,AIR,
    // `boxes`: the fires, at most SIMS of them, each { sim, lo, hi, life, size, wind }. A box that is
    // no longer there goes on for a moment without fuel, until its gas has burnt out.
    update(dtime,todo){
      time.value+=dtime;owed+=dtime;
      if(!sims.some(s=>s.box||s.idle<1)){owed=0;return;}
      // Sixty steps a second are enough; with fewer pictures than that, one longer step in each.
      if(owed<1/61)return;
      const seconds=Math.min(owed,1/28);owed=0;
      hold();
      for(const s of sims){
        s.idle=s.box&&!s.out?0:s.idle+seconds;
        if(!s.box||s.idle>1){s.view.mesh.visible=false;s.box=null;s.fresh=true;continue;}
        advance(s,seconds,todo);s.view.mesh.visible=true;
      }
      release();
    },
    // One step in a tiny box, during the load: every shader is ready before the first flame.
    warm(){hold();const s=sims[0];s.box={lo:[0,1,0],hi:[.08,1.08,.08]};s.size=.1;advance(s,1/60,{emit:(q,a,b)=>{a.set([.04,1.02,.04,.02]);b.set([1,1,0,0]);return 1;},walls:(l,h,c,a)=>{a.set([.04,1,.04,.02]);return 1;},budget:1e5});s.box=null;s.fresh=true;s.idle=9;release();},
    size:()=>({W,H,cells:sims.filter(s=>s.box).map(s=>s.grid&&({n:s.grid.n,h:+s.grid.h.toFixed(4),o:s.grid.o.map(v=>+v.toFixed(2)),life:+s.life.toFixed(2)}))})};
}
