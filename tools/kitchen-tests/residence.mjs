// Run Vite at 127.0.0.1:5180, then node tools/kitchen-tests/residence.mjs [existing screenshot directory].
import puppeteer from 'puppeteer-core';
import {keepMouse} from './keep-mouse.mjs';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try{
const p=await browser.newPage(),errors=[]
await keepMouse(p)
p.on('pageerror',e=>errors.push(e.message))
await p.setViewport({width:1024,height:640})
await p.goto('http://127.0.0.1:5180/kitchen.html?visita',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>document.querySelector('[data-kitchen].is-playing')?.kitchenDebug?.phys(),{timeout:125000})
await p.evaluate(()=>{window.D=document.querySelector('[data-kitchen]').kitchenDebug;document.querySelector('[data-kitchen-canvas]').requestPointerLock()})
await p.waitForFunction(()=>D.world()?.loaded(),{timeout:100000})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const points=[]
for(const [i,name] of ['study','bed','deck','patio','stairs','salon'].entries()){
 await p.keyboard.press(String(i+1))
 await wait(620)
 const a=await p.evaluate(()=>{const {x,y,z}=D.kitchen().camera.position;return [x,y,z,D.free(x,z)]})
 console.log(name,a);points.push(a)
 if(process.argv[2])await p.screenshot({path:process.argv[2]+'/bv-'+name+'.jpg'})
}
const results=await p.evaluate(()=>{
 const k=D.kitchen(),ctrl=k.nodes.BuenavistaResidence.controller
 const check=(roof,start,targets)=>{
  D.standAt(...start,0,0,0,roof)
  const queue=[start],seen=new Set()
  for(const [x,z] of queue)for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const a=(Math.round(x*10)+i)/10,b=(Math.round(z*10)+j)/10,id=a*10000+b
   if(seen.has(id)||a< -11||a>6||b< -8||b>14)continue
   seen.add(id)
   if(D.free(a,b))queue.push([a,b])
  }
  return targets.filter(([u,v])=>!queue.some(([x,z])=>Math.hypot(x-u,z-v)<.11))
 }
 const top=check(true,[-5.3,9.4],[[-3.9,1.2],[-5.2,-4],[-5.6,-1.7],[2,7]])
 const ground=check(false,[1.1,10.6],[[-5.3,9.8],[-8.2,.8],[-5,.1],[-5.5,-5.4],[-5.5,-3.4],[1.1,9.3]])
 const door=[]
 for(const [x,z,dx,dz] of [[-3.9,1.2,-3.9,1.88],[-3.91,-3.88,-4.7,-3.88],[-3.91,-1.7,-4.7,-1.7]]){
  D.standAt(x,z,dx,5,dz,true)
  door.push(ctrl.clear(dx,dz))
  D.use()
  door.push(ctrl.clear(dx,dz))
  D.use()
  door.push(ctrl.clear(dx,dz))
 }
 // Centre of bed, closed corner, desk, bench, then a strip beside the bed.
 const corners=[[-6.5,-6],[-7.3,-7],[-6.5,.1],[-1.3,8.8],[-5.25,-6]].map(([x,z])=>D.free(x,z))
 return {top,ground,door,corners}
})
console.log(results)
assert.deepEqual(results,{top:[],ground:[],door:[true,false,true,true,false,true,true,false,true],corners:[false,false,false,false,true]})
assert.ok(points.every(a=>a[3]))
assert.equal(new Set(points.map(a=>a[0]+','+a[2])).size,6)
await p.keyboard.press('5')
for(const key of ['w','s']){
 await p.keyboard.down(key)
 try{await p.waitForFunction(goingUp=>{const {y,z}=D.kitchen().camera.position;return goingUp?y>4.92&&z<3.65:y<1.9&&z>9.6},{timeout:35000},key==='w')}
 finally{await p.keyboard.up(key)}
}
assert.deepEqual(errors,[])
console.log('OK')
}finally{await browser.close()}
