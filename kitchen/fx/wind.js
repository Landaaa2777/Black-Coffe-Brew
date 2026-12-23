import * as THREE from 'three';

// The air of the kitchen, in metres per second. A draught comes in by the big window on the left,
// with gusts every few seconds, and fades into the room; whoever walks past drags air along,
// and so does whatever is thrown. at() gives the wind at a point: flames, smoke and sparks ask it.
const WINDOW={x:-2.5,y:1.6,z:-.62,half:1,tall:.8};
const wave=(t,a,b,c)=>Math.sin(t*a)*.5+Math.sin(t*b+1.7)*.3+Math.sin(t*c+4.1)*.2;

export function createWind(k){
  const wakes=Array.from({length:14},()=>({p:new THREE.Vector3(),v:new THREE.Vector3(),r:.5,age:9}));
  const last=new THREE.Vector3(),here=new THREE.Vector3(),v=new THREE.Vector3();
  let t=Math.random()*60,gust=0,left=2,length=1,strength=0,turn=0,next=0,known=false,fixed=null;
  function drag(p,vel,r){
    const w=wakes[next++%wakes.length];w.p.copy(p);w.v.copy(vel).clampLength(0,4);w.r=r;w.age=0;
  }
  let since=0;
  function update(dt,movers){
    t+=dt;left-=dt;
    if(left<0){length=1.4+Math.random()*2.2;left=length+3.5+Math.random()*7;strength=.45+Math.random()*.75;}
    // The gust comes at the end of each wait: it swells and dies down again.
    gust=left<length?strength*Math.sin(Math.PI*(1-left/length))**2:0;
    turn=.5*wave(t,.23,.11,.37);
    for(const w of wakes)w.age+=dt;
    k.camera.getWorldPosition(here);
    if(known&&dt>0){
      v.subVectors(here,last).multiplyScalar(1/dt);v.y=0;since+=dt;
      if(since>.09){
        since=0;
        // A person moves the air of a column as wide as they are, at about half their speed.
        if(v.lengthSq()>.05&&v.lengthSq()<60)for(const y of [.75,1.35])drag(here.clone().setY(y),v.clone().multiplyScalar(.62),.55);
        for(const m of movers?.()??[])if(m.velocity.lengthSq()>1)drag(m.centre,m.velocity.clone().multiplyScalar(.4),.1+m.radius);
      }
    }
    last.copy(here);known=true;
  }
  function at(p,out){
    if(fixed)return out.copy(fixed);
    const d=Math.max(0,p.x-WINDOW.x),side=Math.max(0,Math.abs(p.z-WINDOW.z)-WINDOW.half),high=Math.max(0,Math.abs(p.y-WINDOW.y)-WINDOW.tall);
    // The jet of air widens and slows as it enters; below the counters it hardly moves.
    const share=1/(1+.42*d)*Math.exp(-side*side*1.1/(1+d*.4)-high*high*2.2/(1+d*.3));
    const speed=(.13+.06*wave(t,.9,1.7,2.9)+gust)*share+.018;
    out.set(Math.cos(turn),.05*wave(t,1.3,2.1,3.3),Math.sin(turn)).multiplyScalar(speed);
    // Eddies, about 40 cm across, carried along by the draught.
    const e=.045+.22*speed,x=(p.x-t*.35)*7,z=p.z*7,y=p.y*6;
    out.x+=e*Math.sin(z+t*1.9+Math.sin(y+t));out.z+=e*Math.sin(x*1.1+t*2.3+Math.cos(y*.9-t*.7));out.y+=e*.4*Math.sin(x+z+t*1.6);
    for(const w of wakes){
      if(w.age>1.1)continue;
      const q=w.p.distanceToSquared(p)/(w.r*w.r*(1+w.age*2));
      if(q<6)out.addScaledVector(w.v,Math.exp(-q-w.age*2.6));
    }
    return out;
  }
  // For the tests: a steady wind, or null to let it blow as it likes.
  return {update,at,fix(x,y=0,z=0){fixed=x===null?null:new THREE.Vector3(x,y,z);},get gust(){return gust;}};
}
