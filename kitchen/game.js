/* ==========================================================================
   BLACK COFFEE BREW · KITCHEN GAME
   First-person: pick a method, read the recipe, make it with what is in the
   kitchen. The 3D (models, materials, light, effects) comes from Gemini:
   models/kitchen.glb (blender/gemini_kitchen.py) and kitchen/render.js.
   This file is the game: controls, what can be used, the recipe and its steps.
   ========================================================================== */
import * as THREE from 'three';
import { createKitchen } from './render.js';
import { createLab } from './fx/brew-lab.js';
import { createCooler } from './fx/cooler.js';
import { palette } from './fx/wares.js';
import { createSound } from './sound.js';
import { createPhysics, propLabel } from './physics.js';
import { createCafe } from './idle/cafe.js';
import { createStations } from './idle/stations.js';
import { createQuality, CHOICES } from './quality.js';

// Languages (i18n/i18n.js). Texts in this file stay in English and are translated when
// shown; a text with a number or a name in it is a function: say() resolves both.
const { t, onChange: onLanguage } = window.I18N;
const say = (text) => (typeof text === 'function' ? text() : t(text));
const low = (text) => say(text).toLowerCase();

// Bump ASSET_V after each re-export so browsers fetch the new files.
const ASSET_V = 17;
// Absolute URLs: render.js resolves the lightmaps relative to the GLB.
const asset = (path) => new URL(`${path}?v=${ASSET_V}`, document.baseURI).href;
const GLB = asset('models/kitchen.glb');
// The light is baked in Cycles (lightmaps) and the metals reflect a Cycles panorama of the kitchen.
const HDR = asset('kitchen/assets/hdri/kitchen_probe.hdr');
const LIGHTMAPS = asset('models/kitchen_lightmaps.json');
const EYE = 1.65;          // eye height in metres
const REACH = 2.3;         // how far the player can reach
const SPEED = 1.8;         // walking speed, m/s
const RADIUS = 0.32;       // the player's body, for walls and counters

/* ---- Recipes: one per method. Espresso, pour over, French press, moka. --
   `steps` are the single actions. The player sees and clicks `stages`: each is
   [how many actions it runs, text, the parts that start it]; the first part is the one
   that Q faces, and a stage without parts starts on what its first action needs. */
