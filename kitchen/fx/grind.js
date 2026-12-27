import { createBeans } from './beans.js';
import { createGrounds } from './grounds.js';

export function createGrindFx(context){
  const narrow=matchMedia('(max-width: 700px)'),mobile={particleBudget:.55};
  const options={...context,getPreset(){
    const preset=context.getPreset();
    return narrow.matches && preset.particleBudget>mobile.particleBudget?mobile:preset;
  }};
  const beans=createBeans(options), grounds=createGrounds(options,beans);
  let active=false;
  return {
    get active(){return active;},
    start(target,grams){active=true;grounds.start(target,grams);},
    stop(){active=false;grounds.stop();},
    reset(keep){active=false;beans.reset(keep);grounds.reset(keep);},
    update(dt){beans.update(dt);grounds.update(dt);},
    setJarOpen:beans.setOpen, setHopperOpen:beans.hopperOpen, refillJar:beans.refill, fillHopper:(grams)=>beans.fillHopper(grams*10),
    grade:grounds.grade,basket:grounds.basket,transfer:grounds.transfer,fill:grounds.fill,restock:grounds.restock,
    // Align the mass before and after grinding (one unit is about 0.1 g).
    coffeeKg(name){
      const source=name==='Grinder'||name==='BeanJar'?beans:grounds;
      return source.units(name)*.0001;
    },
    setPhysics(world){beans.setPhysics(world);grounds.setPhysics(world);},
    spill(name,velocity){beans.broken(name,velocity);grounds.breakContainer(name,velocity);},
    stats(){return {...beans.counts(),...grounds.stats()};},
    surface:grounds.surface,
  };
}
