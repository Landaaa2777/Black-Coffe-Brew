import * as THREE from 'three';
import {createFireSim} from './firesim.js';
import {lift,LIFT} from './hours.js';

// How fire looks. The flames of burning things are a gas that is simulated while the game runs
// (firesim.js). The two small ones, the flame of the alcohol lamp and the jet of the torch, are
// worked out in the shader as volumes. Smoke and sparks are specks that fire.js moves.
const LAYER=1;
const SPARKS=220,PUFFS=120;

const NOISE=`
  float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// Flames and smoke fade out where they meet a surface instead of ending in a straight line. The
// depth is that of the last frame.
const SOFT=LIFT+`
  uniform mat4 unproject,cameraWorld;
  uniform sampler2D depth; uniform vec2 screen; uniform vec2 lens;
  float behind(float z,float reach){
    float d=texture2D(depth,gl_FragCoord.xy/screen).r;if(d<=0.)return 1.;
    float wall=lens.x*lens.y/(lens.y-(lens.y-lens.x)*d);
    return smoothstep(0.,reach,wall-z+reach*.25);}
  // The hour darkens a pixel by where the surface behind the flame is: so much brighter it is drawn.
  vec3 bright(){
    vec2 at=gl_FragCoord.xy/screen;float d=texture2D(depth,at).r;if(liftOn<.5||d<=0.||d>=1.)return vec3(1.);
    vec4 q=unproject*vec4(vec3(at,d)*2.-1.,1.);return lifted((cameraWorld*vec4(q.xyz/q.w,1.)).xyz);}`;
const over={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendEquation:THREE.AddEquation};

export function createFlames(k,group){
  const shared={depth:{value:null},screen:{value:new THREE.Vector2(1,1)},lens:{value:new THREE.Vector2(k.camera.near,k.camera.far)},time:{value:0},
    unproject:{value:k.camera.projectionMatrixInverse},cameraWorld:{value:k.camera.matrixWorld},...lift};
  shared.depth.value=k.composer?.passes.find(p=>p.depthTexture&&p.normalTexture)?.depthTexture??null;
  const plain=new THREE.DataTexture(new Uint8Array(4),1,1);plain.needsUpdate=true;shared.depth.value??=plain;
  const add=(mesh,order)=>{mesh.frustumCulled=false;mesh.layers.set(LAYER);mesh.raycast=()=>{};mesh.renderOrder=order;mesh.castShadow=mesh.receiveShadow=false;group.add(mesh);return mesh;};
  const quads=(geo,most,fields)=>{
    const g=new THREE.InstancedBufferGeometry();g.index=geo.index;g.setAttribute('position',geo.attributes.position);
    for(const name of fields)g.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(most*4),4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount=0;return g;
  };

  const sim=createFireSim(k,group,shared,SOFT);

  /* ---- Smoke ---------------------------------------------------------------- */
  const plane=new THREE.PlaneGeometry(1,1);
  const smoke=add(new THREE.Mesh(quads(plane,PUFFS,['base','look']),new THREE.ShaderMaterial({...over,uniforms:shared,
    vertexShader:`attribute vec4 base,look; varying vec2 at; varying vec4 kind; varying float far;
      void main(){kind=look;float a=look.z*6.283;at=position.xy;
        vec4 q=viewMatrix*vec4(base.xyz,1.);q.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*base.w;far=-q.z;gl_Position=projectionMatrix*q;}`,
    fragmentShader:NOISE+SOFT+`varying vec2 at; varying vec4 kind; varying float far;
      void main(){
        vec3 p=vec3(at*3.1,kind.z*40.+kind.y*1.4);
        float n=noise(p)*.55+noise(p*2.3)*.28+noise(p*5.1)*.17,r=length(at)*2.;
        float a=smoothstep(.02,.62,(1.-r)*1.15+(n-.52)*1.5)*kind.x*behind(far,.22)*smoothstep(.12,.5,far);
        if(a<.003)discard;
        vec3 c=mix(vec3(.050,.045,.041),vec3(.42,.41,.40),kind.w)*(.7+.6*n);
        gl_FragColor=vec4(c*a,a);
      }`})),28);

  /* ---- Sparks ---------------------------------------------------------------- */
  const sparks=add(new THREE.Mesh(quads(plane,SPARKS,['base','trail']),new THREE.ShaderMaterial({...over,uniforms:shared,
    vertexShader:`attribute vec4 base,trail; varying vec2 at; varying float glow;
      void main(){at=position.xy;glow=trail.w;
        vec4 q=viewMatrix*vec4(base.xyz,1.);vec3 v=(viewMatrix*vec4(trail.xyz,0.)).xyz;
        vec2 along=length(v.xy)>1e-5?normalize(v.xy):vec2(0.,1.);
        float w=max(base.w,-q.z*.0011),l=w+length(v.xy)*.5;
        q.xy+=vec2(-along.y,along.x)*position.x*w*2.+along*position.y*l*2.;gl_Position=projectionMatrix*q;}`,
    fragmentShader:SOFT+`varying vec2 at; varying float glow;
      void main(){float a=max(0.,1.-length(at)*2.);a*=a;gl_FragColor=vec4(bright()*mix(vec3(1.,.15,.0),vec3(1.,.34,.08),glow)*a*(1.2+9.*glow*glow),a*.5*glow);}`})),31);

  /* ---- The lamp and the torch: volumes -------------------------------------- */
  // The ray is followed through the flame in the flame's own frame, metres, y along it.
  const march=(size,at,density,uniforms)=>{
    const geo=new THREE.BoxGeometry(...size);geo.translate(...at);
    const u={...shared,eye:{value:new THREE.Vector3()},...uniforms};
    const lo=at.map((c,i)=>c-size[i]/2),hi=at.map((c,i)=>c+size[i]/2),glsl=a=>'vec3('+a.map(n=>n.toFixed(5)).join(',')+')';
    const mesh=add(new THREE.Mesh(geo,new THREE.ShaderMaterial({...over,side:THREE.FrontSide,uniforms:u,
      vertexShader:'varying vec3 P; varying float far; void main(){P=position;vec4 q=modelViewMatrix*vec4(position,1.);far=-q.z;gl_Position=projectionMatrix*q;}',
      fragmentShader:NOISE+SOFT+`uniform float time; uniform vec3 eye; varying vec3 P; varying float far;`+density+`
        void main(){
          vec3 d=normalize(P-eye),i=1./(d+vec3(1e-7)),a=(${glsl(lo)}-eye)*i,b=(${glsl(hi)}-eye)*i,s=min(a,b),e=max(a,b);
          float t=max(max(s.x,max(s.y,s.z)),0.),end=min(e.x,min(e.y,e.z));if(end<=t)discard;
          // The last surface seen through this pixel stops the ray.
          float d0=texture2D(depth,gl_FragCoord.xy/screen).r;
          if(d0>0.)end=min(end,length(P-eye)*(lens.x*lens.y/(lens.y-(lens.y-lens.x)*d0))/far);
          vec3 light=vec3(0.);float thick=0.;t+=hash(vec3(gl_FragCoord.xy,fract(time)*61.))*.0012;
          for(int n=0;n<64;n++){
            if(t>=end)break;
            float gap;vec4 c=burn(eye+d*t,gap);float l=clamp(gap*.55,.0006,.0055);
            light+=c.rgb*l*(1.-thick);thick=min(1.,thick+c.a*l*(1.-thick));t+=l;
          }
          if(max(light.r,light.b)<.003)discard;
          gl_FragColor=vec4(light*bright(),thick);
        }`})),29);
    mesh.visible=false;return {mesh,u};
  };
  const lamp=march([.13,.125,.13],[0,.045,0],`
    uniform float tall,power; uniform vec2 lean; uniform vec4 globe;
    vec4 burn(vec3 p,out float gap){
      float y=p.y/tall,h=clamp(y,0.,1.3);
      vec2 c=lean*tall*pow(h,1.5)+vec2(sin(time*12.7+h*5.),cos(time*10.9+h*4.4))*.0009*h*h;
      float r=length(p.xz-c),R=.0104*sqrt(power)*1.25*pow(clamp(y+.12,0.,1.3),.42)*pow(clamp(1.04-y,0.,1.),.8);
      float ds=globe.w>0.?length(p-globe.xyz)-globe.w:1.,open=smoothstep(-.0004,.0018,ds);
      gap=max(abs(r-R),max(-y-.12,y-1.05)*tall);
      float edge=exp(-pow((r-R)/.00085,2.)),core=smoothstep(R,R*.3,r)*step(-.12,y)*step(y,1.05);
      // A thin blue skin where the vapour meets the air, dark above the wick, and glowing soot near the tip.
      float skin=edge*step(-.12,y)*step(y,1.05);
      vec3 blue=vec3(.03,.36,1.)*(skin*215.+core*26.)*(1.-.85*smoothstep(.22,.80,y));
      vec3 soot=mix(vec3(1.,.40,.07),vec3(1.,.30,.03),smoothstep(.55,1.,y))*core*smoothstep(.16,.52,y)*(1.-.5*smoothstep(.9,1.05,y))*600.;
      vec4 f=vec4(blue+soot,core*smoothstep(.16,.5,y)*95.)*open;
      if(globe.w>0.){
        // It reaches the glass: it turns and runs up along the outside of the globe.
        vec3 g=normalize(p-globe.xyz);vec2 hit=lean*tall*pow(clamp((globe.y-globe.w)/tall,0.,1.),1.5);
        float s=length(vec2(globe.w*atan(length(g.xz),max(.001,-g.y)),0.)-vec2(length(hit)*dot(normalize(g.xz+1e-5),normalize(hit+1e-5)),0.));
        float rest=max(0.,tall-(globe.y-globe.w)),n=noise(vec3(g.xz*26.,time*5.));
        float wide=.003+rest*1.25*(.8+.4*n),thin=.0013+.11*s*.35;
        float layer=exp(-pow(max(ds,0.)/thin,2.))*step(-.0004,ds)*(1.-smoothstep(wide*.35,wide,s))*step(.0001,rest);
        f+=vec4(mix(vec3(.03,.36,1.)*85.,vec3(1.,.34,.05)*300.,smoothstep(.1,.9,n*.6+.5*smoothstep(wide,0.,s))),60.)*layer;
        gap=min(gap,max(abs(ds)*.8,s-wide));
      }
      gap=max(gap,.0007);return f*power;
    }`,{tall:{value:.046},power:{value:1},lean:{value:new THREE.Vector2()},globe:{value:new THREE.Vector4()}});
  const jet=march([.16,.26,.16],[0,.115,0],`
    uniform float power; uniform vec4 wall;
    vec4 burn(vec3 p,out float gap){
      float y=p.y,r=length(p.xz),dn=wall.w<9.?dot(wall.xyz,p)+wall.w:1.;
      vec3 q=vec3(p.x*150.,y*42.-time*92.,p.z*150.);
      float n=noise(q),n2=noise(q*2.3+4.),L=.165*(.62+.38*power);
      // The premixed cone at the nozzle: a sharp shell, the hottest place just past its tip.
      float Lc=.021*(.6+.4*power),Rc=.0041*(1.-y/Lc),in1=step(0.,y)*step(y,Lc);
      vec3 cone=vec3(.17,.62,1.)*(exp(-pow((r-max(Rc,0.))/.00062,2.))*2300.+clamp(1.-r/max(Rc,.0002),0.,1.)*260.)*in1;
      // Around it burns the rest of the gas, in a wavering violet-blue mantle.
      float x=y/L,R=(.0046+.0088*smoothstep(0.,.36,x)*(1.-.75*smoothstep(.45,1.,x)))*(.78+.44*n);
      float body=smoothstep(R,R*.2,r)*smoothstep(-.001,.002,y)*(1.-smoothstep(.55,1.,x+.22*(n2-.5)));
      vec3 mantle=mix(vec3(.03,.34,1.)*160.,vec3(.22,.28,.85)*85.,smoothstep(.1,.7,x))*body*(.6+.8*n2);
      mantle+=vec3(1.,.30,.03)*70.*body*smoothstep(.5,.95,x)*smoothstep(.45,.8,n);
      vec4 f=vec4(cone+mantle,body*4.);gap=min(abs(r-R),y<Lc?abs(r-Rc):1.);gap=max(gap,-y);
      if(wall.w<9.){
        f*=smoothstep(0.,.0025,dn);
        // Where it hits something it opens into a skirt that licks over the surface.
        vec3 c=vec3(0.,1.,0.)*(-wall.w/min(-.05,wall.y));vec3 o=p-c;o-=wall.xyz*dot(o,wall.xyz);
        float s=length(o),far=clamp((L*1.05-c.y)/L,0.,1.),n3=noise(vec3(o*95.-normalize(o+1e-5)*time*11.));
        float wide=.012+.062*far*(.55+.9*n3),layer=exp(-pow(max(dn,0.)/(.0032+.10*s),2.))*step(0.,dn)*(1.-smoothstep(wide*.4,wide,s))*step(.001,far);
        f+=vec4(mix(vec3(.03,.36,1.)*160.,vec3(1.,.30,.03)*120.,smoothstep(.25,1.,s/wide)*smoothstep(.35,.75,n3)),5.)*layer*(.5+n3);
        gap=min(gap,max(abs(dn)*.8,s-wide));
      }
      gap=max(gap,.0006);return f*power;
    }`,{power:{value:1},wall:{value:new THREE.Vector4(0,-1,0,99)}});

  const inverse=new THREE.Matrix4();
  // `at`: the wick, in the world. The flame always points up, whatever the lamp does.
  function showLamp(on,at,lean,tall,power,globe,radius){
    lamp.mesh.visible=on;if(!on)return;
    lamp.mesh.position.copy(at);lamp.mesh.updateMatrixWorld();
    lamp.u.eye.value.copy(k.camera.getWorldPosition(new THREE.Vector3())).sub(at);
    lamp.u.lean.value.copy(lean);lamp.u.tall.value=tall;lamp.u.power.value=power;
    if(globe)lamp.u.globe.value.set(globe.x-at.x,globe.y-at.y,globe.z-at.z,radius);else lamp.u.globe.value.w=0;
  }
  const Y=new THREE.Vector3(0,1,0),n=new THREE.Vector3();
  function showJet(on,at,dir,power,hit,normal){
    jet.mesh.visible=on;if(!on)return;
    jet.mesh.position.copy(at);jet.mesh.quaternion.setFromUnitVectors(Y,dir);jet.mesh.updateMatrixWorld();
    inverse.copy(jet.mesh.matrixWorld).invert();
    k.camera.getWorldPosition(jet.u.eye.value).applyMatrix4(inverse);jet.u.power.value=power;
    if(hit){n.copy(normal).transformDirection(inverse);if(n.y>-.08)n.y=-.08;n.normalize();
      const p=new THREE.Vector3().copy(hit).applyMatrix4(inverse);jet.u.wall.value.set(n.x,n.y,n.z,-n.dot(p));}
    else jet.u.wall.value.set(0,-1,0,99);
  }
  function update(dt){
    shared.time.value+=dt;
    const rt=k.composer?.renderTarget2;if(rt)shared.screen.value.set(rt.width,rt.height);
    const pass=k.composer?.passes.find(p=>p.depthTexture&&p.normalTexture);if(pass)shared.depth.value=pass.depthTexture;
  }
  const fill=(mesh,list,write)=>{
    const g=mesh.geometry,a=Object.values(g.attributes).filter(q=>q.isInstancedBufferAttribute);
    const n=Math.min(list.length,a[0].count);for(let i=0;i<n;i++)write(list[i],i,a);
    g.instanceCount=n;mesh.visible=n>0;if(!n)return;
    for(const q of a){q.clearUpdateRanges();q.addUpdateRange(0,n*4);q.needsUpdate=true;}
  };
  return {update,showLamp,showJet,sim,
    smoke:list=>fill(smoke,list,(p,i,[base,look])=>{base.setXYZW(i,p.x,p.y,p.z,p.size);look.setXYZW(i,p.alpha,p.age,p.seed,p.pale);}),
    sparks:list=>fill(sparks,list,(p,i,[base,trail])=>{base.setXYZW(i,p.x,p.y,p.z,p.size);trail.setXYZW(i,p.vx*.017,p.vy*.017,p.vz*.017,p.glow);})};
}