const RECIPES = {
  espresso: {
    name: 'Espresso',
    facts: [['Coffee', '18 g, fine'], ['Water', '93 °C'], ['Yield', '36 g'], ['Time', '25 to 30 s']],
    steps: [
      { id: 'beans', text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'pf-grinder', text: 'Set the portafilter under the grinder.' },
      { id: 'grind', text: 'Press the grinder button to grind 18 g.' },
      { id: 'pf-machine', text: 'Lock the portafilter into the espresso machine.' },
      { id: 'brew', text: 'Press the brew button and pull the shot.' },
    ],
    stages: [
      [3, 'Grind 18 g into the portafilter.', ['Grinder', 'Portafilter', 'BeanJar']],
      [1, 'Lock the portafilter into the espresso machine.', ['Espresso', 'Portafilter']],
      [1, 'Press the brew button and pull the shot.', ['Espresso_Button', 'Espresso']],
    ],
    done: 'Espresso ready: 18 g in, 36 g out, 27 seconds.',
  },
  pourover: {
    name: 'Pour over',
    facts: [['Coffee', '15 g, medium-fine'], ['Water', '250 g at 94 °C'], ['Ratio', '1:16.7'], ['Time', 'About 3 min']],
    steps: [
      { id: 'heat', text: 'Switch on the kettle to heat the water to 94 °C.' },
      { id: 'beans', text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-cup', text: 'Press the grinder button to grind 15 g, medium-fine.' },
      { id: 'grounds', text: 'Tip the grounds into the paper filter.' },
      { id: 'tare', text: 'Press the scale to zero it.' },
      { id: 'bloom', text: 'Pour 50 g of water to bloom, then wait 30 seconds.' },
      { id: 'pour', text: 'Pour slowly in circles up to 250 g.' },
    ],
    stages: [
      [4, 'Heat the water and grind 15 g, medium-fine.', ['Grinder', 'Kettle', 'DosingCup', 'BeanJar']],
      [2, 'Tip the grounds into the filter and zero the scale.', ['V60_Dripper', 'DosingCup', 'Scale']],
      [1, 'Pour 50 g of water to bloom, then wait 30 seconds.', ['Kettle', 'V60_Dripper']],
      [1, 'Pour slowly in circles up to 250 g.'],
    ],
    done: 'Pour over ready: 15 g in, 250 g of water, about 3 minutes.',
  },
  frenchpress: {
    name: 'French press',
    facts: [['Coffee', '30 g, coarse'], ['Water', '500 g at 94 °C'], ['Ratio', '1:16.7'], ['Time', '4 min']],
    steps: [
      { id: 'heat', text: 'Switch on the kettle to heat the water to 94 °C.' },
      { id: 'beans', text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-coarse', text: 'Press the grinder button to grind 30 g, coarse.' },
      { id: 'grounds-press', text: 'Tip the grounds into the French press.' },
      { id: 'water-press', text: 'Pour the water up to 500 g.' },
      { id: 'steep', text: 'Put the lid on and let it steep for 4 minutes.' },
      { id: 'plunge', text: 'Press the plunger down slowly.' },
      { id: 'serve', text: 'Pour the coffee into the mug.' },
    ],
    stages: [
      [4, 'Heat the water and grind 30 g, coarse.', ['Grinder', 'Kettle', 'DosingCup', 'BeanJar']],
      [3, 'Add the coffee and 500 g of water, then steep for 4 minutes.', ['FrenchPress', 'DosingCup', 'Kettle']],
      [1, 'Press the plunger down slowly.'],
      [1, 'Pour the coffee into the mug.', ['FrenchPress', 'Mug']],
    ],
    done: 'French press ready: 30 g in, 500 g of water, 4 minutes. Pick up the mug.',
  },
  moka: {
    name: 'Moka pot',
    facts: [['Coffee', '15 g, medium-fine'], ['Water', '150 g, hot'], ['Ratio', '1:10'], ['Time', 'About 5 min']],
    steps: [
      { id: 'heat', text: 'Switch on the kettle to heat the water.' },
      { id: 'beans', text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-cup', text: 'Press the grinder button to grind 15 g, medium-fine.' },
      { id: 'moka-open', text: 'Unscrew the moka pot and lift out the funnel.' },
      { id: 'moka-water', text: 'Fill the base with hot water, just below the valve.' },
      { id: 'moka-grounds', text: 'Fill the funnel with coffee, level and unpressed.' },
      { id: 'moka-close', text: 'Screw the top back on.' },
      { id: 'moka-hob', text: 'Set the moka pot on the hob.' },
      { id: 'hob-on', text: 'Switch on the hob and watch the coffee rise.' },
      { id: 'moka-serve', text: 'When it gurgles, take it off the heat and pour into the mug.' },
    ],
    stages: [
      [4, 'Heat the water and grind 15 g, medium-fine.', ['Grinder', 'Kettle', 'DosingCup', 'BeanJar']],
      [4, 'Fill the moka pot with water and coffee, and close it.', ['MokaPot', 'Kettle', 'DosingCup']],
      [2, 'Set it on the hob and switch it on.', ['MokaPot', 'Hob', 'Hob_Button']],
      [1, 'When it gurgles, take it off the heat and pour into the mug.', ['MokaPot', 'Mug']],
    ],
    done: 'Moka coffee ready: 15 g in, 150 g of water, about 5 minutes. Pick up the mug.',
  },
};

/* What each named part does, and when. `holding` is the object in hand. */
// The numbered dial runs from Turkish powder to a very coarse camp grind.
const GRADES=['Extra fine','Fine','Medium-fine','Medium','Medium-coarse','Coarse','Very coarse'];
const specialties={
  cowboy:['Cowboy coffee',7,20,300,'4 min',[
    ['boil','Bring the saucepan to a boil.'],
    ['simmer','Lower the heat to a simmer.'],
    ['dose','Add the very coarse grounds.'],
    ['stir','Stir the coffee with the long spoon.'],
    ['settle','Turn off the burner and let the grounds settle for 4 min.'],
    ['serve','Decant slowly, leaving the sediment in the pan.']]],
  cold:['Cold brew',6,30,270,'24 h',[
    ['dose','Add the grounds to the tall jar.'],
    ['ColdWater','Press WATER on the refrigerator.'],
    ['chilled','Pour the chilled water over the grounds.'],
    ['seal','Stir and seal the jar.'],
    ['chill','Refrigerate the jar for 24 hours.'],
    ['CubedIce','Dispense ice into the empty glass.'],
    ['strain','Strain the infusion over the ice.']]],
  turkish:['Turkish coffee',1,7,70,'2 min',[
    ['mill','Turn the hand mill to make a fine powder.'],
    ['water','Fill the copper cezve with cool water.'],
    ['dose','Add the powder and stir.'],
    ['foam','Heat gently until foam rises. Avoid a rolling boil.'],
    ['skim','Spoon the foam into the demitasse.'],
    ['serve','Pour slowly under the foam.']]],
  switch:['Hario Switch',4,15,240,'2 min',[
    ['paper','Seat the paper cone and close the valve.'],
    ['dose','Add the grounds to the cone.'],
    ['water','Fill the closed cone with hot water.'],
    ['steep','Steep for 2 minutes with the switch closed.'],
    ['drain','Flip the switch and let the coffee drain.']]],
  nel:['Nel drip',5,18,200,'3 min',[
    ['paper','Fit the flannel sock to the wooden handle.'],
    ['dose','Spoon the grounds into the cloth.'],
    ['bloom','Wet the bed slowly with a fine stream.'],
    ['thread','Keep a thin thread of water over the centre.'],
    ['drain','Lift the cloth after the last drops.']]],
  percolator:['Stovetop percolator',6,24,360,'6 min',[
    ['water','Fill the lower pot up to the stem.'],
    ['basket','Seat the perforated basket on the tube.'],
    ['dose','Fill the basket with coarse coffee.'],
    ['seal','Close the lid with the glass knob.'],
    ['perk','Heat until coffee circulates in the sight glass.'],
    ['serve','Switch off and serve from the spout.']]],
  electric:['Filter machine',4,20,320,'4 min',[
    ['paper','Fit the basket paper beneath the shower head.'],
    ['dose','Add the medium grounds.'],
    ['water','Fill the rear reservoir.'],
    ['shower','Start the shower and collect the brew in the carafe.']]],
  siphon:['Japanese siphon',3,18,270,'2 min',[
    ['water','Fill the lower glass globe.'],
    ['basket','Seat the upper chamber and hook the cloth filter.'],
    ['rise','Light the alcohol lamp and let the water rise.'],
    ['dose','Add coffee to the upper chamber.'],
    ['stir','Stir with the bamboo paddle.'],
    ['vacuum','Extinguish the lamp and watch the vacuum draw down.']]],
  napoletana:['Cuccumella',5,17,230,'4 min',[
    ['water','Fill the boiler below the vent.'],
    ['basket','Set the central filter in place.'],
    ['dose','Fill the metal filter.'],
    ['seal','Fit the upper pot upside down.'],
    ['boil','Heat until steam leaves the vent.'],
    ['flip','Remove from heat and turn the pot through 180°.'],
    ['gravity','Allow gravity to filter the coffee.'],
    ['serve','Serve from the spout.']]],
  phin:['Vietnamese phin',3,16,130,'5 min',[
    ['basket','Rest the perforated plate and chamber on the glass.'],
    ['dose','Add the medium-fine coffee.'],
    ['press','Lower the inner press onto the bed.'],
    ['bloom','Wet the coffee and allow it to swell.'],
    ['water','Fill the phin with hot water.'],
    ['drain','Cover the phin and let it drip into the glass.']]],
  kyoto:['Kyoto cold drip',5,24,260,'6 h',[
    ['paper','Place the filter in the middle chamber.'],
    ['dose','Fill the central bed.'],
    ['ColdWater','Press WATER on the refrigerator.'],
    ['chilled','Fill the top reservoir with chilled water.'],
    ['valve','Open the needle valve to a slow drip.'],
    ['slow','Collect the cold infusion over 6 hours.'],
    ['CubedIce','Dispense ice into the glass.'],
    ['strain','Pour the lower flask over ice.']]],
};
// The stages after the grind (all the actions are used, in order). A text left out is the
// text of its only action.
const ISLAND_STAGES={
  cowboy:[[2,'Boil the water in the saucepan, then lower the heat.'],[3,'Add the coffee, stir and let it settle for 4 min.'],[1]],
  cold:[[4,'Cover the coffee with chilled water and seal the jar.',['BrewStation','ColdWater']],[2,'Refrigerate the jar for 24 hours and get a glass of ice.',['Chiller','CubedIce']],[1]],
  turkish:[[2,'Fill the cezve with water, add the powder and stir.'],[2,'Heat gently until foam rises, then spoon it into the cup.'],[1]],
  switch:[[2,'Fit the paper cone and add the coffee.'],[2,'Fill it with hot water and steep for 2 minutes.'],[1]],
  nel:[[2,'Fit the flannel filter and add the coffee.'],[2,'Pour a thin thread of water over the centre.'],[1]],
  percolator:[[4,'Fill the pot and the basket, and close the lid.'],[1],[1]],
  electric:[[3,'Fit the paper, add the coffee and fill the reservoir.'],[1]],
  siphon:[[2,'Fill the lower globe and fit the upper chamber.'],[3,'Light the lamp; when the water rises, add the coffee and stir.'],[1]],
  napoletana:[[4,'Fill the boiler and the filter, and close the pot.'],[2,'Heat until steam leaves the vent, then flip the pot.'],[2,'Let gravity filter the coffee, then serve.']],
  phin:[[3,'Set the phin on the glass, add the coffee and the press.'],[2,'Wet the coffee, then fill the phin with hot water.'],[1]],
  kyoto:[[4,'Fill the filter with coffee and the top with chilled water.',['BrewStation','ColdWater']],[2,'Open the valve and collect the drip over 6 hours.'],[2,'Get a glass of ice and pour the coffee over it.',['CubedIce','BrewStation']]],
};
for(const [key,[name,grade,grams,water,time,actions]] of Object.entries(specialties)){
  const cold=key==='cold'||key==='kyoto',manual=key==='turkish';
  // Turkish coffee grinds in the hand mill of its own kit: its first action is the milling.
  const steps=[{id:'dial',text:()=>t(manual?'Set the hand mill to {n} · {grade}.':'Set the grinder to {n} · {grade}.',{n:grade,grade:low(GRADES[grade-1])})}];
  if(!manual)steps.push({id:'beans',text:'Pour beans into the grinder.'},
    {id:'cup-grinder',text:'Place the dosing cup under the grinder.'},
    {id:'grind-lab',text:()=>t('Grind {g} g into the dosing cup.',{g:grams})});
  const stages=[[manual?2:4,()=>t('Grind {g} g at {n} · {grade}.',{g:grams,n:grade,grade:low(GRADES[grade-1])}),
    manual?['BrewStation']:['Grinder','DosingCup','BeanJar']],...ISLAND_STAGES[key]];
  for(const [action,text] of actions)steps.push({id:'work',action,text});
  RECIPES[key]={name,steps,stages,grade,grams,water,time,cold,kit:key,done:()=>t('{name} ready. Enjoy your coffee.',{name:t(name)}),
    facts:[['Coffee',grams+' g'],['Water',water+' ml'],['Grind',GRADES[grade-1]],['Time',time]]};
}
for(const [method,grade] of Object.entries({espresso:2,pourover:3,frenchpress:6,moka:3}))RECIPES[method].grade=grade;
for(const r of Object.values(RECIPES)){
  let to=0;
  r.stages=r.stages.map(([count,text,on])=>({to:to+=count,text:text??r.steps[to-1].text,on}));
}

const PARTS = {
  ColdWater:{label:'Dispenser',verb:'Pour chilled water'},
  CubedIce:{label:'Dispenser',verb:'Drop five ice cubes'},
  Chiller:{label:'Refrigerator',verb:'Open or close'},
  IceGlass:{label:'Tumbler',verb:'Move between the fridge and island'},
  BrewStation:{label:'Island',verb:'Prepare coffee'},
  BeanJar: { label: 'Bean jar', verb: 'Pick up' },
  Portafilter: { label: 'Portafilter', verb: 'Pick up' },
  Grinder: { label: 'Grinder', verb: 'Use' },
  Grinder_Hopper: { label: 'Grinder hopper', verb: 'Use', alias: 'Grinder' },
  Grinder_Button: { label: 'Grinder button', verb: 'Press' },
  Espresso: { label: 'Espresso machine', verb: 'Use' },
  Espresso_Button: { label: 'Brew button', verb: 'Press' },
  Cup: { label: 'Cup', verb: 'Look' },
  Kettle: { label: 'Kettle', verb: 'Pick up' },
  Kettle_Lid: { label: 'Kettle lid', verb: 'Pick up', alias: 'Kettle' },
  DosingCup: { label: 'Dosing cup', verb: 'Pick up' },
  V60_Dripper: { label: 'V60 dripper', verb: 'Look' },
  Filter_Paper: { label: 'Paper filter', verb: 'Pick up', alias: 'V60_Dripper' },
  V60_Server: { label: 'Glass server', verb: 'Look', alias: 'V60_Dripper' },
  V60_Grounds: { label: 'V60 dripper', verb: 'Look', alias: 'V60_Dripper' },
  V60_Slurry: { label: 'V60 dripper', verb: 'Look', alias: 'V60_Dripper' },
  Server_Coffee: { label: 'V60 dripper', verb: 'Look', alias: 'V60_Dripper' },
  Scale: { label: 'Scale', verb: 'Press' },
  Scale_Display: { label: 'Scale', verb: 'Press', alias: 'Scale' },
  FrenchPress: { label: 'French press', verb: 'Use' },
  FrenchPress_Plunger: { label: 'French press plunger', verb: 'Pick up', alias: 'FrenchPress' },
  Mug: { label: 'Mug', verb: 'Pick up' },
  WaterCarafe: { label: 'Water carafe', verb: 'Pick up' },
  MilkBottle: { label: 'Milk', verb: 'Pick up' },
  SyrupCaramel: { label: 'Caramel syrup', verb: 'Pick up' },
  SyrupVanilla: { label: 'Vanilla syrup', verb: 'Pick up' },
  MokaPot: { label: 'Moka pot', verb: 'Use' },
  MokaPot_Top: { label: 'Moka pot', verb: 'Use', alias: 'MokaPot' },     // its own when set aside
  MokaPot_Funnel: { label: 'Moka pot funnel', verb: 'Use', alias: 'MokaPot' },
  Hob: { label: 'Induction hob', verb: 'Use' },
  Hob_Button: { label: 'Hob button', verb: 'Press' },
};

// Liquids: render.js (fx.liquid) cuts each volume at a level and keeps the surface flat
// and swaying as its container moves; the game only sets how full each one is.
const BREWED = ['Cup_Coffee', 'Server_Coffee', 'Mug_Coffee', 'FrenchPress_Coffee', 'MokaPot_Water', 'MokaPot_Coffee'];   // start empty
// Containers the player may pick up and carry around when no step needs their hands
// (the cup and the mug once there is coffee in them).
const CARRY = { WaterCarafe: 'glass', MilkBottle: 'glass', SyrupCaramel: 'glass', SyrupVanilla: 'glass', Mug: 'ceramic', Cup: 'ceramic' };

// What starts hidden and fills up during a brew. Each grows from a pivot at its base.
// Cup_Coffee and Server_Coffee scale the same way only with a render.js that has no fx.liquid.
const SOLIDS = ['Grinder_HopperBeans', 'Portafilter_Grounds', 'DosingCup_Grounds', 'V60_Grounds', 'V60_Slurry', 'FrenchPress_Grounds', 'MokaPot_Grounds'];
let FILLS = [...SOLIDS, 'Cup_Coffee', 'Server_Coffee'];
// Everything the game moves or scales, put back where it was on reset.
const MOVERS = ['Espresso','Grinder','Hob','Kettle_Lid','Kitchen_Esp_Saucer','Scale','V60_Server','V60_Dripper','Filter_Paper','BeanJar', 'Portafilter', 'Grinder_Button', 'Espresso_Button', 'DosingCup', 'Kettle', 'FrenchPress', 'FrenchPress_Plunger', 'Mug', 'Cup', 'WaterCarafe', 'MilkBottle', 'SyrupCaramel', 'SyrupVanilla',
  'MokaPot', 'MokaPot_Top', 'MokaPot_Funnel', 'MokaPot_Lid', 'Hob_Button'];

export function initKitchen(root) {
  const canvas = root.querySelector('[data-kitchen-canvas]');
  const picker = root.querySelector('[data-kitchen-picker]');
  const hud = root.querySelector('[data-kitchen-hud]');
  const status = root.querySelector('[data-kitchen-status]');
  const hint = root.querySelector('[data-kitchen-hint]');
  const target = root.querySelector('[data-kitchen-target]');
  const list = root.querySelector('[data-kitchen-steps]');
  const facts = root.querySelector('[data-kitchen-facts]');
  const card = root.querySelector('.kitchen__card');
  let working = 0;              // seconds the current action has been running (folds the card on phones)
  const title = root.querySelector('[data-kitchen-recipe]');
  const again = root.querySelector('[data-kitchen-again]');
  const leave = root.querySelector('[data-kitchen-leave]');
  const full = root.querySelector('[data-kitchen-full]');

  let k = null;                 // what createKitchen returns
  let recipe = null;
  let method = null;            // the recipe's key in RECIPES
  let step = 0;
  let holding = null;           // name of the object in hand
  let busy = false;             // an animation is playing
  let running = false;
  let carrying = false;         // holding something for its own sake, not for a step
  let auto = 0;                 // a stage is running: the action where it ends
  let narrated = -1;            // the action whose text is on screen while a stage runs
  const sound = createSound();
  let cold,lab,stations,normalFov;
  const graphics = root.querySelector('[data-kitchen-graphics]');
  const quality = createQuality((tier) => { if (k) k.fx.quality = tier; });
  function labelGraphics() { graphics.textContent = t('Graphics: {choice}', { choice: t(quality.choice) }); }
  graphics.addEventListener('click', () => {
    quality.choose(CHOICES[(CHOICES.indexOf(quality.choice) + 1) % CHOICES.length]);
    labelGraphics();
  });
  labelGraphics();
  // Keep the original buttons and data attributes for keyboard navigation and tests.
  const options=picker.querySelector('.kitchen__methods');
  for(const [key,r] of Object.entries(RECIPES)){
    let btn=options.querySelector('[data-method="'+key+'"]');
    if(!btn){btn=document.createElement('button');btn.type='button';btn.dataset.method=key;options.append(btn);}
    btn.className='kitchen__method';
  }
  function labelPicker(){
    [...options.children].forEach((btn,i)=>{
      const r=RECIPES[btn.dataset.method],time=r.time||['30 s','3 min','4 min','5 min'][i];
      btn.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><b>'+t(r.name)+'</b><span>'+time+'</span>';
    });
  }
  labelPicker();
  // The picker grid and the grind dial are styled in styles.css.
  const panel=document.createElement('div');panel.className='kitchen__dial';
  panel.innerHTML='<select><option value="0" disabled></option>'+GRADES.map((g,i)=>'<option value="'+(i+1)+'"></option>').join('')+
    '</select><button type="button"></button><button type="button"></button>';
  facts.after(panel);
  const dial=panel.querySelector('select');
  const [find,ice]=panel.querySelectorAll('button');
  function labelDial(){
    dial.setAttribute('aria-label',t('Grind setting'));
    [...dial.options].forEach((o,i)=>{o.textContent=i?i+' · '+t(GRADES[i-1]):t('Set grind · 1–7');});
    find.textContent=t('Q · Find');find.title=t('Face next tool (Q)');
    ice.textContent=t('I · Ice');ice.title=t('Face fridge (I)');
  }
  labelDial();
  find.addEventListener('click',()=>focusOn(wanted()));
  ice.addEventListener('click',()=>focusOn('ColdWater'));
  dial.addEventListener('change',()=>chooseGrade(Number(dial.value)));
  function setGrade(n){dial.value=String(n);k.fx.grind.grade(n);sound.click();}
  function chooseGrade(n){
    if(!recipe||busy||auto||dial.disabled)return;
    setGrade(n);
    if(recipe.steps[step]?.id==='dial'){
      if(n===recipe.grade)startStage();
      else{cafe.mistake();flash(t('For {name} choose {n} · {grade}.',{name:t(recipe.name),n:recipe.grade,grade:low(GRADES[recipe.grade-1])}));}
    }else flash(t('Grinder {n} · {grade}',{n,grade:t(GRADES[n-1])}));
  }
  // Where to look to face a part.
  function facing(part){
    // The scale carries the server and the dripper: its own middle is hidden behind them.
    const o=part==='Scale'&&k.nodes.Scale_Display||k.nodes[part];
    if(!o)return null;
    const p=k.camera.position;
    const c=part==='BrewStation'?lab.kit.main.getWorldPosition(new THREE.Vector3()):new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    if(part==='BrewStation')c.y+=recipe.kit==='kyoto'?.24:recipe.kit==='siphon'?.18:.048;
    if(part==='Chiller')c.copy(cold.destination);
    // Its handle pulls the middle of its box off the basket, onto the mat behind it.
    if(part==='Portafilter')o.getWorldPosition(c);
    return {yaw:Math.atan2(p.x-c.x,p.z-c.z),pitch:Math.atan2(c.y-p.y,Math.hypot(c.x-p.x,c.z-p.z))};
  }
  function focusOn(part){
    const to=part&&k&&facing(part);
    if(!to)return;
    look.yaw=to.yaw;look.pitch=to.pitch;
    applyLook();k.scene.updateMatrixWorld(true);
  }
  // While a stage runs by itself, turn to an action that happens out of sight. The turn is
  // added to the look, so the mouse still works during it.
  function glance(part){
    const to=facing(part);
    if(!to)return;
    const yaw=Math.atan2(Math.sin(to.yaw-look.yaw),Math.cos(to.yaw-look.yaw)),pitch=to.pitch-look.pitch;
    if(Math.abs(yaw)<.5&&Math.abs(pitch)<.4)return;
    let done=0;
    animate(.6,u=>{const e=THREE.MathUtils.smoothstep(u,0,1);look.yaw+=yaw*(e-done);look.pitch+=pitch*(e-done);done=e;applyLook();});
  }

  const start = new Map();      // first transform of every moving part
  const tweens = [];
  let phys = null;              // physics.js: loose props, throws, breaks (loads after the kitchen)
  const thrownTools = new Set();   // recipe tools the player has thrown, until they are back
  const replacements = new Map();
  const charge = { on: false, t0: 0, from: '', swallowClick: false };

  /* ---- Loading: starts as soon as the page opens, behind the picker ----- */
  let loading = null, statusText = '';
  function setStatus(text) { statusText = text; status.textContent = t(text); }
  function load() {
    if (!loading) loading = build().catch((err) => { loading = null; throw err; });
    return loading;
  }
  async function build() {
    setStatus('Loading the kitchen…');
    k = await createKitchen(canvas, { glbUrl: GLB, hdrUrl: HDR, lightmapsUrl: LIGHTMAPS, quality: quality.tier });
    if (!k.camera.parent) k.scene.add(k.camera);
    if (k.fx?.liquid?.setFill) FILLS = ['V60_Slurry'];
    // The beans, the grounds and the coffee grow from their base: give each a pivot there.
    for (const name of FILLS) pivotAtBase(name);
    // glTF has no hidden flag: these start empty until the player fills them.
    for (const name of FILLS) if (k.nodes[name]) k.nodes[name].visible = false;
    // Until the GLB has a movable "DosingCup", use the one on the counter.
    if (!k.nodes.DosingCup) {
      const cup = k.scene.getObjectByName('Kitchen_DosingCup');
      if (cup) { k.nodes.DosingCup = cup; cup.userData.part = 'DosingCup'; }
    }
    // The kettle's lid is its own node in the GLB: carry it with the kettle.
    if (k.nodes.Kettle && k.nodes.Kettle_Lid && k.nodes.Kettle_Lid.parent !== k.nodes.Kettle) k.nodes.Kettle.attach(k.nodes.Kettle_Lid);
    // Blender exports several station anchors at scene level. Reparent in world
    // space so docking, the stream and the cup keep their alignment after a move.
    const mounts={
      Espresso:['anc_cup_slot','anc_espresso_group','anc_stream_top','Cup',
        'Kitchen_WarmerCup_1','Kitchen_WarmerCup_2','Kitchen_WarmerCup_3','Kitchen_WarmerCup_4'],
      Grinder:['anc_grinder_cup','anc_grinder_out','anc_grinder_pf'],
      V60_Dripper:['Filter_Paper','V60_Grounds','V60_Slurry'],
      V60_Server:['V60_Dripper'], Scale:['V60_Server'],
    };
    for(const [station,parts] of Object.entries(mounts)) for(const part of parts)
      if(k.nodes[part]) k.nodes[station].attach(k.nodes[part]);
    for (const name of [...MOVERS, ...FILLS]) {
      const n = k.nodes[name];
      if (n) start.set(name, { parent: n.parent, pos: n.position.clone(), quat: n.quaternion.clone(), scale: n.scale.clone(), visible: n.visible });
    }
    normalFov=k.camera.fov;
    const effects=k.scene.getObjectByName('Kitchen_FX_Group'),M=palette();
    cold=k.fx.cooler=createCooler(k,effects,M,sound);cold.relabel(t);
    lab=k.fx.lab=createLab(k,effects,M,cold,sound);
    stations=createStations(k,M);stations.prepare();
    buildColliders();
    placePlayer();
    setStatus('');
    initPhysics();
    return k;
  }

  // Rapier loads after the kitchen; until it is ready the props are just decor.
  function initPhysics() {
    createPhysics(k, { sound, onBreak: broke, onSettle: settled,
      isAnimating: node => tweens.some(t => t.obj === node) })
      .then((p) => { phys = p; })
      .catch((err) => { console.info('[kitchen] physics unavailable:', err?.message || err); });
  }

  function pivotAtBase(name) {
    const n = k.nodes[name];
    if (!n || n.userData.pivoted) return;
    k.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(n);
    const base = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    const pivot = new THREE.Object3D();
    pivot.name = name;
    n.parent.add(pivot);
    pivot.position.copy(n.parent.worldToLocal(base.clone()));
    pivot.attach(n);
    pivot.userData.pivoted = true;
    pivot.visible = n.visible;
    n.visible = true;
    k.nodes[name] = pivot;
  }

  /* ---- Player: look with the mouse (or a finger), walk with WASD -------- */
  const look = { yaw: 0, pitch: 0 };
  const keys = new Set();
  let bounds = null;
  const blocks = [];
  const stools = ['Kitchen_BarStool_1','Kitchen_BarStool_2'];
  const stoolBox = new THREE.Box3();

  function placePlayer() {
    const a = k.nodes.anc_player_start;
    const far = method === 'pourover' && k.nodes.V60_Dripper ? k.nodes.V60_Dripper
      : method === 'frenchpress' && k.nodes.FrenchPress ? k.nodes.FrenchPress
      : method === 'moka' && k.nodes.MokaPot ? k.nodes.MokaPot : k.nodes.Espresso;
    const p = new THREE.Vector3(); a.getWorldPosition(p);
    // The moka pot and its hob stand at the far right of the counter: start halfway there,
    // so the grinder and the hob are both within a step or two.
    if (method === 'moka' && k.nodes.Hob) {
      const g = k.nodes.Grinder.getWorldPosition(new THREE.Vector3()), h = k.nodes.Hob.getWorldPosition(new THREE.Vector3());
      const x = (g.x + h.x) / 2;
      if (!bounds || free(x, p.z)) p.x = x;
    }
    k.camera.position.set(p.x, EYE, p.z);
    // Face the middle of the coffee station, looking slightly down at the counter.
    const g = new THREE.Vector3(), e = new THREE.Vector3();
    k.nodes.Grinder.getWorldPosition(g); far.getWorldPosition(e);
    const mid = g.add(e).multiplyScalar(0.5);
    look.yaw = Math.atan2(-(mid.x - p.x), -(mid.z - p.z));
    look.pitch = Math.atan2(mid.y + 0.15 - EYE, Math.hypot(mid.x - p.x, mid.z - p.z));
    applyLook();
    // With an island method's rig there is nothing to do at the grinder: face the island.
    if (recipe?.rig && recipe.kit) focusOn('BrewStation');
  }
  function applyLook() {
    look.pitch = Math.max(-1.35, Math.min(1.35, look.pitch));
    k.camera.quaternion.setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ'));
  }

  // The room's floor plan: the walls bound it, and anything standing on the
  // floor (counters, island, stools) blocks the way.
  function buildColliders() {
    const all = new THREE.Box3().setFromObject(k.scene);
    bounds = { minX: all.min.x + RADIUS + 0.05, maxX: all.max.x - RADIUS - 0.05, minZ: all.min.z + RADIUS + 0.05, maxZ: all.max.z - RADIUS - 0.05 };
    const box = new THREE.Box3();
    k.scene.traverse((o) => {
      if (!o.isMesh) return;
      for(let p=o;p;p=p.parent)if(p.name.startsWith('Kitchen_BarStool_'))return;
      box.setFromObject(o);
      const h = box.max.y - box.min.y, w = box.max.x - box.min.x, d = box.max.z - box.min.z;
      const floorStanding = box.min.y < 0.25 && h > 0.4 && h < 2.4;
      const notWall = Math.min(w, d) > 0.12 && Math.max(w, d) < 4;
      if (floorStanding && notWall) blocks.push({ minX: box.min.x - RADIUS, maxX: box.max.x + RADIUS, minZ: box.min.z - RADIUS, maxZ: box.max.z + RADIUS });
    });
  }
  function free(x, z) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
    for (const name of stools) {
      if (holding === name || !k.nodes[name]) continue;
      stoolBox.setFromObject(k.nodes[name]);
      if (stoolBox.min.y < 1.55 && x > stoolBox.min.x - RADIUS && x < stoolBox.max.x + RADIUS &&
          z > stoolBox.min.z - RADIUS && z < stoolBox.max.z + RADIUS) return false;
    }
    return !blocks.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
  }
  function walk(dt) {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (!f && !s) return;
    const sin = Math.sin(look.yaw), cos = Math.cos(look.yaw);
    const len = Math.hypot(f, s);
    const dx = ((-sin * f) + (cos * s)) / len * SPEED * dt;
    const dz = ((-cos * f) - (sin * s)) / len * SPEED * dt;
    const p = k.camera.position;
    if (free(p.x + dx, p.z)) p.x += dx;     // slide along whatever blocks one axis
    if (free(p.x, p.z + dz)) p.z += dz;
  }

  /* ---- What is under the crosshair -------------------------------------- */
  const ray = new THREE.Raycaster();
  ray.far = REACH;
  ray.layers.enableAll();       // render.js keeps the moving parts on their own light layer
  const centre = new THREE.Vector2(0, 0);
  function aimed(physical = false) {
    ray.setFromCamera(centre, k.camera);
    ray.camera = k.camera;
    const hits = ray.intersectObjects(k.scene.children, true);
    for (const h of hits) {
      const o0 = h.object;
      if (!o0.isMesh || !shown(o0)) continue;        // hidden parts and effect sprites have no body
      if (holding && k.nodes[holding]?.getObjectById(o0.id)) continue;
      for (let o = o0; o; o = o.parent) {
        const part = o.userData.part || o.name;
        if (phys?.isProp(o.name)) return o.name;
        if (PARTS[part]) {
          if(physical && !phys?.has(part))continue;
          const alias=PARTS[part].alias;
           if(!physical && alias && isTarget(alias))return alias;
          return phys?.has(part) ? part : alias || part;
        }
        if(phys?.has(part))return part;
      }
      if (seeThrough(o0)) continue;                 // decorative glass: aim through it
      return null;                                  // the first solid thing hides the rest
    }
    return null;
  }

  function seeThrough(o) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    return !!m && (m.transparent && m.opacity < 0.6 || m.transmission > 0.5);
  }
  function shown(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  const stageNow = () => recipe?.stages.find((s) => step < s.to);
  // The parts that start the current stage.
  const isTarget = (name) => !!name && !auto && (name === wanted() || !!stageNow()?.on?.includes(name)
    || name === 'Grinder_Button' && wanted() === 'Grinder');
  function wanted() {
    const on = !auto && stageNow()?.on;
    if (on) return on[0];
    const id = recipe?.steps[step]?.id;
    if(id==='work'){
      const action=recipe.steps[step].action;
      if(action==='ColdWater'||action==='CubedIce')return action;
      if(action==='chill')return 'Chiller';
      return 'BrewStation';
    }
    if(id==='dial')return recipe.kit==='turkish'?'BrewStation':'Grinder';
    if(id==='grind-lab')return 'Grinder_Button';
    if (id === 'beans') return holding === 'BeanJar' ? 'Grinder' : 'BeanJar';
    if (id === 'pf-grinder') return holding === 'Portafilter' ? 'Grinder' : 'Portafilter';
    if (id === 'grind') return 'Grinder_Button';
    if (id === 'pf-machine') return holding === 'Portafilter' ? 'Espresso' : 'Portafilter';
    if (id === 'brew') return 'Espresso_Button';
    if (id === 'heat') return 'Kettle';
    if (id === 'cup-grinder') return holding === 'DosingCup' ? 'Grinder' : 'DosingCup';
    if (id === 'grind-cup') return 'Grinder_Button';
    if (id === 'grounds') return holding === 'DosingCup' ? 'V60_Dripper' : 'DosingCup';
    if (id === 'tare') return 'Scale';
    if (id === 'bloom' || id === 'pour') return holding === 'Kettle' ? 'V60_Dripper' : 'Kettle';
    if (id === 'grind-coarse') return 'Grinder_Button';
    if (id === 'grounds-press') return holding === 'DosingCup' ? 'FrenchPress' : 'DosingCup';
    if (id === 'water-press') return holding === 'Kettle' ? 'FrenchPress' : 'Kettle';
    if (id === 'steep' || id === 'plunge') return 'FrenchPress';
    if (id === 'serve') return holding === 'FrenchPress' ? 'Mug' : 'FrenchPress';
    if (id === 'moka-open' || id === 'moka-close') return 'MokaPot';
    if (id === 'moka-water') return holding === 'Kettle' ? 'MokaPot' : 'Kettle';
    if (id === 'moka-grounds') return holding === 'DosingCup' ? 'MokaPot' : 'DosingCup';
    if (id === 'moka-hob') return holding === 'MokaPot' ? 'Hob' : 'MokaPot';
    if (id === 'hob-on') return 'Hob_Button';
    if (id === 'moka-serve') return holding === 'MokaPot' ? 'Mug' : 'MokaPot';
    return null;
  }

  const labelOf = (name) => t(PARTS[name]?.label || propLabel(name));
  function describe(name) {
    if (carrying) return `${labelOf(holding)}: ${t(phys?.has(holding) ? 'set it down or hold to throw' : 'put it back')}`;
    if (!name || auto) return '';
    if (isTarget(name)) return say(stageNow().text);
    if (phys?.has(name) && !holding || CARRY[name] && canCarry(name)) return labelOf(name)+': '+low('Pick up');
    return PARTS[name] ? `${labelOf(name)}: ${low(PARTS[name].verb)}` : labelOf(name);
  }

  // Timers of the brew in hand: a reset drops them, so a brew left halfway cannot touch the next one.
  const timers = new Set();
  function later(fn, ms) { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); }
  /* ---- Using things ----------------------------------------------------- */
  function use() {
    if (busy || auto || !recipe) return;
    sound.unlock();
    // Carrying something for its own sake: any click puts it back where it was.
    if (carrying) { if (phys?.has(holding)) setDown(); else putBack(); return; }
    const name = aimed();
    if (!name) return;
    if (isTarget(name)) { startStage(); return; }
    if(!holding && ['ColdWater','CubedIce','IceGlass','Chiller'].includes(name)){
      if(recipe.cold&&step<recipe.steps.length){flash(t('Follow the recipe before changing the cold drink.'));return;}
      busy=true;
      if(name==='Chiller'){
        sound.click();const from=cold.door.rotation.y,to=from>0?0:1.52;
        animate(.56,u=>{cold.door.rotation.y=from+(to-from)*u;if(u===1)busy=false;});
      }else cold.run(name,msg=>{busy=false;if(msg)flash(t(msg));},recipe.water);
      return;
    }
    if(!holding && phys?.has(name)){grab(name);return;}
    if (CARRY[name] && canCarry(name)) { carry(name); return; }
    flash(name === 'Cup' ? t('The cup waits on the drip tray.') : t('Not yet: {step}', { step: low(stageNow()?.text || 'Recipe complete') }));
  }

  /* ---- A stage runs its actions one after another ----------------------- */
  function startStage() { auto = stageNow().to; narrated = -1; }
  // Called every frame: start the next action (or its second half, with the tool now in
  // hand) as soon as the last one is over.
  function drive() {
    if (!auto || busy) return;
    const node = holding && k.nodes[holding];
    if (node && tweens.some((tw) => tw.obj === node)) return;       // still on its way to the hand
    const part = wanted();
    if (phys?.entry(part)?.broken) return;                          // its replacement is coming
    if (narrated !== step) { narrated = step; flash(say(recipe.steps[step].text), 0); glance(part); }
    act();
  }
  function act() {
    const stage=recipe.steps[step], {action}=stage;
    if(action==='ColdWater'||action==='CubedIce'){
      busy=true;
      cold.run(action,msg=>{busy=false;if(msg){auto=0;flash(t(msg));}else next();},recipe.water);
      return;
    }
    if(stage.id==='work'){
      busy=true;
      const total=action==='settle'?4:parseInt(recipe.time,10);
      let mark=-1;
      lab.run(action,()=>{busy=false;next();},part=>{
        const at=Math.floor(part*total*60);
        if(mark===at)return;mark=at;
        const hours=recipe.time.endsWith('h');
        flash(t(hours?'Hours':'Minutes')+' · '+Math.floor(at/60)+':'+String(at%60).padStart(2,'0')+' / '+recipe.time,0);
      });
      return;
    }
    if(stage.id==='dial'){setGrade(recipe.grade);next();return;}
    const id = recipe.steps[step].id;
    if (id === 'beans' && !holding) return pickUp('BeanJar');
    if (id === 'beans') return pourBeans();
    if ((id === 'pf-grinder' || id === 'pf-machine') && !holding) return pickUp('Portafilter');
    if (id === 'pf-grinder') return place('Portafilter', 'anc_grinder_pf', next);
    if (id === 'grind') return grind();
    if (id === 'pf-machine') return place('Portafilter', 'anc_espresso_group', next);
    if (id === 'brew') return brew();
    if (id === 'heat') return heat();
    if ((id === 'cup-grinder' || id === 'grounds') && !holding) return pickUp('DosingCup');
    if (id === 'cup-grinder') return place('DosingCup', k.nodes.anc_grinder_cup ? 'anc_grinder_cup' : 'anc_grinder_pf', next);
    if (id === 'grind-lab') return grind('DosingCup','custom');
    if (id === 'grind-cup') return grind('DosingCup');
    if (id === 'grounds') return tipGrounds();
    if (id === 'tare') return tare();
    if ((id === 'bloom' || id === 'pour') && !holding) return pickUp('Kettle');
    if (id === 'bloom') return kettlePour(0, 50, 3, bloomWait);
    if (id === 'pour') return kettlePour(50, 250, 5, drawdown);
    if (id === 'grind-coarse') return grind('DosingCup', 'coarse');
    if (id === 'grounds-press' && !holding) return pickUp('DosingCup');
    if (id === 'grounds-press') return tipIntoPress();
    if (id === 'water-press' && !holding) return pickUp('Kettle');
    if (id === 'water-press') return pressPour();
    if (id === 'steep') return steep();
    if (id === 'plunge') return plunge();
    if (id === 'serve' && !holding) return pickUp('FrenchPress');
    if (id === 'serve') return serve();
    if (id === 'moka-open') return mokaOpen();
    if (id === 'moka-water' && !holding) return pickUp('Kettle');
    if (id === 'moka-water') return mokaWater();
    if (id === 'moka-grounds' && !holding) return pickUp('DosingCup');
    if (id === 'moka-grounds') return mokaGrounds();
    if (id === 'moka-close') return mokaClose();
    if (id === 'moka-hob' && !holding) return pickUp('MokaPot');
    if (id === 'moka-hob') return mokaOnHob();
    if (id === 'hob-on') return hobOn();
    if (id === 'moka-serve' && !holding) return mokaOffHeat();
    if (id === 'moka-serve') return mokaServe();
  }

  // In hand: the object rides low and to the right of the view.
  const HAND = new THREE.Vector3(0.28, -0.3, -0.6);
  const handPos = HAND.clone(), handVelocity=new THREE.Vector3(), lastHand=new THREE.Vector3(), currentHand=new THREE.Vector3();
  // Keep the grip inside a narrow camera frustum and above the portrait
  // recipe card. Use the same endpoint for lifting, swaying and returning.
  const grip = new THREE.Vector3(), centreOffset=new THREE.Vector3(), rotatedOffset=new THREE.Vector3();
  let normalReach=0, nearReach=.27;
  function handTarget(tilt = 0) {
    const aspect = k.camera.aspect;
    const portrait = 1 - THREE.MathUtils.smoothstep(aspect, .68, 1);
    const halfHeight=-handPos.z*Math.tan(THREE.MathUtils.degToRad(k.camera.fov*.5));
    const halfWidth=halfHeight*aspect;
    const shift=portrait*tilt*Math.min(.16,.75*(phys?.entry(holding)?.radius??.1));
    grip.set(Math.min(handPos.x,.48*halfWidth)-shift,
      THREE.MathUtils.lerp(Math.max(handPos.y,-.68*halfHeight),-.008,portrait),handPos.z);
    // As the object moves closer, frame its centre instead of its origin
    // (often at the base). Rotating a long handle then keeps it in view.
    if(carrying){
      const close=1-THREE.MathUtils.smoothstep(-handPos.z,nearReach,normalReach);
      const inspect=manualGrip?Math.max(.48,close):close;
      grip.x*=1-inspect;
      grip.y*=1-inspect;
      rotatedOffset.copy(centreOffset).applyQuaternion(gripRotation);
      grip.addScaledVector(rotatedOffset,-inspect);
    }
    return grip;
  }
  function pickUp(name) {
    const n = k.nodes[name];
    holding = name;
    phys?.follow(name,true);thrownTools.delete(name);
    handPos.copy(HAND);normalReach=-HAND.z;
    clearGrip();
    n.getWorldPosition(lastHand);
    k.camera.attach(n);
    const e = phys?.entry(name);
    sound.pickup(e?.matName ?? CARRY[name], name, e?.radius);
    tween(n, { pos: handTarget().clone(), quat: new THREE.Quaternion() }, 0.35/handling(name));
    refresh();
  }
  function place(name, anchor, then) {
    const n = k.nodes[name], a = k.nodes[anchor];
    busy = true;
    k.scene.attach(n);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    a.getWorldPosition(pos); a.getWorldQuaternion(quat);
    holding = null;
    tween(n, { pos, quat }, 0.55, () => { a.parent.attach(n); sound.place(name === 'Portafilter' ? 'metal' : 'ceramic'); busy = false; then?.(); });
  }
  function pourBeans(then=next) {
    k.nodes.Kitchen_Grinder_HopperGlass.visible=true;
    const jar=k.nodes.BeanJar,home=start.get('BeanJar'),grinder=k.nodes.Grinder;
    busy=true;
    k.scene.attach(jar);
    const opening=grinder.localToWorld(new THREE.Vector3(0,.38,0));
    const frame=grinder.getWorldQuaternion(new THREE.Quaternion());
    const upright=opening.clone().add(new THREE.Vector3(-.16,.053,0).applyQuaternion(frame));
    const tilt=frame.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-2.35));
    const lip=new THREE.Vector3(.048,.168,0).applyQuaternion(tilt);
    const pour=opening.clone().add(new THREE.Vector3(0,.047,0)).sub(lip);
    k.fx.grind.setHopperOpen(true);
    tween(jar,{pos:upright,quat:frame},.34,()=>{
      k.fx.grind.setJarOpen(true);
      tween(jar,{pos:pour,quat:tilt},.42,()=>{
        sound.beans(.85);
        tween(jar,{pos:pour},.85,()=>{
          tween(jar,{pos:upright,quat:frame},.32,()=>{
            k.fx.grind.setJarOpen(false);k.fx.grind.setHopperOpen(false);
            holding=null;home.parent.attach(jar);
            tween(jar,{pos:home.pos,quat:home.quat},.4,()=>{busy=false;then();});
          });
        });
      });
    });
  }
  function press(button) {
    sound.click();
    const b = k.nodes[button]; if (!b || !start.has(button)) return;
    const rest = start.get(button).pos.clone();
    // push 5 mm away from the player, converted into the button's parent space
    const w = new THREE.Vector3(); b.getWorldPosition(w);
    const away = w.clone().sub(k.camera.position).setY(0).normalize().multiplyScalar(0.005).add(w);
    const inward = b.parent.worldToLocal(away);
    tween(b, { pos: inward }, 0.12, () => tween(b, { pos: rest }, 0.18));
  }
  function grind(into = 'Portafilter', size) {
    if(!k.nodes.Kitchen_Grinder_HopperGlass.visible){
      flash(t('Replacing the broken hopper and adding fresh beans…'));
      k.fx.grind.refillJar();
      return pourBeans(()=>grind(into,size));
    }
    busy = true;
    press('Grinder_Button');
    const secs = 4;
    const cup = into === 'DosingCup';
    const grams=recipe.grams??(size==='coarse'?30:cup?15:18);
    effect('grind', secs, into, grams);
    sound.grinder(true);
    later(() => sound.grinder(false), secs * 1000);
    flash(t('Grinding {g} g · {grade}…',{g:grams,grade:low(GRADES[Number(dial.value)-1])}));
    later(() => { busy = false; next(); }, secs * 1000);
  }
  function brew() {
    busy = true;
    press('Espresso_Button');
    const secs = 6;                                     // the game's shot runs fast; the recipe says 27 s
    effect('brew', secs);
    sound.pump(true);
    flash(t('Pulling the shot…'));
    const c = k.nodes.Cup_Coffee;
    if (hasLiquids()) fillTo('Cup_Coffee', 0.85, secs, 0.6);
    // The liquid is wider at the top than at the bottom of the cup: narrow it as it
    // flattens (0.86 = bottom/top radius) so a low fill never pokes through the cup wall.
    else if (c) { c.visible = true; c.scale.set(0.86, 0.02, 0.86); tween(c, { scale: new THREE.Vector3(1, 1, 1) }, secs); }
    later(() => { sound.pump(false); effect('steam', true); busy = false; next(); }, secs * 1000);
  }

  /* ---- Pour over -------------------------------------------------------- */
  // The kettle heats while the next actions go on.
  function heat() {
    effect('steam', true, 'Kettle');
    sound.click();
    sound.kettle(true);
    later(() => { sound.kettle(false); effect('steam', false); }, 3000);
    next();
  }
  // Something held is tipped over the dripper, then goes back to where it was.
  function overDripper(up) {
    const d = new THREE.Vector3(); k.nodes.V60_Dripper.getWorldPosition(d);
    return d.add(new THREE.Vector3(0, up, 0));
  }
  function goHome(name, then) {
    const n = k.nodes[name], home = start.get(name);
    holding = null;
    home.parent.attach(n);
    tween(n, { pos: home.pos, quat: home.quat }, 0.5, then);
  }
  function tipGrounds() {
    const cup = k.nodes.DosingCup;
    k.fx.grind.transfer('V60_Dripper',true);
    busy = true;
    k.scene.attach(cup);
    // At this tilt the lower lip is 51 mm right and 49 mm below the pivot.
    // Give the coffee a short free fall above the filter, clear of its wall.
    const pos = overDripper(.18).add(new THREE.Vector3(-.051, 0, 0));
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -2.0));
    tween(cup, { pos, quat: tilt }, 0.45, () => {
      k.fx.grind.transfer('V60_Dripper');
      later(() => goHome('DosingCup', () => { busy = false; next(); }), 800);
    });
  }
  // The scale shows grams and the brew time; render.js draws them (fx.scale).
  const scaleShow = { on: false, g: 0, s: 0 };
  function scaleDraw() {
    const lcd = k.fx?.scale;
    if (!lcd) return;
    lcd.setPower?.(scaleShow.on);
    if (!scaleShow.on) return;
    lcd.setWeight?.(Math.round(scaleShow.g * 10) / 10);
    lcd.setTime?.(Math.floor(scaleShow.s), true);
  }
  function scaleSet(g, s) { scaleShow.g = g; scaleShow.s = s; scaleDraw(); }
  function tare() {
    scaleShow.on = true;
    sound.beep();
    scaleSet(0, 0);
    flash(t('Scale at 0.0 g.'));
    next();
  }
  // Count a number up over a few seconds of game time (the real brew takes minutes).
  const counters = [];
  function countTo(key, from, to, secs) { counters.push({ key, from, to, t: 0, secs }); }
  function stepCounters(dt) {
    const changed = counters.length > 0;
    for (let i = counters.length - 1; i >= 0; i--) {
      const c = counters[i];
      c.t = Math.min(1, c.t + dt / c.secs);
      scaleShow[c.key] = c.from + (c.to - c.from) * c.t;
      if (c.t === 1) counters.splice(i, 1);
    }
    if (scaleShow.on && changed) scaleDraw();
  }
  // Where the kettle is held to pour: beside the V60 on the side away from the
  // grinder, the spout turned toward the cone and tipped ~40° down, its tip a few
  // centimetres above the rim (so the stream and the cone both stay in view).
  // The pourer stays on the side of the target where it lives, so it never swings across
  // the counter; `tip` is the forward tilt in radians.
  // Where a point (the spout) sits in a holder's own space, through any parts in between.
  function inHolder(o, holder) {
    const m = new THREE.Matrix4();
    for (; o && o !== holder; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); }
    return o === holder ? new THREE.Vector3().applyMatrix4(m) : null;
  }
  function pourPose(over = 'V60_Dripper', holder = 'Kettle', spoutName = 'anc_pour_spout', tip = 0.7, above = 0.05) {
    const kettle = k.nodes[holder], spout = k.nodes[spoutName];
    const box = new THREE.Box3().setFromObject(k.nodes[over]);
    const target = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + above, (box.min.z + box.max.z) / 2);
    let lip = spout ? inHolder(spout, kettle) : null;
    if (!lip) lip = new THREE.Vector3(0, 0.16, 0.13);
    const aim = Math.atan2(lip.x, lip.z);                       // the spout's heading in the pourer
    const home = start.get(holder)?.pos.x ?? kettle.position.x;
    const side = home > target.x ? 1 : -1;
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, side * -Math.PI / 2 - aim, 0, 'YXZ'));
    const pos = target.sub(lip.clone().multiply(kettle.scale).applyQuaternion(quat));
    return { pos, quat };
  }
  // The kettle goes to its pouring pose over the V60, pours, and comes back to the hand.
  function kettlePour(fromG, toG, secs, then) {
    const kettle = k.nodes.Kettle, slurry = k.nodes.V60_Slurry;
    busy = true;
    k.scene.attach(kettle);
    const { pos, quat } = pourPose();
    tween(kettle, { pos, quat }, 0.6, () => {
      effect('pour', secs, { from: 'anc_pour_spout', kind: 'water', flow: 1 });
      pourSound(secs, 'water');
      flash(t(toG === 50 ? 'Pouring 50 g to bloom…' : 'Pouring in slow circles…'));
      countTo('s', scaleShow.s, scaleShow.s + (toG === 50 ? 10 : 70), secs);
      k.fx.pour.onLanding(()=>{
        countTo('g',fromG,toG,secs);
        if(!slurry)return;
        if (!slurry.visible) { slurry.visible = true; slurry.scale.set(0.6, 0.05, 0.6); }
        const f = toG / 250;                      // the cone fills with the water
        tween(slurry, { scale: new THREE.Vector3(0.6 + 0.4 * f, f, 0.6 + 0.4 * f) }, secs);
      });
      later(() => {
        k.camera.attach(kettle);
        tween(kettle, { pos: handTarget().clone(), quat: new THREE.Quaternion() }, 0.45, () => then());
      }, secs * 1000 + 300);
    });
  }
  function bloomWait() {
    flash(t('Blooming: the coffee lets out its gas…'));
    countTo('s', scaleShow.s, 30, 3);
    later(() => { busy = false; next(); }, 3000);
  }
  function drawdown() {
    const slurry = k.nodes.V60_Slurry, server = k.nodes.Server_Coffee;
    goHome('Kettle');
    flash(t('Drawdown: the coffee drips into the server…'));
    const secs = 5;
    effect('drip', secs);
    sound.drips(true);
    countTo('s', scaleShow.s, 180, secs);
    if (slurry) tween(slurry, { scale: new THREE.Vector3(0.62, 0.08, 0.62) }, secs);
    if (hasLiquids()) fillTo('Server_Coffee', 0.8, secs, 0.15);
    else if (server) { server.visible = true; server.scale.set(1, 0.02, 1); tween(server, { scale: new THREE.Vector3(1, 1, 1) }, secs); }
    later(() => { sound.drips(false); effect('steam', true, 'V60_Server'); busy = false; next(); }, secs * 1000);
  }

  /* ---- French press ----------------------------------------------------- */
  // The plunger and lid come off before the grounds go in, and stand on the counter
  // behind the press until the steep.
  function plungerOff(then) {
    const pl = k.nodes.FrenchPress_Plunger, press = k.nodes.FrenchPress;
    if (!pl || pl.parent !== press) { then(); return; }
    k.scene.attach(pl);
    const up = pl.position.clone().add(new THREE.Vector3(0, 0.22, 0));
    const base = new THREE.Vector3(); press.getWorldPosition(base);
    tween(pl, { pos: up }, 0.4, () => {
      const box = new THREE.Box3().setFromObject(pl);
      const drop = pl.position.y - box.min.y;               // origin height above its lowest point
      // behind and to the right: clear of the kettle (it pours from the left) and of the view
      const spot = new THREE.Vector3(base.x + 0.06, base.y + drop + 0.002, base.z - 0.12);
      tween(pl, { pos: spot }, 0.5, () => { sound.place('metal'); then(); });
    });
  }
  function plungerOn(then) {
    const pl = k.nodes.FrenchPress_Plunger, press = k.nodes.FrenchPress, home = start.get('FrenchPress_Plunger');
    if (!pl || !home) { then(); return; }
    press.attach(pl);
    const above = home.pos.clone().add(new THREE.Vector3(0, 0.22, 0));
    tween(pl, { pos: above, quat: home.quat }, 0.5, () => tween(pl, { pos: home.pos }, 0.45, () => { sound.place('glass'); then(); }));
  }
  function tipIntoPress() {
    const cup = k.nodes.DosingCup;
    k.fx.grind.transfer('FrenchPress',true);
    busy = true;
    // The cup stays in hand while the lid comes off.
    plungerOff(() => {
      k.scene.attach(cup);
      const top = new THREE.Box3().setFromObject(k.nodes.FrenchPress);
      const pos = new THREE.Vector3((top.min.x + top.max.x) / 2 - .051, top.max.y + .09, (top.min.z + top.max.z) / 2);
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -2.0));
      tween(cup, { pos, quat: tilt }, 0.45, () => {
        sound.beans(0.6);
        k.fx.grind.transfer('FrenchPress');
        later(() => goHome('DosingCup', () => { busy = false; next(); }), 800);
      });
    });
  }
  function pressPour() {
    const kettle = k.nodes.Kettle, secs = 5;
    busy = true;
    k.scene.attach(kettle);
    const { pos, quat } = pourPose('FrenchPress', 'Kettle', 'anc_pour_spout', 0.7, 0.06);
    tween(kettle, { pos, quat }, 0.6, () => {
      effect('pour', secs, { from: 'anc_pour_spout', to: 'FrenchPress_Coffee', kind: 'water', flow: 1 });
      pourSound(secs, 'water');
      flash(t('Pouring 500 g of water…'));
      k.fx.pour.onLanding(()=>fillTo('FrenchPress_Coffee', 0.9, secs, 0.05));
      later(() => goHome('Kettle', () => { busy = false; next(); }), secs * 1000 + 300);
    });
  }
  let ticking = 0;
  function steep() {
    busy = true;
    plungerOn(() => {
      const secs = 4;
      let left = 240;
      flash(t('Steeping: {time}', { time: '4:00' }), 0);
      const tick = ticking = setInterval(() => {
        left = Math.max(0, left - 240 / (secs * 4));
        flash(t('Steeping: {time}', { time: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` }), 0);
      }, 250);
      later(() => { clearInterval(tick); busy = false; next(); flash(t('Four minutes: time to press.')); }, secs * 1000);
    });
  }
  function plunge() {
    const pl = k.nodes.FrenchPress_Plunger, down = k.nodes.anc_press_down;
    busy = true;
    const secs = 2.5;
    sound.plunger(secs);
    flash(t('Pressing slowly…'));
    const to = down ? pl.parent.worldToLocal(down.getWorldPosition(new THREE.Vector3())) : pl.position.clone().add(new THREE.Vector3(0, -0.12, 0));
    k.fx?.liquid?.splash?.('FrenchPress_Coffee', 0.4);
    tween(pl, { pos: to }, secs, () => { busy = false; next(); });
  }
  function serve() {
    const press = k.nodes.FrenchPress, secs = 4;
    busy = true;
    k.scene.attach(press);
    const { pos, quat } = pourPose('Mug', 'FrenchPress', 'anc_press_spout', 1.15, 0.05);
    tween(press, { pos, quat }, 0.7, () => {
      effect('pour', secs, { from: 'anc_press_spout', to: 'Mug_Coffee', kind: 'coffee', flow: 0.8 });
      pourSound(secs, 'coffee');
      flash(t('Pouring the coffee…'));
      fillTo('FrenchPress_Coffee', 0.4, secs);
      k.fx.pour.onLanding(()=>fillTo('Mug_Coffee', 0.85, secs, 0.2));
      later(() => goHome('FrenchPress', () => { sound.place('glass'); effect('steam', true, 'Mug'); busy = false; next(); }), secs * 1000 + 300);
    });
  }

  /* ---- Moka pot --------------------------------------------------------- */
  // The top unscrews a turn and a half and stands behind the pot; the funnel lifts out
  // and stands beside it. Both go back the same way. On the hob the lid opens so you can
  // watch the coffee come up the chimney (render.js draws it: fx.moka, and the ring: fx.hob).
  const SCREW = Math.PI * 1.5, THREAD = 0.008, LID_OPEN = THREE.MathUtils.degToRad(100);
  const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
  const spin = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
  // Stand a part on the counter at an anchor, lifted so its lowest point touches it.
  function standAt(name, anchor, then) {
    const n = k.nodes[name], a = k.nodes[anchor];
    k.scene.attach(n);
    const pos = a.getWorldPosition(new THREE.Vector3()), quat = n.quaternion.clone();
    const p0 = n.position.clone();
    n.position.set(0, 0, 0); n.updateMatrixWorld(true);
    const drop = -new THREE.Box3().setFromObject(n).min.y;     // origin above its lowest point
    n.position.copy(p0); n.updateMatrixWorld(true);
    pos.y += Math.max(0, drop) + 0.001;
    const lift = n.position.clone().add(new THREE.Vector3(0, 0.08, 0));
    tween(n, { pos: lift }, 0.3, () => tween(n, { pos, quat }, 0.5, then));
  }
  function setHob(on) {
    const h = k.fx?.hob;
    if (h) (h.setOn || h.set)?.call(h, on);
    sound.hob(on);
  }
  function mokaOpen() {
    const top = k.nodes.MokaPot_Top;
    busy = true;
    flash(t('Unscrewing the top…'));
    sound.unscrew(0.8);
    const q0 = top.quaternion.clone(), y0 = top.position.y;
    animate(0.8, (t) => { top.quaternion.copy(q0).multiply(spin(UP, SCREW * t)); top.position.y = y0 + THREAD * t; });
    later(() => standAt('MokaPot_Top', 'anc_moka_top_aside', () => {
      sound.place('metal');
      standAt('MokaPot_Funnel', 'anc_moka_funnel_aside', () => { sound.place('metal'); busy = false; next(); });
    }), 850);
  }
  function mokaWater() {
    const kettle = k.nodes.Kettle, secs = 4;
    busy = true;
    k.scene.attach(kettle);
    const { pos, quat } = pourPose('MokaPot', 'Kettle', 'anc_pour_spout', 0.7, 0.05);
    tween(kettle, { pos, quat }, 0.6, () => {
      effect('pour', secs, { from: 'anc_pour_spout', to: 'MokaPot_Water', kind: 'water', flow: 0.7 });
      pourSound(secs, 'water');
      flash(t('Filling the base to just below the valve…'));
      k.fx.pour.onLanding(()=>fillTo('MokaPot_Water', 0.85, secs, 0.05));
      later(() => goHome('Kettle', () => { busy = false; next(); }), secs * 1000 + 300);
    });
  }
  function mokaGrounds() {
    const cup = k.nodes.DosingCup, funnel = k.nodes.MokaPot_Funnel;
    k.fx.grind.transfer('MokaPot_Funnel',true);
    busy = true;
    k.scene.attach(cup);
    const box = new THREE.Box3().setFromObject(funnel);
    const pos = new THREE.Vector3((box.min.x + box.max.x) / 2 - .051, box.max.y + .09, (box.min.z + box.max.z) / 2);
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -2.0));
    tween(cup, { pos, quat: tilt }, 0.45, () => {
      sound.beans(0.6);
      flash(t('Filling the funnel, level, without pressing…'));
      k.fx.grind.transfer('MokaPot_Funnel');
      later(() => goHome('DosingCup', () => {
        // the full funnel goes back into the base
        const f = start.get('MokaPot_Funnel');
        f.parent.attach(funnel);
        const above = f.pos.clone().add(new THREE.Vector3(0, 0.1, 0));
        tween(funnel, { pos: above, quat: f.quat }, 0.5, () => tween(funnel, { pos: f.pos }, 0.35, () => { sound.place('metal'); busy = false; next(); }));
      }), 800);
    });
  }
  function mokaClose() {
    const top = k.nodes.MokaPot_Top, home = start.get('MokaPot_Top');
    busy = true;
    home.parent.attach(top);
    const turned = home.quat.clone().multiply(spin(UP, SCREW));
    const seat = home.pos.clone().add(new THREE.Vector3(0, THREAD, 0));
    flash(t('Screwing the top on, hand-tight…'));
    tween(top, { pos: seat.clone().add(new THREE.Vector3(0, 0.08, 0)), quat: turned }, 0.5, () => tween(top, { pos: seat }, 0.3, () => {
      sound.unscrew(0.8);
      animate(0.8, (t) => { top.quaternion.copy(home.quat).multiply(spin(UP, SCREW * (1 - t))); top.position.y = home.pos.y + THREAD * (1 - t); });
      later(() => { busy = false; next(); }, 850);
    }));
  }
  function mokaOnHob() {
    const pot = k.nodes.MokaPot, slot = k.nodes.anc_hob_slot;
    busy = true;
    k.scene.attach(pot);
    holding = null;
    const pos = slot.getWorldPosition(new THREE.Vector3());
    // Handle pointing away from you: the lid hinges on the handle side, so it opens away
    // and you look into the top from the spout side as the coffee comes up.
    const away = pos.clone().sub(k.camera.position).setY(0).normalize();
    const quat = spin(UP, Math.atan2(-away.z, away.x));      // the moka's handle is its local +x
    tween(pot, { pos: pos.clone().add(new THREE.Vector3(0, 0.06, 0)), quat }, 0.5, () =>
      tween(pot, { pos }, 0.3, () => { slot.parent.attach(pot); sound.place('metal'); busy = false; next(); }));
  }
  // The water boils, the pressure pushes it up through the coffee: dark first, then
  // blonde, then the gurgle that says it is done. The game runs it in seconds.
  function hobOn() {
    busy = true;
    press('Hob_Button');
    setHob(true);
    flash(t('Heating: the water boils and pushes up through the coffee…'), 0);
    const lid = k.nodes.MokaPot_Lid, lidHome = start.get('MokaPot_Lid');
    if (lid && lidHome) tween(lid, { quat: lidHome.quat.clone().multiply(spin(FWD, -LID_OPEN)) }, 0.6);
    const rise = 7;
    later(() => {
      k.fx?.moka?.start?.();
      sound.moka('flow');
      flash(t('The coffee comes up the chimney…'), 0);
      fillTo('MokaPot_Coffee', 0.8, rise, 0.1);
      fillTo('MokaPot_Water', 0.12, rise);
      later(() => {
        k.fx?.moka?.setPhase?.('blonde');
        flash(t('It turns blonde: nearly done…'), 0);
        later(() => {
          k.fx?.moka?.setPhase?.('sputter');            // it lets off steam too
          sound.moka('sputter');
          busy = false; next();
          flash(t('It gurgles: take it off the heat now.'), 0);
        }, rise * 300);
      }, rise * 700);
    }, 1800);
  }
  function mokaOffHeat() {
    k.fx?.moka?.stop?.();
    effect('steam', false);
    sound.moka('off');
    setHob(false);
    const lid = k.nodes.MokaPot_Lid, lidHome = start.get('MokaPot_Lid');
    if (lid && lidHome) tween(lid, { quat: lidHome.quat }, 0.4);
    flash(t('Off the heat. Pour it into the mug.'));
    pickUp('MokaPot');
  }
  function mokaServe() {
    const pot = k.nodes.MokaPot, secs = 4;
    busy = true;
    k.scene.attach(pot);
    const { pos, quat } = pourPose('Mug', 'MokaPot', 'anc_moka_spout', 1.2, 0.05);
    tween(pot, { pos, quat }, 0.7, () => {
      effect('pour', secs, { from: 'anc_moka_spout', to: 'Mug_Coffee', kind: 'coffee', flow: 0.6 });
      pourSound(secs, 'coffee');
      flash(t('Pouring the coffee…'));
      fillTo('MokaPot_Coffee', 0.05, secs);
      k.fx.pour.onLanding(()=>fillTo('Mug_Coffee', 0.6, secs, 0.2));
      later(() => goHome('MokaPot', () => { sound.place('metal'); effect('steam', true, 'Mug'); busy = false; next(); }), secs * 1000 + 300);
    });
  }

  /* ---- Liquids ---------------------------------------------------------- */
  const hasLiquids = () => !!k.fx?.liquid?.setFill;
  // Raise or lower a liquid over a few seconds; a splash pushes the surface as it lands.
  function fillTo(name, to, secs, splash = 0) {
    const L = k.fx?.liquid;
    if (!L?.setFill || !k.nodes[name]) return;
    const from = L.getFill?.(name) ?? 0;
    animate(secs, (t) => L.setFill(name, from + (to - from) * t));
    if (splash) L.splash?.(name, splash);
  }
  function pourSound(secs, kind) {
    sound.pour(true, kind);
    animate(secs, (t) => sound.pourFill(t));
    later(() => sound.pour(false), secs * 1000);
  }

  /* ---- Carrying things for their own sake -------------------------------- */
  // The cup and the mug can be carried once they hold coffee; the bottles any time.
  function canCarry(name) {
    if (busy || auto || (holding && !carrying) || !start.has(name) || phys?.entry(name)?.broken) return false;
    if (name === 'Cup') return hasLiquids() && (k.fx.liquid.getFill?.('Cup_Coffee') ?? 0) > 0.05;
    if (name === 'Mug') return wanted() !== 'Mug' && (!hasLiquids() || (k.fx.liquid.getFill?.('Mug_Coffee') ?? 0) > 0.05);
    return true;
  }
  function carry(name) {
    carrying = true;
    pickUp(name);
    flash(t('Move and look around: the liquid sways. Hold R or the right button to tilt it. Click to put it back.'), 5000);
  }
  function putBack() {
    const name = holding, home = start.get(name);
    if (!home) return;
    busy = true;
    carrying = false;
    tilting = false;
    holding = null;
    home.parent.attach(k.nodes[name]);
    tween(k.nodes[name], { pos: home.pos, quat: home.quat }, 0.5, () => { sound.place(CARRY[name]); busy = false; refresh(); });
  }
  // What is in hand trails the view a little and can be tipped, so its liquid moves.
  let tilting = false, tiltAmt = 0;
  const sway = { yaw: 0, pitch: 0, vx: 0, vy: 0 };
  // Rotate about the camera axes while inspecting an item. The neutral pose
  // remains available for one-click upright placement.
  const gripRotation=new THREE.Quaternion(), turn=new THREE.Quaternion();
  const targetRotation=new THREE.Quaternion(), handAngles=new THREE.Euler();
  const worldGrip=new THREE.Vector3(), eye=new THREE.Vector3(), worldRotation=new THREE.Quaternion();
  const gripLinear=new THREE.Vector3(), gripSpin=new THREE.Vector3();
  const lastRotation=new THREE.Quaternion(), deltaRotation=new THREE.Quaternion();
  let reachGoal=0, trackingGrip=false, manualGrip=false;
  const handGoal={pos:new THREE.Vector3(),quat:new THREE.Quaternion(),set:false}, cameraRotation=new THREE.Quaternion();
  function clearGrip(){
    handGoal.set=false;
    gripRotation.identity();
    gripLinear.set(0,0,0); gripSpin.set(0,0,0);
    trackingGrip=manualGrip=false;
    reachGoal=normalReach || -handPos.z;
    sway.yaw=sway.pitch=sway.vx=sway.vy=0;
    tiltAmt=0;
  }
  function turnGrip(x,y,roll=0){
    turn.setFromEuler(handAngles.set(y,x,roll,'YXZ'));
    gripRotation.premultiply(turn).normalize();
    manualGrip=true;
  }
  function changeReach(amount){
    reachGoal=THREE.MathUtils.clamp(reachGoal+amount,nearReach,Math.max(1.26,normalReach+.35));
  }
  function stepHand(dt) {
    const n=holding && k.nodes[holding];
    tiltAmt+=((tilting && carrying?1:0)-tiltAmt)*(1-Math.exp(-dt*7));
    if(!n || n.parent!==k.camera || !phys?.has(holding))return;
    const lifting=tweens.some(t=>t.obj===n);
    if(!lifting){
      // The hand has its own pose: what is drawn may lag behind it when the
      // object in it is stopped by something (physics.js hold).
      if(!handGoal.set){handGoal.pos.copy(n.position);handGoal.quat.copy(n.quaternion);handGoal.set=true;}
      const weight=handling(holding);
      const smooth=1-Math.exp(-dt*10*weight);
      sway.yaw+=(sway.vx-sway.yaw)*smooth;
      sway.pitch+=(sway.vy-sway.pitch)*smooth;
      sway.vx*=Math.exp(-dt*11);sway.vy*=Math.exp(-dt*11);
      handPos.z+=(-reachGoal-handPos.z)*(1-Math.exp(-dt*13*weight));
      targetRotation.setFromEuler(handAngles.set(
        THREE.MathUtils.clamp(sway.pitch*.6,-.35,.35),0,
        THREE.MathUtils.clamp(sway.yaw*.8,-.45,.45)-tiltAmt*1.55,'XYZ')).multiply(gripRotation);
      handGoal.quat.slerp(targetRotation,1-Math.exp(-dt*33*weight));
      const pos=handTarget(tiltAmt);
      pos.x-=THREE.MathUtils.clamp(sway.yaw*.045/weight,-.055,.055);
      pos.y+=.04*tiltAmt;
      handGoal.pos.lerp(pos,1-Math.exp(-dt*30*weight));
    }else handGoal.set=false;
    // Only the fixed kitchen limits reach. Loose things in the way are pushed by
    // the object itself, which collides while in hand (not during a scripted move).
    k.camera.getWorldPosition(eye);
    if(lifting){n.getWorldPosition(worldGrip);n.getWorldQuaternion(worldRotation);}
    else{
      worldGrip.copy(handGoal.pos).applyMatrix4(k.camera.matrixWorld);
      worldRotation.copy(k.camera.getWorldQuaternion(cameraRotation)).multiply(handGoal.quat);
    }
    phys.limitGrip(holding,eye,worldGrip,worldRotation);
    if(lifting || !phys.hold(holding,worldGrip,worldRotation)){
      n.position.copy(worldGrip);k.camera.worldToLocal(n.position);
      if(!lifting)n.quaternion.copy(handGoal.quat);
    }
    if(dt>0 && !lifting && trackingGrip){
      const smooth=1-Math.exp(-dt*20);
      currentHand.subVectors(worldGrip,lastHand).multiplyScalar(1/dt).clampLength(0,5);
      gripLinear.lerp(currentHand,smooth);
      deltaRotation.copy(lastRotation).invert().premultiply(worldRotation).normalize();
      const sign=deltaRotation.w<0?-1:1;
      const axis=currentHand.set(deltaRotation.x,deltaRotation.y,deltaRotation.z);
      const angle=2*Math.atan2(axis.length(),Math.abs(deltaRotation.w));
      gripSpin.lerp(axis.normalize().multiplyScalar(sign*angle/dt).clampLength(0,14),smooth);
    }
    if(carrying && dt>0){
      handVelocity.subVectors(worldGrip,lastHand).multiplyScalar(1/dt).clampLength(0,8);
      k.fx.shatter?.tip?.(holding,dt,handVelocity);
    }
    trackingGrip=!lifting;
    lastHand.copy(worldGrip);lastRotation.copy(worldRotation);
  }

  /* ---- Loose things: pick up, set down, throw (physics.js) --------------- */
  // Anything loose can be picked up when the hands are free. Bigger things ride further out.
  function handling(name){
    const kg=phys?.entry(name)?.mass ?? .3;
    return THREE.MathUtils.clamp(1.24/Math.sqrt(1+kg*1.32),.27,1.04);
  }
  function grab(name) {
    if (busy || auto || holding || !phys) return;
    const n = k.nodes[name], e = phys.entry(name);
    if(!e || e.broken || !n)return;
    thrownTools.delete(name);
    carrying = true;
    holding = name;
    phys.follow(name,true);
    k.camera.attach(n);
    const bounds=new THREE.Box3().setFromArray(e.pts);
    bounds.getCenter(centreOffset);
    const v=Math.tan(THREE.MathUtils.degToRad(k.camera.fov*.5))*Math.min(1,k.camera.aspect);
    const size=bounds.getSize(new THREE.Vector3()).length()*.5;
    nearReach=Math.max(.27,size*Math.hypot(1,1/v)*1.06);
    normalReach=Math.max(.55,.36+e.radius*1.7,nearReach+.12);
    handPos.set(.24,-.27,-normalReach);
    clearGrip();
    n.getWorldPosition(lastHand);
    sound.pickup(e.matName, name, e.radius);
    tween(n, { pos: handTarget().clone(), quat: new THREE.Quaternion() }, .30/handling(name));
    const touchControls=matchMedia('(pointer: coarse)').matches;
    if(name==='Kitchen_CinnamonJar'){
      flash(t(touchControls?'Tilt the jar over coffee with two fingers to sprinkle cinnamon.':'Hold R or the right mouse button over coffee to sprinkle cinnamon.'),4800);
      refresh();return;
    }
    flash(t(touchControls ? 'Tap to place · Hold to throw · Pinch to move · Twist or drag with two fingers to rotate'
      : 'Click to place · Hold E to throw · Wheel for distance · F + mouse to rotate · X to reset'), 4500);
    refresh();
  }
  function cancelGripTween(node){
    for(let i=tweens.length-1;i>=0;i--)if(tweens[i].obj===node)tweens.splice(i,1);
  }
  function detach(name){
    cancelGripTween(k.nodes[name]);
    holding=null;carrying=false;tilting=false;tiltAmt=0;
    k.scene.attach(k.nodes[name]);
  }
  function unclippedRelease(name){
    const node=k.nodes[name];
    node.getWorldQuaternion(worldRotation);
    if(tweens.some(t=>t.obj===node)){
      // A quick flick during pickup starts at the hand, not inside the shelf.
      worldGrip.copy(handTarget()).applyMatrix4(k.camera.matrixWorld);
    }else node.getWorldPosition(worldGrip);
    const point=phys.releasePoint(name,k.camera.getWorldPosition(eye),worldGrip,worldRotation);
    if(!point){flash(t('Give the object more room before letting go.'),1800);return false;}
    detach(name);
    node.position.copy(point);
    return true;
  }
  function setDown() {
    const name=holding,n=k.nodes[name],e=phys.entry(name);
    if(!e || busy)return;
    const dir=k.camera.getWorldDirection(new THREE.Vector3());
    const rotation=manualGrip ? n.getWorldQuaternion(new THREE.Quaternion()) : null;
    const targetPose=phys.placement(name,k.camera.getWorldPosition(eye),dir,REACH,rotation);
    if(targetPose?.blocked){
      flash(t('No room here. Aim at a clear spot.'),1800);
      return;
    }
    if(!targetPose){
      if(!unclippedRelease(name))return;
      phys.release(name,gripLinear,gripSpin);
      refresh();return;
    }
    detach(name);
    busy=true;
    tween(n,{pos:targetPose.pos,quat:targetPose.rot},.35,()=>{
      busy=false;
      if(!phys.place(name)){
        // The target became occupied during the animation.
        grab(name);
        flash(t('That spot is occupied.'),1800);
        return;
      }
      sound.hit(e.mat.sound,.3);
      refresh();
    });
  }
  function throwHeld(power) {
    const name=holding;
    if(!name || busy || auto || !phys?.has(name) || !unclippedRelease(name))return;
    const weight=handling(name);
    const vel=k.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.4+power*10);
    vel.y+=.5+power*1.2;
    vel.multiplyScalar(weight).addScaledVector(gripLinear,.83);
    const spin=gripSpin.clone();
    // An off-centre grip contributes torque even on a straight push.
    spin.addScaledVector(new THREE.Vector3(1,.22,-.18).applyQuaternion(k.camera.quaternion),
      (.32+power*2.3)*weight);
    phys.release(name,vel,spin);
    if(!phys.isProp(name))thrownTools.add(name);
    refresh();
  }
  const power = () => THREE.MathUtils.clamp((performance.now() - charge.t0 - 150) / 1100, 0.06, 1);
  function startCharge(from) {
    if (!holding || busy || auto || !phys?.has(holding)) return false;
    charge.on = true; charge.t0 = performance.now(); charge.from = from;
    return true;
  }
  // Released: a long press throws, a short one is an ordinary click.
  function endCharge() {
    if (!charge.on) return false;
    charge.on = false;
    if (performance.now() - charge.t0 < 220) return false;
    throwHeld(power());
    return true;
  }
  // A recipe tool that broke comes back whole to its place; loose props stay broken until the next recipe.
  function broke(name) {
    if(name==='Grinder_Hopper'){
      flash(t('The glass hopper broke. A replacement will be fitted before grinding.'),3800);
      return;
    }
    if (phys.isProp(name)) return;
    const liquid = { Cup: 'Cup_Coffee', Mug: 'Mug_Coffee' }[name];
    if (liquid && hasLiquids()) k.fx.liquid.setFill(liquid, 0);
    flash(t('The {thing} broke. A new one is back in its place.', { thing: labelOf(name).toLowerCase() }), 3500);
    clearTimeout(replacements.get(name));
    replacements.set(name,setTimeout(() => {
      replacements.delete(name);
      if (running && phys.entry(name)?.broken) restoreTool(name);
    }, 2200));
  }
  function restoreTool(name) {
    const n = k.nodes[name], home = start.get(name);
    if (!n || !home) return;
    thrownTools.delete(name);
    home.parent.attach(n);
    n.position.copy(home.pos); n.quaternion.copy(home.quat); n.visible = true;
    phys.revive(name, 'follow');
    if(name==='BeanJar')k.fx.grind.refillJar();
    sound.place(CARRY[name] || 'ceramic');
  }
  // A thrown cup or mug that the recipe still needs slides back to its place once it stops.
  function settled(name) {
    if (!thrownTools.has(name)) return;
    if ((name === 'Cup' || name === 'Mug') && step < recipe.steps.length) setTimeout(() => goBack(name), 900);
  }
  function goBack(name) {
    if (holding === name || !thrownTools.has(name) || phys.entry(name)?.broken) return;
    const n = k.nodes[name], home = start.get(name);
    thrownTools.delete(name);
    phys.follow(name);
    home.parent.attach(n);
    tween(n, { pos: home.pos, quat: home.quat }, 0.8, () => sound.place(CARRY[name]));
  }

  /* ---- Steps and the recipe card ---------------------------------------- */
  let ended = null, againText = 'Brew again';          // the line of a finished brew, and the button under it
  function labelAgain(paid) { againText = paid ? 'Next order' : 'Brew again'; again.textContent = t(againText); }
  function next() {
    step += 1;
    if (auto && step >= auto) { auto = 0; flash('', 0); }
    refresh();
    if (step >= recipe.steps.length) {
      // A paid order says what it paid; a practice brew keeps the recipe's own line.
      const paid = cafe.served();
      ended = paid ?? (() => say(recipe.done));
      flash(ended(), 0);
      labelAgain(paid);
      again.hidden = false;
    }
  }

  /* ---- The café: orders, rigs (idle/cafe.js) ----------------------------- */
  // A rig does a method's prep: the recipe keeps only the steps in `keep`, and `setup`
  // leaves the kitchen as those skipped steps would have.
  const RIGS = {
    espresso: {
      keep: ['brew'],
      text: 'Press the brew button. The rig has ground, dosed and locked the portafilter.',
      setup() {
        const pf = k.nodes.Portafilter, group = k.nodes.anc_espresso_group;
        k.scene.attach(pf);
        group.getWorldPosition(pf.position); group.getWorldQuaternion(pf.quaternion);
        group.parent.attach(pf);
      },
    },
    pourover: {
      keep: ['pour'],
      text: 'Take the kettle and pour up to 250 g. The rig has ground, dosed and bloomed the coffee.',
      setup() {
        k.fx.grind.fill('V60_Dripper', 15);
        const slurry = k.nodes.V60_Slurry;
        if (slurry) { slurry.visible = true; slurry.scale.set(0.68, 0.2, 0.68); }     // as after the 50 g bloom
        scaleShow.on = true;
        scaleSet(50, 30);
      },
    },
    frenchpress: {
      keep: ['serve'],
      text: 'Pour the coffee into the mug. The rig has brewed and pressed it.',
      setup() {
        const pl = k.nodes.FrenchPress_Plunger, down = k.nodes.anc_press_down;
        k.scene.updateMatrixWorld(true);
        if (down) pl.position.copy(pl.parent.worldToLocal(down.getWorldPosition(new THREE.Vector3())));
        if (hasLiquids()) k.fx.liquid.setFill('FrenchPress_Coffee', 0.9);
      },
    },
    moka: {
      keep: ['moka-serve'],
      text: 'Take the moka pot off the hob and pour into the mug. The rig has brewed it.',
      setup() {
        const pot = k.nodes.MokaPot, slot = k.nodes.anc_hob_slot;
        k.scene.attach(pot);
        slot.getWorldPosition(pot.position);
        slot.parent.attach(pot);
        if (hasLiquids()) { k.fx.liquid.setFill('MokaPot_Coffee', 0.8); k.fx.liquid.setFill('MokaPot_Water', 0.12); }
        const hob = k.fx.hob;
        if (hob) (hob.setOn || hob.set)?.call(hob, true);
      },
    },
  };
  // The island methods share one kit (fx/brew-lab.js): each rig leaves only the last step.
  for (const key of Object.keys(specialties)) {
    RIGS[key] = { last: true, setup() { lab.preset(recipe.grams); } };
  }
  const cafe = createCafe(root, {
    rigReady: Object.keys(RIGS),
    next: (id) => nextOrder(id),
    lock: () => { if (running) lockPointer(); },
    click: () => sound.click(),
  });
  function recipeFor(key) {
    const base = RECIPES[key], rig = RIGS[key];
    if (!rig || !cafe.hasRig(key)) return base;
    const steps = rig.last ? base.steps.slice(-1) : base.steps.filter((s) => rig.keep.includes(s.id));
    const text = rig.last ? () => `${say(steps[0].text)} ${t('The rig has done the rest.')}` : rig.text;
    const stages = [{ to: 1, text, on: rig.last ? undefined : base.stages.at(-1).on }];
    return { ...base, steps, stages, rig };
  }
  // Start an order: the given method, or the first ticket. False while an action is running.
  function nextOrder(key) {
    if (!running || busy || auto) return false;
    const to = key ?? cafe.next(method), moved = to !== method;
    method = to;
    recipe = recipeFor(method);
    reset();
    if (moved) placePlayer();                     // stand where the new method's tools are
    showRecipe(recipe);
    return true;
  }
  const stageIndex = () => recipe?.stages.filter((s) => s.to <= step).length ?? 0;
  function refresh() {
    const phase=recipe?.steps[step]?.id;
    dial.disabled=recipe?.kit?phase!=='dial':!phase||!['heat','beans','cup-grinder','pf-grinder','grind','grind-cup','grind-coarse'].includes(phase);
    const at = stageIndex();
    [...list.children].forEach((li, i) => {
      li.classList.toggle('is-done', i < at);
      li.classList.toggle('is-now', i === at);
      if (i === at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
  }
  function showRecipe(r) {
    title.textContent = t(r.name);
    facts.innerHTML = r.facts.map(([term, d]) => `<div><dt>${t(term)}</dt><dd>${t(d)}</dd></div>`).join('');
    list.innerHTML = r.stages.map((s, i) => `<li value="${i + 1}">${say(s.text)}</li>`).join('');
    refresh();
  }
  let flashTimer = 0;
  function flash(text, ms = 2600) {
    hint.textContent = text;
    clearTimeout(flashTimer);
    if (ms) flashTimer = setTimeout(() => { hint.textContent = ''; }, ms);
  }

  function reset() {
    lab.cancel();
    for (const timer of replacements.values()) clearTimeout(timer);
    replacements.clear();
    for (const [name, s] of start) {
      const n = k.nodes[name];
      s.parent.attach(n);
      n.position.copy(s.pos); n.quaternion.copy(s.quat); n.scale.copy(s.scale); n.visible = s.visible;
    }
    for (const name of ['grind', 'brew', 'pour', 'drip', 'scale', 'moka', 'hob', 'shatter']) k.fx[name]?.reset?.();
    k.camera.fov=normalFov;k.camera.updateProjectionMatrix();
    cold.reset();
    lab.reset(recipe);dial.value=String(recipe.kit?0:recipe.grade);
    k.fx.grind.grade(recipe.grade);
    timers.forEach(clearTimeout); timers.clear(); clearInterval(ticking);
    tweens.length=0;
    k.fx.steam.reset();
    sound.stopAll();
    animations.length = 0;
    if (hasLiquids()) {
      k.fx.liquid.reset?.();
      for (const name of BREWED) if (k.nodes[name]) k.fx.liquid.setFill(name, 0);
    }
    carrying = false; tilting = false; tiltAmt = 0; charge.on = false;
    fingers.clear();touch=null;touchTilt=false;clearGrip();
    if (phys) {
      for (const name of MOVERS) if (phys.has(name)) phys.revive(name, 'follow');
      thrownTools.clear();
      phys.reset();
    }
    scaleShow.on = false; scaleShow.g = 0; scaleShow.s = 0; counters.length = 0;
    scaleDraw();
    holding = null; busy = false; step = 0; auto = 0;
    again.hidden = true; ended = null;
    hint.textContent = '';
    recipe.rig?.setup();
    cafe.begin(method);
    refresh();
  }

  /* ---- Value animations (liquid levels, the pour sound) ----------------- */
  const animations = [];
  function animate(secs, fn) { animations.push({ t: 0, secs, fn }); }
  function stepAnimations(dt) {
    for (let i = animations.length - 1; i >= 0; i--) {
      const a = animations[i];
      a.t = Math.min(1, a.t + dt / a.secs);
      a.fn(a.t);
      if (a.t === 1) animations.splice(i, 1);
    }
  }

  /* ---- Tweens: small, for objects moving between hand and counter ------- */
  function tween(obj, to, secs, done) {
    tweens.push({ obj, t: 0, secs, done,
      from: { pos: obj.position.clone(), quat: obj.quaternion.clone(), scale: obj.scale.clone() }, to });
  }
  function stepTweens(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t = Math.min(1, tw.t + dt / tw.secs);
      const e = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
      if (tw.to.pos) tw.obj.position.lerpVectors(tw.from.pos, tw.to.pos, e);
      if (tw.to.quat) tw.obj.quaternion.slerpQuaternions(tw.from.quat, tw.to.quat, e);
      if (tw.to.scale) tw.obj.scale.lerpVectors(tw.from.scale, tw.to.scale, e);
      if (tw.t === 1) { tweens.splice(i, 1); tw.done?.(); }
    }
  }

  /* ---- The loop --------------------------------------------------------- */
  let last = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    quality.frame((now - last) / 1000);
    last = now;
    walk(dt);
    stepTweens(dt);
    drive();
    stepCounters(dt);
    stepAnimations(dt);
    stepHand(dt);
    phys?.step(dt);
    cold.update(dt);
    lab.update(dt);
    stations.update(dt,cafe.stations());
    k.update(dt);
    // Fold the card only for a real action, not the half-second of setting something down.
    working = busy || auto ? working + dt : 0;
    if ((working > .5) !== card.classList.contains('is-working')) card.classList.toggle('is-working', working > .5);
    draw();
    const name = aimed();
    if (charge.on && performance.now() - charge.t0 > 220) {
      const n = Math.round(power() * 10);
      target.textContent = `${t('Throw')} ${'▮'.repeat(n)}${'▯'.repeat(10 - n)}`;
    } else target.textContent = describe(name);
    target.classList.toggle('is-wanted', isTarget(name));
    requestAnimationFrame(frame);
  }

  // Gemini's effects: functions in render.js v1 and v2 (grind(s), brew(s), steam(on)),
  // objects with start/stop/reset from v3 on. Either shape works here. `target` names
  // where an effect goes (steam from the kettle, grounds into the dosing cup); fx.pour
  // takes { from, to, kind, flow }.
  function effect(name, arg, target, grams) {
    const f = k.fx?.[name];
    if (!f) return;
    if (typeof f === 'function') { f(arg); return; }
    if (name === 'steam') { if (arg) f.start?.(target); else f.stop?.(); return; }
    if(name!=='grind')f.reset?.();
    if(name==='grind')f.start(target, grams);
    else f.start?.(target);
    setTimeout(() => f.stop?.(), arg * 1000);
  }

  // render.js animates; the game draws the frame (through Gemini's composer when there is one).
  function draw() {
    if (k.render) k.render(); else k.renderer.render(k.scene, k.camera);
  }

  /* ---- Entering and leaving --------------------------------------------- */
  let starting = false;
  async function play(key) {
    if (running || starting) return;
    starting = true;
    sound.unlock();
    method = key;
    recipe = recipeFor(key);
    goFull();                                   // must run inside the click, before any await
    try { await load(); } catch (err) {
      setStatus('The kitchen could not load. Check your connection and try again.');
      console.error(err);
      return;
    } finally { starting = false; }
    picker.hidden = true;
    reset();
    placePlayer();
    showRecipe(recipe);
    hud.hidden = false;
    root.classList.add('is-playing');
    k.resize();
    running = true;
    quality.restart();
    last = performance.now();
    requestAnimationFrame(frame);
    if (matchMedia('(pointer: fine)').matches) lockPointer();
  }
  function stop() {
    running = false;
    sound.stopAll();
    keys.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    hud.hidden = true;
    picker.hidden = false;
    root.classList.remove('is-playing');
    draw();
  }

  function lockPointer() {
    try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: click the view to try again */ }
  }

  // The game fills the window; full screen takes the browser bars away too.
  function goFull() {
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    try { el.requestFullscreen({ navigationUI: 'hide' })?.catch?.(() => {}); } catch { /* the button can try again */ }
  }
  if (!document.documentElement.requestFullscreen) full.hidden = true;   // iPhone Safari has none
  full.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.(); else goFull();
  });
  function labelFull() { full.textContent = t(document.fullscreenElement ? 'Exit full screen' : 'Full screen'); }
  document.addEventListener('fullscreenchange', () => {
    labelFull();
    if (!k) return;
    k.resize();
    if (!running) draw();
  });

  /* ---- Input ------------------------------------------------------------- */
  picker.addEventListener('click', (e) => {
    const b = e.target.closest('[data-method]');
    if (b && !b.disabled) play(b.dataset.method);
  });
  again.addEventListener('click', () => { nextOrder(); lockPointer(); });
  leave.addEventListener('click', stop);

  canvas.addEventListener('click', () => {
    if (!running) return;
    if (charge.swallowClick) { charge.swallowClick = false; return; }
    if (matchMedia('(pointer: fine)').matches && document.pointerLockElement !== canvas) { lockPointer(); return; }
    use();
  });
  // Hold the left button while carrying something to wind up a throw.
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && running && document.pointerLockElement === canvas) startCharge('mouse');
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0 && charge.on && charge.from === 'mouse' && endCharge()) charge.swallowClick = true;
  });
  document.addEventListener('mousemove', (e) => {
    if (!running || document.pointerLockElement !== canvas) return;
    if(carrying && keys.has('KeyF')){
      if(e.shiftKey)turnGrip(0,0,-e.movementX*.008);
      else turnGrip(e.movementX*.008,e.movementY*.008);
      return;
    }
    look.yaw -= e.movementX * 0.0022;
    look.pitch -= e.movementY * 0.0022;
    sway.vx += e.movementX * 0.004; sway.vy += e.movementY * 0.004;
    applyLook();
  });
  canvas.addEventListener('wheel',e=>{
    if(running&&!busy&&!holding&&!dial.disabled&&['Grinder','Grinder_Button'].includes(aimed())){
      e.preventDefault();chooseGrade(THREE.MathUtils.clamp(Number(dial.value)+Math.sign(e.deltaY),1,7));return;
    }
    if(!running || !carrying || !holding || e.ctrlKey)return;
    e.preventDefault();
    changeReach(THREE.MathUtils.clamp(e.deltaY*(e.deltaMode ? .034 : .00085),-.15,.15));
  },{passive:false});
  // Tilt what you carry: hold R or the right mouse button.
  canvas.addEventListener('contextmenu', (e) => { if (running) e.preventDefault(); });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 2 && running) tilting = true; });
  document.addEventListener('mouseup', (e) => { if (e.button === 2) tilting = false; });
  // Touch: drag to look, tap to use.
  let touch = null;
  const fingers = new Map();
  let touchTilt = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(running && carrying && fingers.size===2){
      touchTilt=tilting=true;touch=null;charge.on=false;charge.swallowClick=true;return;
    }
    touch = { x: e.clientX, y: e.clientY, moved: 0, start:performance.now() };
    if (running) startCharge('touch');     // press and hold while carrying: throw
  });
  canvas.addEventListener('pointermove', (e) => {
    if(touchTilt && running && holding && fingers.size===2 && fingers.has(e.pointerId)){
      const here=fingers.get(e.pointerId);
      const other=[...fingers.values()].find(p=>p!==here);
      const ax=here.x-other.x,ay=here.y-other.y,bx=e.clientX-other.x,by=e.clientY-other.y;
      const gap=Math.hypot(ax,ay);
      if(gap>18){
        changeReach((gap-Math.hypot(bx,by))*.0022);
        turnGrip((bx-ax)*.004,(by-ay)*.004,-Math.atan2(ax*by-ay*bx,ax*bx+ay*by));
        tilting=false;
      }
      here.x=e.clientX;here.y=e.clientY;return;
    }
    if (!touch || !running) return;
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    touch.moved += Math.abs(dx) + Math.abs(dy);
    if (touch.moved >= 8 && charge.from === 'touch') charge.on = false;   // dragging to look, not throwing
    touch.x = e.clientX; touch.y = e.clientY;
    look.yaw -= dx * 0.005; look.pitch -= dy * 0.005; applyLook();
    sway.vx += dx * 0.009; sway.vy += dy * 0.009;
  });
  canvas.addEventListener('pointercancel',e=>{
    fingers.delete(e.pointerId);touch=null;tilting=false;charge.on=false;
    if(!fingers.size)touchTilt=false;
  });
  canvas.addEventListener('pointerup', (e) => {
    fingers.delete(e.pointerId);
    if(touchTilt){
      tilting=false;charge.swallowClick=true;
      if(!fingers.size)touchTilt=false;
      return;
    }
    const threw = charge.from === 'touch' && endCharge();
    if (touch && touch.moved < 8 && running && !threw) {
      if(!holding && performance.now()-touch.start>460 && phys?.has(aimed(true))) grab(aimed(true));
      else use();
      charge.swallowClick=true;
    }
    if(threw) charge.swallowClick=true;
    touch = null;
  });

  const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'Space', 'KeyR', 'KeyF', 'KeyX'];
  document.addEventListener('keydown', (e) => {
    if (!running || document.pointerLockElement !== canvas) return;
    if(e.code==='KeyZ'){
      e.preventDefault();
      if(!e.repeat){k.camera.fov=k.camera.fov===normalFov?22:normalFov;k.camera.updateProjectionMatrix();}
      return;
    }
    if(e.code==='KeyQ'||e.code==='KeyI'){e.preventDefault();focusOn(e.code==='KeyI'?'ColdWater':wanted());return;}
    if(/^(Digit|Numpad)[1-7]$/.test(e.code)){e.preventDefault();if(!e.repeat)chooseGrade(Number(e.code.at(-1)));return;}
    if (!GAME_KEYS.includes(e.code)) return;
    e.preventDefault();
    if(e.code==='KeyE' && e.shiftKey && !holding){const name=aimed(true);if(phys?.has(name))grab(name);return;}
    if(e.code==='KeyX'){
      if(carrying){tilting=false;clearGrip();}
      return;
    }
    if (e.code === 'KeyR') { tilting = true; return; }
    if (e.code === 'KeyE' || e.code === 'Space') {
      if (e.repeat) return;
      if (!startCharge('key')) use();          // something in hand: a short press uses, a long one throws
    } else keys.add(e.code);
  });
  document.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyR') tilting = false;
    if ((e.code === 'KeyE' || e.code === 'Space') && charge.on && charge.from === 'key' && !endCharge() && running) use();
  });
  // Sound on and off from the recipe card.
  const soundBtn = root.querySelector('[data-kitchen-sound]');
  function labelSound() { soundBtn.textContent = t(sound.muted ? 'Sound on' : 'Sound off'); }
  soundBtn.addEventListener('click', () => {
    sound.muted = !sound.muted;
    labelSound();
    soundBtn.setAttribute('aria-pressed', String(sound.muted));
  });
  // A new language: everything this file wrote is written again, the brew goes on.
  onLanguage(() => {
    labelGraphics(); labelPicker(); labelDial(); labelFull(); labelSound();
    cafe.relabel();
    again.textContent = t(againText);
    setStatus(statusText);
    if (!k) return;
    cold.relabel(t);
    if (!running) { draw(); return; }
    showRecipe(recipe);
    if (ended) flash(ended(), 0);
  });
  window.addEventListener('resize', () => {
    if (!k) return;
    k.resize();
    if (!running) draw();
  });

  // The page is the game: load the kitchen at once and show it behind the picker.
  load().then(() => { if (!running) draw(); }).catch((err) => {
    setStatus('The kitchen could not load. Check your connection and reload the page.');
    console.error(err);
  });

  // Dev only (Vite): aim at a named part and use it, for automated checks.
  if (import.meta.env?.DEV) {
    root.kitchenDebug = {
      aimAt(name, at = 'centre') {
        const c = at === 'origin' ? k.nodes[name].getWorldPosition(new THREE.Vector3())
          : new THREE.Box3().setFromObject(k.nodes[name]).getCenter(new THREE.Vector3());
        const p = k.camera.position;
        look.yaw = Math.atan2(-(c.x - p.x), -(c.z - p.z));
        look.pitch = Math.atan2(c.y - p.y, Math.hypot(c.x - p.x, c.z - p.z));
        applyLook();
        k.scene.updateMatrixWorld(true);
        return aimed();
      },
      focus:()=>{focusOn(wanted());return aimed();},
      use, state: () => ({ step: stageIndex(), action: step, holding, busy: busy || !!auto, carrying, want: wanted() }),
      aimAtPoint(x, y, z) {
        const p = k.camera.position;
        look.yaw = Math.atan2(-(x - p.x), -(z - p.z));
        look.pitch = Math.atan2(y - p.y, Math.hypot(x - p.x, z - p.z));
        applyLook();
        k.scene.updateMatrixWorld(true);
      },
      phys: () => phys, grab: (name) => grab(name), throwIt: (p = 1) => throwHeld(p), setDown: () => setDown(),
      tilt: (on) => { tilting = on; },
      sway: (x, y) => { sway.vx += x; sway.vy += y; },
      kitchen: () => k, stations: () => stations, quality: () => quality,
      hits() {
        ray.setFromCamera(centre, k.camera); ray.camera = k.camera;
        return ray.intersectObjects(k.scene.children, true).slice(0, 6).map((h) => {
          const chain = []; for (let o = h.object; o; o = o.parent) chain.push(o.name || o.type);
          return `${h.distance.toFixed(2)} ${h.object.type} vis:${shown(h.object)} ${chain.slice(0, 4).join('<')}`;
        });
      },
    };
  }
}

const root = document.querySelector('[data-kitchen]');
if (root) initKitchen(root);
