/* ==========================================================================
   BLACK COFFEE BREW · KITCHEN GAME
   First-person: pick a method, read the recipe, make it with what is in the
   kitchen. The 3D (models, materials, light, effects) comes from Gemini:
   models/kitchen.glb (blender/gemini_kitchen.py) and kitchen/render.js.
   This file is the game: controls, what can be used, the recipe and its steps.
   ========================================================================== */
import { BACK } from './fx/deeper.js';
import * as THREE from 'three';
import { createKitchen } from './render.js';
import { residenceFloor } from './fx/residence.js';
import { lookoutHeight, lookoutStep, onLookout } from './fx/lookout.js';
import { terraceHeight } from './fx/terrace-ground.js';
import { createLab } from './fx/brew-lab.js';
import { createGlassware } from './fx/glassware.js';
import { createCooler } from './fx/cooler.js';
import { createFire } from './fx/fire.js';
import { createSuppression } from './fx/suppression.js';
import { palette } from './fx/wares.js';
import { createSound } from './sound.js';
import { option, optionsCard } from './options.js';
import { createPhysics, propLabel } from './physics.js';
import { createPouring } from './pouring.js';
import { createCafe } from './idle/cafe.js';
import { createStations } from './idle/stations.js';
import { createTill } from './idle/till.js';
import { createCustomers } from './idle/customers.js';
import { createWorld } from './idle/world.js';
import { createUpgrades } from './idle/upgrades.js';
import { createMachines } from './idle/machines.js';
import { createRadio } from './idle/radio.js';
import { createUpstairs } from './idle/upstairs.js';
import { createQuality, CHOICES } from './quality.js';

// Languages (i18n/i18n.js). Texts in this file stay in English and are translated when
// shown; a text with a number or a name in it is a function: say() resolves both.
const { t, onChange: onLanguage } = window.I18N;
const say = (text) => (typeof text === 'function' ? text() : t(text));
// Translated, with a capital first letter made small: "V60" stays as it is.
const low = (text) => say(text).replace(/^\p{Lu}(?=[\p{Ll} ])/u, (c) => c.toLowerCase());

// Bump ASSET_V after each re-export so browsers fetch the new files.
const ASSET_V = 17;
// Absolute URLs: render.js resolves the lightmaps relative to the GLB.
const asset = (path) => new URL(`${path}?v=${ASSET_V}`, document.baseURI).href;
const GLB = asset('models/kitchen.glb');
// The light is baked in Cycles (lightmaps) and the metals reflect a Cycles panorama of the kitchen.
const HDR = asset('kitchen/assets/hdri/kitchen_probe.hdr');
const LIGHTMAPS = asset('models/kitchen_lightmaps.json');
// The flames: frames of a fluid simulation (blender/v32/scripts/flame_sim.py).
const EYE = 1.65;          // eye height in metres
const REACH = 2.3;         // how far the player can reach
const SPEED = 1.8;         // walking speed, m/s
const RUN = 1.8;           // ...times this with Shift held
const JUMP = 3.1;          // m/s upwards when Space is pressed: about half a metre
const GRAVITY = 9.8;
const RADIUS = 0.32;       // the player's body, for walls and counters

/* ---- Recipes: one per method. Espresso, pour over, French press, moka. --
   A brew is four or five things to do by hand, no more. The rest of each recipe is still here,
   and still happens: `prep` steps are found done when the order starts (hot water, beans in the
   hopper, the cup under the grinder), `auto` steps do themselves when their turn comes (waits,
   lids, a scale to zero). Neither is listed on the recipe card. */
const RECIPES = {
  espresso: {
    name: 'Espresso',
    facts: [['Coffee', '18 g, fine'], ['Water', '93 °C'], ['Yield', '36 g'], ['Time', '25 to 30 s']],
    steps: [
      { id: 'beans', prep: true, text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'pf-grinder', text: 'Set the portafilter under the grinder.' },
      { id: 'grind', text: 'Press the grinder button to grind 18 g.' },
      { id: 'pf-machine', text: 'Lock the portafilter into the espresso machine.' },
      { id: 'brew', text: 'Press the brew button and pull the shot.' },
    ],
    done: 'Espresso ready: 18 g in, 36 g out, 27 seconds.',
  },
  pourover: {
    name: 'Pour over',
    facts: [['Coffee', '15 g, medium-fine'], ['Water', '250 g at 94 °C'], ['Ratio', '1:16.7'], ['Time', 'About 3 min']],
    steps: [
      { id: 'heat', prep: true, text: 'Switch on the kettle to heat the water to 94 °C.' },
      { id: 'beans', prep: true, text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', prep: true, text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-cup', text: 'Press the grinder button to grind 15 g, medium-fine.' },
      { id: 'grounds', text: 'Tip the grounds into the paper filter.' },
      { id: 'tare', auto: true, text: 'Press the scale to zero it.' },
      { id: 'bloom', text: 'Pick up the kettle and pour 50 g to bloom, then wait 30 seconds.' },
      { id: 'pour', text: 'Pour the rest over the centre, up to 250 g.' },
    ],
    done: (g) => t('Pour over ready: 15 g in, {water} g of water, about 3 minutes.', { water: g('V60_Dripper') }),
  },
  frenchpress: {
    name: 'French press',
    facts: [['Coffee', '30 g, coarse'], ['Water', '500 g at 94 °C'], ['Ratio', '1:16.7'], ['Time', '4 min']],
    steps: [
      { id: 'heat', prep: true, text: 'Switch on the kettle to heat the water to 94 °C.' },
      { id: 'beans', prep: true, text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', prep: true, text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-coarse', text: 'Press the grinder button to grind 30 g, coarse.' },
      { id: 'grounds-press', text: 'Tip the grounds into the French press.' },
      { id: 'water-press', text: 'Pick up the kettle and pour 500 g into the press.' },
      { id: 'steep', text: 'Put the lid on and let it steep for 4 minutes.' },
      { id: 'plunge', auto: true, text: 'Press the plunger down slowly.' },
      { id: 'serve', text: 'Pick up the press and pour the mug: 270 ml.' },
    ],
    done: (g) => t('French press ready: 30 g in, {water} g of water, {mug} ml in the mug.', { water: g('FrenchPress'), mug: g('Mug') }),
  },
  moka: {
    name: 'Moka pot',
    facts: [['Coffee', '15 g, medium-fine'], ['Water', '150 g, hot'], ['Ratio', '1:10'], ['Time', 'About 5 min']],
    steps: [
      { id: 'heat', prep: true, text: 'Switch on the kettle to heat the water.' },
      { id: 'beans', prep: true, text: 'Pour beans from the jar into the grinder hopper.' },
      { id: 'cup-grinder', prep: true, text: 'Set the dosing cup under the grinder.' },
      { id: 'grind-cup', text: 'Press the grinder button to grind 15 g, medium-fine.' },
      { id: 'moka-open', auto: true, text: 'Unscrew the moka pot and lift out the funnel.' },
      { id: 'moka-water', text: 'Pick up the kettle and pour 150 g into the base, just below the valve.' },
      { id: 'moka-grounds', text: 'Fill the funnel with coffee, level and unpressed.' },
      { id: 'moka-close', text: 'Screw the top back on.' },
      { id: 'moka-hob', auto: true, text: 'Set the moka pot on the hob.' },
      { id: 'hob-on', auto: true, text: 'Switch on the hob and watch the coffee rise.' },
      { id: 'moka-serve', text: 'When it gurgles, take it off the heat and pour it into the mug.' },
    ],
    done: (g) => t('Moka coffee ready: 15 g in, {water} g of water, {mug} ml in the mug.', { water: g('MokaPot'), mug: g('Mug') }),
  },
};

/* What each named part does, and when. `holding` is the object in hand. */
// The numbered dial runs from Turkish powder to a very coarse camp grind.
const GRADES=['Extra fine','Fine','Medium-fine','Medium','Medium-coarse','Coarse','Very coarse'];
// The island steps that do themselves: waits, lids, the dispenser of the fridge.
const AUTO={cold:['ColdWater','seal','CubedIce'],kyoto:['ColdWater','slow','CubedIce'],napoletana:['seal','gravity'],phin:['press'],turkish:['foam']};
const specialties={
  cowboy:['Cowboy coffee',7,20,300,'4 min',[
    ['water','Pour 300 ml from the kettle into the saucepan.'],
    ['boil','Bring the saucepan to a boil.'],
    ['simmer','Lower the heat to a simmer.'],
    ['dose','Add the very coarse grounds.'],
    ['stir','Stir the coffee with the long spoon.'],
    ['settle','Turn off the burner and let the grounds settle for 4 min.'],
    ['serve','Pour 250 ml slowly into the mug, leaving the sediment in the pan.']]],
  cold:['Cold brew',6,30,270,'24 h',[
    ['dose','Add the grounds to the tall jar.'],
    ['ColdWater','Press WATER on the refrigerator.'],
    ['chilled','Take the glass and pour the chilled water over the grounds.'],
    ['seal','Stir and seal the jar.'],
    ['chill','Refrigerate the jar for 24 hours.'],
    ['CubedIce','Dispense ice into the empty glass.'],
    ['strain','Pour 220 ml from the jar through the strainer, over the ice.']]],
  turkish:['Turkish coffee',1,7,70,'2 min',[
    ['mill','Turn the hand mill to make a fine powder.'],
    ['water','Pour 70 ml from the kettle into the copper cezve.'],
    ['dose','Add the powder and stir.'],
    ['foam','Heat gently until foam rises. Avoid a rolling boil.'],
    ['skim','Spoon the foam into the demitasse.'],
    ['serve','Pour the cezve slowly under the foam: 55 ml.']]],
  switch:['Hario Switch',4,15,240,'2 min',[
    ['paper','Seat the paper cone and close the valve.'],
    ['dose','Add the grounds to the cone.'],
    ['water','Pour 240 ml from the kettle into the closed cone.'],
    ['steep','Steep for 2 minutes with the switch closed.'],
    ['drain','Flip the switch and let the coffee drain.']]],
  nel:['Nel drip',5,18,200,'3 min',[
    ['paper','Fit the flannel sock to the wooden handle.'],
    ['dose','Spoon the grounds into the cloth.'],
    ['bloom','Wet the bed with 40 ml from the kettle.'],
    ['thread','Pour a thin thread over the centre, up to 200 ml.'],
    ['drain','Lift the cloth after the last drops.']]],
  percolator:['Stovetop percolator',6,24,360,'6 min',[
    ['water','Pour 360 ml from the kettle into the lower pot.'],
    ['basket','Seat the perforated basket on the tube.'],
    ['dose','Fill the basket with coarse coffee.'],
    ['seal','Close the lid with the glass knob.'],
    ['perk','Heat until coffee circulates in the sight glass.'],
    ['serve','Switch off and pour 300 ml from the spout.']]],
  electric:['Filter machine',4,20,320,'4 min',[
    ['paper','Fit the basket paper beneath the shower head.'],
    ['dose','Add the medium grounds.'],
    ['water','Pour 320 ml from the kettle into the rear reservoir.'],
    ['shower','Start the shower and collect the brew in the carafe.']]],
  siphon:['Japanese siphon',3,18,270,'2 min',[
    ['water','Pour 270 ml from the kettle into the glass globe.'],
    ['basket','Seat the upper chamber and hook the cloth filter.'],
    ['rise','Light the alcohol lamp and let the water rise.'],
    ['dose','Add coffee to the upper chamber.'],
    ['stir','Stir with the bamboo paddle.'],
    ['vacuum','Extinguish the lamp and watch the vacuum draw down.']]],
  napoletana:['Cuccumella',5,17,230,'4 min',[
    ['water','Pour 230 ml from the kettle into the boiler, below the vent.'],
    ['basket','Set the central filter in place.'],
    ['dose','Fill the metal filter.'],
    ['seal','Fit the upper pot upside down.'],
    ['boil','Heat until steam leaves the vent.'],
    ['flip','Remove from heat and turn the pot through 180°.'],
    ['gravity','Allow gravity to filter the coffee.'],
    ['serve','Pour 185 ml from the spout.']]],
  phin:['Vietnamese phin',3,16,130,'5 min',[
    ['basket','Rest the perforated plate and chamber on the glass.'],
    ['dose','Add the medium-fine coffee.'],
    ['press','Lower the inner press onto the bed.'],
    ['bloom','Wet the coffee with 25 ml from the kettle and let it swell.'],
    ['water','Pour on, up to 130 ml.'],
    ['drain','Cover the phin and let it drip into the glass.']]],
  kyoto:['Kyoto cold drip',5,24,260,'6 h',[
    ['paper','Place the filter in the middle chamber.'],
    ['dose','Fill the central bed.'],
    ['ColdWater','Press WATER on the refrigerator.'],
    ['chilled','Take the glass and pour the chilled water into the top reservoir.'],
    ['valve','Open the needle valve to a slow drip.'],
    ['slow','Collect the cold infusion over 6 hours.'],
    ['CubedIce','Dispense ice into the glass.'],
    ['strain','Take the lower flask and pour 200 ml over the ice.']]],
};
for(const [key,[name,grade,grams,water,time,actions]] of Object.entries(specialties)){
  const cold=key==='cold'||key==='kyoto',manual=key==='turkish';
  const steps=manual?[]:[
    {id:'beans',prep:true,text:'Pour beans into the grinder.'},
    {id:'cup-grinder',prep:true,text:'Place the dosing cup under the grinder.'}];
  steps.push({id:'dial',prep:true,text:()=>t(manual?'Set the hand mill to {n} · {grade}.':'Set the grinder to {n} · {grade}.',{n:grade,grade:low(GRADES[grade-1])})});
  // What comes before the coffee goes in is found done; then the grind, the dose and the rest.
  const first=manual?0:actions.findIndex(([action])=>action==='dose');
  for(const [action,text] of actions.slice(0,first))steps.push({id:'work',action,text,prep:true});
  if(!manual)steps.push({id:'grind-lab',text:()=>t('Grind {g} g into the dosing cup.',{g:grams})});
  for(const [action,text] of actions.slice(first))steps.push({id:'work',action,text,auto:(AUTO[key]??[]).includes(action)});
  RECIPES[key]={name,steps,grade,grams,water,time,cold,kit:key,
    done:g=>t('{name} ready: {g} g of coffee, {water} ml of water. Enjoy.',{name:t(name),g:grams,water:g('BrewStation')}),
    facts:[['Coffee',grams+' g'],['Water',water+' ml'],['Grind',GRADES[grade-1]],['Time',time]]};
}
for(const [method,grade] of Object.entries({espresso:2,pourover:3,frenchpress:6,moka:3}))RECIPES[method].grade=grade;

const PARTS = {
  ColdWater:{label:'Dispenser',verb:'Pour chilled water'},
  CubedIce:{label:'Dispenser',verb:'Drop five ice cubes'},
  Chiller:{label:'Refrigerator',verb:'Open or close'},
  IceGlass:{label:'Tumbler',verb:'Pick up'},
  BrewStation:{label:'Brewing kit',verb:'Prepare coffee'},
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
  Torch: { label: 'Kitchen torch', verb: 'Pick up' },
  Extinguisher: { label: 'Fire extinguisher', verb: 'Pick up' },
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
  const restart = root.querySelector('[data-kitchen-restart]');
  const about = root.querySelector('[data-kitchen-about]');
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
  const sound = createSound();
  let cold,lab,glassware,normalFov,extinguisher;
  let fire=null;                // fx/fire.js: flames, the torch, what burns and what goes black
  let pouring=null;             // pouring.js: the player tips what is in hand over something
  let pourer=null;              // the vessel picked up for a pouring step: it goes back by itself
  let aimedMesh=null;           // the mesh under the crosshair
  let stations=null;            // idle/stations.js: the café's stations, scenery on the counter and shelves
  let world=null;               // idle/world.js: the cast, the films, the television, the mess
  let customers=null;           // idle/customers.js: who sits in the room and waits for the orders
  let upgrades=null;            // idle/upgrades.js: the upgrades bought, in the kitchen
  let machines=null;            // idle/machines.js: the coffee machine of the bar, on the divider
  let radio=null;               // idle/radio.js: the set on the island that reads the news of the rival
  let deckSets=null;            // idle/upstairs.js: the tables, chairs and parasols of the floor upstairs
  let till=null;                // idle/till.js: the cash register on the island; a click on it opens the shop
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
  find.addEventListener('click',()=>findNext());
  ice.addEventListener('click',()=>focusOn('ColdWater'));
  dial.addEventListener('change',()=>chooseGrade(Number(dial.value)));
  let grade=0,dialOpen=false;   // the grind in use, and whether this step lets the player change it
  function chooseGrade(n){
    if(!recipe||busy||!dialOpen){dial.value=String(grade);return;}   // it never shows a grind that is not in use
    grade=n;dial.value=String(n);k.fx.grind.grade(n);sound.click();
    if(recipe.steps[step]?.id==='dial'){
      if(n===recipe.grade){flash(t(GRADES[n-1])+' · '+n);next();}
      else{cafe.mistake();flash(t('For {name} choose {n} · {grade}.',{name:t(recipe.name),n:recipe.grade,grade:low(GRADES[recipe.grade-1])}));}
    }else flash(t('Grinder {n} · {grade}',{n,grade:t(GRADES[n-1])}));
  }
  // Q · Find: face the next tool. The kitchen is large, so when the tool is out of
  // reach or hidden behind something, walk to the nearest free spot that sees it: a
  // short glide along a clear line, or around the island through one corner. Moving or
  // looking cancels it. `instant` (the tests) jumps straight there.
  let stroll=null;
  function focusOn(part,instant=false){
    if(!part||!k)return;
    // The scale is read and pressed at its display: its middle is under the server.
    const o=k.nodes[part==='Scale'&&k.nodes.Scale_Display?'Scale_Display':part];
    if(!o)return;
    stroll=null;
    const middle=(n)=>new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3());
    let points=[part==='Chiller'?cold.destination.clone():middle(o)];
    // The kitchen's automatic pathfinder only knows the ground floor.
    if(upstairs){ face(points[0]); return; }
    if(part==='BrewStation'){
      // The brewer in its place, or any piece of it: the player may have taken it somewhere else.
      const main=lab.kit.main.getWorldPosition(new THREE.Vector3());
      main.y+=recipe.kit==='kyoto'?.24:recipe.kit==='siphon'?.18:.048;
      points=[main,...lab.pieces(recipe.kit).filter(({node})=>shown(node)).map(({node})=>middle(node))];
    }
    const p=k.camera.position,from=p.clone(),yaw0=look.yaw,pitch0=look.pitch,solid=solids();
    // With the step's vessel in hand, it has to be a place from where it can be poured. If there
    // is none (what it goes into was knocked over), the first one that sees it will do.
    const spec=pourStep(),pours=!!spec&&holding===spec.source&&part===spec.target;
    let spare=null;
    const good=(c)=>{
      if(face(c)!==part)return false;
      if(!pours||pouring.over(spec,aimedMesh)===part)return true;
      spare??={c,to:p.clone()};
      return false;
    };
    const seenFrom=(c)=>{
      p.copy(from);
      if(good(c))return from;
      const places=[];
      for(const r of [.75,1,1.25,1.5])for(let i=0;i<24;i++){
        const a=i*Math.PI/12,x=c.x+r*Math.sin(a),z=c.z+r*Math.cos(a);
        if(free(x,z,solid))places.push({x,z,d:Math.hypot(x-from.x,z-from.z)});
      }
      places.sort((a,b)=>a.d-b.d);
      for(const s of places){p.set(s.x,EYE,s.z);if(good(c))return p.clone();}
      return null;
    };
    let to=null,c=points[0];
    for(const at of points){to=seenFrom(at);if(to){c=at;break;}}
    if(!to&&spare){to=spare.to;c=spare.c;p.copy(to);face(c);}
    if(instant&&to)return;
    const yaw1=look.yaw,pitch1=look.pitch,path=to&&route(from,to);
    if(!path){p.copy(from);face(c);return;}        // seen from nowhere, or no way there: just turn to it
    p.copy(from);look.yaw=yaw0;look.pitch=pitch0;applyLook();
    let length=0;for(let i=1;i<path.length;i++)length+=path[i].distanceTo(path[i-1]);
    stroll={path,length,yaw0,pitch0,yaw1:yaw0+Math.atan2(Math.sin(yaw1-yaw0),Math.cos(yaw1-yaw0)),pitch1,t:0,
      secs:Math.max(.3,Math.min(1.6,length/SPEED))};
  }
  // A straight line if nothing stands in the way, else the shortest clear path around one
  // corner, or around two (the room is open around one island). Null if there is none.
  function route(a,b){
    const solid=solids();
    const clear=(u,v)=>{
      const n=Math.ceil(u.distanceTo(v)/.05);
      for(let i=1,x=u.x,z=u.z;i<=n;i++){
        const nx=u.x+(v.x-u.x)*i/n,nz=u.z+(v.z-u.z)*i/n;
        if(!canStep(solid,x,z,nx,nz))return false;
        x=nx;z=nz;
      }
      return true;
    };
    if(clear(a,b))return [a,b];
    const corners=(size)=>{
      const out=[];
      for(let x=bounds.minX;x<=bounds.maxX;x+=size)for(let z=bounds.minZ;z<=bounds.maxZ;z+=size)
        if(free(x,z,solid))out.push(new THREE.Vector3(x,EYE,z));
      return out;
    };
    const shortest=(paths)=>{
      for(const p of paths)p.l=p.reduce((l,v,i)=>i?l+v.distanceTo(p[i-1]):0,0);
      return paths.sort((u,v)=>u.l-v.l).find(p=>p.every((v,i)=>!i||clear(p[i-1],v)));
    };
    const one=shortest(corners(.1).map(w=>[a,w,b]));
    if(one)return one;
    const wide=corners(.2),near=wide.filter(w=>clear(a,w)),far=wide.filter(w=>clear(w,b));
    return shortest(near.flatMap(u=>far.map(v=>[a,u,v,b])))||null;
  }
  function strollStep(dt){
    const s=stroll;
    s.t=Math.min(1,s.t+dt/s.secs);
    const u=s.t*s.t*(3-2*s.t);
    let d=u*s.length;
    for(let i=1;i<s.path.length;i++){
      const leg=s.path[i].distanceTo(s.path[i-1]);
      if(d<=leg||i===s.path.length-1){k.camera.position.lerpVectors(s.path[i-1],s.path[i],leg?Math.min(1,d/leg):1);break;}
      d-=leg;
    }
    look.yaw=s.yaw0+(s.yaw1-s.yaw0)*u;look.pitch=s.pitch0+(s.pitch1-s.pitch0)*u;applyLook();
    if(s.t===1)stroll=null;
  }
  function face(c){
    const p=k.camera.position;
    look.yaw=Math.atan2(p.x-c.x,p.z-c.z);
    look.pitch=Math.atan2(c.y-p.y,Math.hypot(c.x-p.x,c.z-p.z));
    applyLook();k.scene.updateMatrixWorld(true);
    return aimed();
  }

  const start = new Map();      // first transform of every moving part
  const tweens = [];
  let phys = null;              // physics.js: loose props, throws, breaks (loads after the kitchen)
  const thrownTools = new Set();   // recipe tools the player has thrown, until they are back
  const charge = { on: false, t0: 0, from: '', swallowClick: false };

  /* ---- Loading: starts as soon as the page opens, behind the picker ----- */
  let loading = null, statusText = '';
  function setStatus(text) { statusText = text; status.textContent = t(text); }
  // How much of the game is in, from 0 to 1: the bar and its figure, which never go back.
  const bar = root.querySelector('[data-kitchen-progress]');
  let inPart = 0;
  function progress(part) {
    clearInterval(window.bootTick);
    inPart = Math.max(inPart, Math.min(1, part));
    if (!bar) return;
    bar.style.setProperty('--part', inPart.toFixed(3));
    bar.setAttribute('aria-valuenow', String(Math.round(inPart * 100)));
    bar.lastElementChild.textContent = `${Math.round(inPart * 100)} %`;
  }
  progress(0.06);
  function load() {
    if (!loading) loading = build().catch((err) => { loading = null; throw err; });
    return loading;
  }
  async function build() {
    const alone = root.classList.contains('is-direct');      // the bar says it: no second line under it
    if (!alone) setStatus('Loading the kitchen…');
    // A new game opens on a film of the café from outside: then all of it is loaded at once.
    // Otherwise the far view waits until the game is on (render.js › loadLater).
    let seen = false;
    try { seen = Object.hasOwn(JSON.parse(localStorage.getItem('black-coffee-brew.cafe') ?? '{}').scenes ?? {}, 'opening') || localStorage.getItem('black-coffee-brew.scenes') === 'off'; } catch { /* a new game */ }
    k = await createKitchen(canvas, { glbUrl: GLB, hdrUrl: HDR, lightmapsUrl: LIGHTMAPS, quality: quality.tier, defer: seen, loungeMural: params.get('visita') === 'mural', onProgress: (part) => progress(0.06 + 0.5 * part) });
    progress(0.57);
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
    { const n = k.nodes.IceGlass; start.set('IceGlass', { parent: n.parent, pos: n.position.clone(), quat: n.quaternion.clone(), scale: n.scale.clone(), visible: true }); }
    lab=k.fx.lab=createLab(k,effects,M,cold,sound);
    // Every brewing kit stays in the kitchen (turn 25): each piece can be picked up.
    for(const s of lab.bodies())PARTS[s.name]={label:s.label,verb:'Pick up'};
    glassware=createGlassware(k,M);
    stations=createStations(k,M);stations.prepare();
    till=createTill(k,REACH);till.label(t('Shop'));
    fire=k.fx.fire=createFire(k,{lab,M,sound,
      onLit:()=>flash(t('Fire! Use the extinguisher by the torch or pour water on burning wood and paper.'),4200)});
    extinguisher=k.fx.extinguisher=createSuppression(k,fire);
    buildColliders();
    // After the colliders: nobody bumps into the customers or into what the upgrades add.
    customers=createCustomers(k);world=createWorld(k,{t,customers,root,restore:(place)=>{
      // A film may leave the player somewhere else (the first one: outside the door).
      if(place){const p=k.camera.position;upstairs=false;p.set(place.x,EYE+(k.nodes.Terrace_Turf?terraceHeight(place.x,place.z):0),place.z);
        if(place.look){look.yaw=Math.atan2(-(place.look[0]-p.x),-(place.look[2]-p.z));look.pitch=Math.atan2(place.look[1]-p.y,Math.hypot(place.look[0]-p.x,place.look[2]-p.z));}}
      applyLook();},sfx:{shot:(n)=>(n==='order'?sound.ring([[1568,0,0.16],[2093,0.12,0.3]],0.05):sound.story(n)),bed:(n)=>sound.bed(n)},speech:()=>sound.speech,
      // A film keeps the mouse, as the game does: no pointer over the picture (styles.css › is-film).
      film:{take:()=>{letGo();if(running&&!paused&&matchMedia('(pointer: fine)').matches)lockPointer();},held:()=>paused,pause:()=>pause(true)}});
    // The rest of the café comes in while the game is already on: what it blocks, and the ways round it.
    upgrades=createUpgrades(k);
    machines=createMachines(k);
    radio=createRadio(k);
    deckSets=createUpstairs(k);
    placePlayer();
    progress(0.63);
    await initPhysics();
    progress(0.7);
    fire.prepare(phys);
    pouring=createPouring({k,lab,glassware,cold,sound,physics:()=>phys,label:(name)=>labelOf(name),onDone:poured,say:flash,
      v60Busy:()=>recipe===RECIPES.pourover});
    k.fx.shatter?.films?.prepare(pouring.vessels,phys?.apart());
    cold.connect({phys,vessels:pouring.vessels,below:pouring.below,overflow:pouring.overflow,glass:lab.iceGlass()});
    await warmUp();
    // Only now, with the game about to be on: asked for sooner, the street and the sea were read
    // and sent to the graphics card in the middle of the loading, and made it a third longer.
    k.loadLater().then(()=>{moreColliders();customers?.reroute();});
    setStatus('');
    return k;
  }

  // Without Rapier the props are just decor.
  function initPhysics() {
    return createPhysics(k, { sound, onBreak: broke, onSettle: settled, extra: [...lab.bodies(), extinguisher.body, { name: 'Torch', mat: 'metal', mass: .23, push: true },
      { name: 'IceGlass', mat: 'glass', mass: .3, push: true, rise: .055, load: () => { const s = cold.stats(); return (s.ml + s.grams) / 1000; } }],
      isAnimating: node => tweens.some(t => t.obj === node) || lab.animating(node) || cold.animating(node) })
      .then((p) => { phys = p; })
      .catch((err) => { console.info('[kitchen] physics unavailable:', err?.message || err); });
  }

  // The slow work, done once while the loading text is up: cut everything that can break and
  // draw the whole kitchen, so nothing is compiled or sent to the graphics card mid-game.
  async function warmUp() {
    const pieces = [], alone = root.classList.contains('is-direct'), t0 = performance.now();
    const say = (part) => { progress(part); if (!alone) status.textContent = t('Getting the kitchen ready… {n} %', { n: Math.round((part - 0.7) / 0.3 * 100) }); };
    const cut = await k.fx.shatter?.prepare?.(phys?.breakables() ?? [], phys?.apart(), (batch) => pieces.push(...batch), (part) => say(0.7 + 0.1 * part));
    const t1 = performance.now();
    k.resize?.();
    fire?.sim.warm();
    await k.warm?.(pieces, (part) => say(0.8 + 0.2 * part));
    progress(1);
    console.info(`[kitchen] ready: ${cut?.count ?? 0} things cut in ${Math.round(t1 - t0)} ms (the slowest, ${cut?.worst ?? ''}: ${Math.round(cut?.most ?? 0)} ms), drawn once in ${Math.round(performance.now() - t1)} ms`);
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
  let fast = false;             // Shift is held: the player runs
  let bounds = null, rooms = [];
  let upstairs = false, residence, storeroom;
  const doorsHere = () => {
    if (upstairs) return residence;
    const {x,z}=k.camera.position;
    if (z<2 && x<2.62) return null;  // the solid kitchen side wall
    return storeroom;
  };
  const blocks = [];
  const stools = ['Kitchen_BarStool_1','Kitchen_BarStool_2'];
  const stoolBox = new THREE.Box3();

  // Optional free-play inspection route. The normal story and practice
  // entrances retain their original cameras and number-key bindings.
  const visitPoints = [
    [-3.91,1.25,.91,-.23,true],
    [-5.18,-4.04,.48,-.36,true],
    [-3.91,2.71,-2.48,-.18,true],
    [-8.15,.82,-1.24,-.19,false],
    [-5.34,9.84,0,.35,false],
    [1.05,9.45,.32,-.16,false],
    [1.88,4.84,-1.59,-.49,false],
    [.95,-.52-BACK,1.56,-.06,false],
    [.8,7.62,2.87,-.08,false]
  ];
  function visit(index) {
    const mural = params.get('visita') === 'mural' ? [-.72,8.31,1.594,-.05,false] : [7.72,8.87,1.48,-.08,false];
    const stock = [3.21,2.63,-.065,-.12,false];
    const [x,z,yaw,pitch,roof] = index === 'almacen' ? stock : index === 9 ? mural : visitPoints[index];
    upstairs = roof;
    const level = roof ? lookoutHeight(x,z) : (residenceFloor(x,z) ?? terraceHeight(x,z));
    k.camera.position.set(x,EYE+level,z);
    look.yaw = yaw;
    look.pitch = pitch;
    applyLook();
  }
  function placePlayer() {
    if (tour && method === 'free' && residence) {
      const mode = params.get('visita');
      if (mode === 'almacen') return visit(mode);
      return visit(mode === 'salon' ? 6 : mode === 'mural' || mode === 'terraza' ? 9 : 0);
    }
    upstairs = false;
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
  }
  // Seated, the body stays as the chair faces: the view turns as far as a neck and shoulders do.
  const NECK_SEATED = 1.75;
  let ahead = null;             // the yaw of the view straight ahead of the seat, while seated
  function applyLook() {
    look.pitch = Math.max(-1.35, Math.min(1.35, look.pitch));
    if (ahead !== null) {
      const off = Math.atan2(Math.sin(look.yaw - ahead), Math.cos(look.yaw - ahead));
      look.yaw = ahead + Math.max(-NECK_SEATED, Math.min(NECK_SEATED, off));
    }
    k.camera.quaternion.setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ'));
  }

  // The room's floor plan: the edges of the floor bound it, and anything standing on the
  // floor (counters, island, stools) blocks the way. What is hidden does not: the effects
  // keep invisible meshes in the middle of the room to prepare their shaders.
  const padded = (name, box, r = RADIUS) => ({ name, minX: box.min.x - r, maxX: box.max.x + r, minZ: box.min.z - r, maxZ: box.max.z + r });
  const SLIM = 0.2;         // ...and for the furniture of the room, whose aisles are narrow
  function buildColliders() {
    k.scene.updateMatrixWorld(true);          // the fridge door has only just been hung
    const floor = new THREE.Box3().setFromObject(k.nodes.Kitchen_Floor ?? k.scene), edge = RADIUS + 0.05;
    bounds = { minX: floor.min.x + edge, maxX: floor.max.x - edge, minZ: floor.min.z + edge, maxZ: floor.max.z - edge };
    // The rest of the café (models/cafe.glb): more floor to walk on, as rectangles that overlap
    // (`walk_*`, in Blender's x and y), and boxes that block the way (`col_*`).
    rooms = [bounds];
    residence = k.nodes.BuenavistaResidence?.controller;
    storeroom = k.nodes.Cafe_Storeroom?.controller;
    if (residence) { rooms.push(...residence.rooms); blocks.push(...residence.ground); }
    const box = new THREE.Box3();
    k.scene.traverse((o) => {
      const r = o.userData.rect;
      if (o.name.startsWith('walk_') && r) rooms.push({ minX: r[0], maxX: r[2], minZ: -r[3], maxZ: -r[1] });
      if (o.isMesh && o.name.startsWith('col_')) { box.setFromObject(o); blocks.push(padded(o.name, box, SLIM)); return; }
      if (o.userData.cafe) return;
      if (!o.isMesh || o.userData.backdrop || !shown(o)) return;
      for(let p=o;p;p=p.parent)if(p.name.startsWith('Kitchen_BarStool_'))return;
      box.setFromObject(o);
      const h = box.max.y - box.min.y, w = box.max.x - box.min.x, d = box.max.z - box.min.z;
      const floorStanding = box.min.y < 0.25 && h > 0.4 && h < 2.4;
      if (floorStanding && Math.min(w, d) > 0.12) blocks.push(padded(o.name, box));      // the walls are thin
    });
  }
  // Boxes that block the way in a part of the café that came in later.
  function moreColliders() {
    const box = new THREE.Box3();
    k.scene.updateMatrixWorld(true);
    k.scene.traverse((o) => { if (o.isMesh && o.name.startsWith('col_') && !blocks.some((b) => b.name === o.name)) { box.setFromObject(o); blocks.push(padded(o.name, box, SLIM)); } });
  }
  // What blocks the way right now: the furniture, and the stools wherever they are.
  function solids() {
    const list = [...blocks];
    if (world) list.push(...world.clutter());
    for (const name of stools) {
      if (holding === name || !k.nodes[name]) continue;
      stoolBox.setFromObject(k.nodes[name]);
      if (stoolBox.min.y < 1.55) list.push(padded(name, stoolBox));
    }
    return list;
  }
  // How far inside a box a point is, and how far outside the room: 0 when it is clear.
  const depth = (b, x, z) => Math.max(0, Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z));
  const outside = (x, z) => Math.min(...rooms.map((r) => Math.max(0, r.minX - x, x - r.maxX, r.minZ - z, z - r.maxZ)));
  const free = (x, z, solid = solids()) => !outside(x, z) && !solid.some((b) => depth(b, x, z)) && (!storeroom || storeroom.clear(x,z));
  // A step may not go into anything, nor deeper into what already surrounds the player: with a
  // stool set down at their feet, they can still walk away from it.
  const canStep = (solid, x0, z0, x, z) => outside(x, z) <= outside(x0, z0) && (!storeroom || storeroom.clear(x,z)) && solid.every((b) => depth(b, x, z) <= depth(b, x0, z0));
  // The stick of a touch screen (below): how far it is pushed, -1 to 1 each way.
  const pad = { x: 0, y: 0 };
  const moving = () => Math.hypot(pad.x, pad.y) > 0.3 || ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some((c) => keys.has(c));
  /* ---- The white edge on what the step needs --------------------------------
     A shell just outside the thing, drawn from behind, that fades in and out: it shows through
     nothing and costs a few draw calls. */
  const edge = { name: '', shells: [], t: 0 };
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false });
  edgeMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(normal) * 0.0045;');
  };
  function edgeRoot(name) {
    if (!name) return null;
    if (name === 'BrewStation') return lab.kit?.main ?? null;
    if (name === 'Chiller') return k.nodes.Chiller ?? null;
    return k.nodes[name === 'Scale' && k.nodes.Scale_Display ? 'Scale' : name] ?? null;
  }
  // While it runs into a vessel, the white wash on that vessel would hide how full it is getting.
  const filling = () => tilting && pouring.engaged;
  function outline(dt) {
    const want = running && recipe && !recipe.free && step < recipe.steps.length && !recipe.steps[step]?.auto && !sitting ? wanted() : '';
    if (want !== edge.name) {
      for (const sh of edge.shells) sh.parent?.remove(sh);
      edge.shells = []; edge.name = want ?? '';
      const root = edgeRoot(want);
      if (root) {
        const found = [];
        root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry?.attributes.normal && !o.name.startsWith('FX_') && !/shadow/i.test(o.name) && found.length < 80) found.push(o); });
        for (const o of found) {
          const sh = new THREE.Mesh(o.geometry, edgeMat);
          sh.name = 'FX_edge'; sh.layers.mask = o.layers.mask; sh.raycast = () => {}; sh.renderOrder = 5;
          o.add(sh); edge.shells.push(sh);
        }
      }
    }
    edge.t += dt;
    edgeMat.opacity = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(edge.t * 5.5));
    const on = !busy && !filling();
    for (const sh of edge.shells) sh.visible = on && sh.parent.visible;
  }

  /* ---- Sitting down ------------------------------------------------------
     Any free chair, stool or sofa of the room: E in front of it sits, E again or a step gets up. */
  let sitting = null;           // { name, x, z, top, back: [x, z] }
  const gaze = () => [-Math.sin(look.yaw), -Math.cos(look.yaw)];
  function seatAhead() {
    if (upstairs || sitting || carrying || holding || look.pitch > -.16 || !customers?.seatNear) return null;
    const p = k.camera.position, [dx, dz] = gaze();
    return customers.seatNear(p.x, p.z, dx, dz);
  }
  // Somebody to talk to, or something left in the room to clear away (idle/world.js).
  // The three goes at the light board of the logistics room (idle/world.js › mend), and its door once there is light.
  const boardSays = (step) => [t('E: open the light board'), t('E: change the blown fuses'), t('E: throw the main switch'), t('E: close the light board'), t('E: open the light board')][step];
  function thingAhead() {
    if (upstairs || sitting || carrying || holding || !world || !cafe.open()) return null;
    const p = k.camera.position, [dx, dz] = gaze();
    return world.ahead(p.x, p.z, dx, dz, look.pitch);
  }
  function ambientAction() {
    const near = thingAhead();
    if (near?.talk) return t('E: talk');
    if (near?.window) return t('E: open the shutters');
    if (near?.board !== undefined) return boardSays(near.board);
    if (near?.dirt) return t({ spill: 'E: wipe up the coffee', crumbs: 'E: sweep up the crumbs', prints: 'E: mop the footprints', cup: 'E: pick up the cup', sand: 'E: sweep up the sand', table: 'E: wipe the table' }[near.dirt.kind]);
    if (near?.tidy) {
      if (/Boards/.test(near.tidy)) return t('E: remove the boards');
      if (/Newspapers/.test(near.tidy)) return t('E: take down the newspapers');
      if (/Grime/.test(near.tidy)) return t('E: sweep up debris');
      if (/Bulb/.test(near.tidy)) return t('E: repair the light');
      if (/Sheet/.test(near.tidy)) return t('E: remove the cover');
      if (/Boxes$/.test(near.tidy)) return t('E: remove the boxes');
      if (/Corner$/.test(near.tidy)) return t('E: remove the boxes and bucket');
      return t('E: clear this away');
    }
    return seatAhead() ? t('E: sit down') : '';
  }
  function sitDown(seat) {
    if (!customers.take(seat.name)) return false;
    const p = k.camera.position;
    sitting = { ...seat, back: [p.x, p.z], floor: p.y - EYE };
    look.yaw = ahead = Math.atan2(-seat.fx, -seat.fz); look.pitch = -0.12;
    applyLook();
    flash(t('E or a step to get up'), 2600);
    sound.chair();
    return true;
  }
  function standUp() {
    if (!sitting) return false;
    customers.free(sitting.name);
    k.camera.position.x = sitting.back[0]; k.camera.position.z = sitting.back[1];
    sitting = null; ahead = null;
    sound.chair();
    return true;
  }
  // The eye settles on the seat, or comes back up; and a word when a seat is in reach.
  function settle(dt) {
    const p = k.camera.position, a = Math.min(1, dt * 7);
    if (sitting) {
      p.x += (sitting.x - sitting.fx * 0.04 - p.x) * a; p.z += (sitting.z - sitting.fz * 0.04 - p.z) * a;
      p.y += (sitting.top + 0.74 - p.y) * a;
      return;
    }
    const ground = EYE + (upstairs ? lookoutHeight(p.x,p.z) : k.nodes.Terrace_Turf ? (residenceFloor(p.x,p.z) ?? terraceHeight(p.x,p.z)) : 0);
    if (hop.up > 0 || hop.v > 0) {
      // A jump: up and down again over the floor, wherever the feet have gone meanwhile.
      hop.v -= GRAVITY * dt;
      hop.up = Math.max(0, hop.up + hop.v * dt);
      if (hop.up === 0) { hop.v = 0; sound.step?.(); }
      p.y = ground + hop.up;
    } else if (upstairs) p.y = ground;
    else p.y += (ground - p.y) * a;
  }

  const STRIDE = 0.7;       // metres between two footfalls
  let strode = STRIDE * 0.6;
  // Space: a small jump. It clears nothing (the walls and the counters stand as they are).
  const hop = { up: 0, v: 0 };
  function jump() {
    if (sitting || hop.up > 0 || hop.v > 0 || cardOpen?.()) return;
    hop.v = JUMP;
  }
  function walk(dt) {
    if (sitting) { if (moving()) standUp(); return; }
    const pace = SPEED * (fast || pad.run ? RUN : 1);        // Shift, or the stick pushed past its ring: run
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - pad.y;
    const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + pad.x;
    if (!f && !s) return;
    const sin = Math.sin(look.yaw), cos = Math.cos(look.yaw);
    const len = Math.max(1, Math.hypot(f, s));      // the stick can ask for less than a full step
    const dx = ((-sin * f) + (cos * s)) / len * pace * dt;
    const dz = ((-cos * f) - (sin * s)) / len * pace * dt;
    const p = k.camera.position, solid = solids();
    // Check each axis for sliding, using only the obstacles on the current storey.
    function stepTo(x,z) {
      const action = k.nodes.Lookout_Stairs ? lookoutStep(upstairs,p.z,x,z) : 'ground';
      if (action === 'blocked') return;
      if (action === 'stay' && residence && !residence.clear(x,z)) return;
      if (action === 'ground' && !canStep(solid,p.x,p.z,x,z)) return;
      if (action === 'ground' && world?.blocks(p.x,p.z,z)) return;      // the half door, for the moment it takes to push it
      upstairs = action === 'stay' || action === 'enter';
      p.x = x;
      p.z = z;
    }
    const x0 = p.x, z0 = p.z;
    stepTo(p.x+dx,p.z);
    stepTo(p.x,p.z+dz);
    // A footfall for every stride really walked (none against a wall).
    if ((strode += Math.hypot(p.x - x0, p.z - z0)) > STRIDE) { strode = 0; sound.step(false, Math.min(1, 0.6 + 0.4 * len)); }
  }

  /* ---- What is under the crosshair -------------------------------------- */
  const ray = new THREE.Raycaster();
  ray.far = REACH;
  ray.layers.enableAll();       // render.js keeps the moving parts on their own light layer
  const centre = new THREE.Vector2(0, 0);
  function aimed(physical = false) {
    const goal = physical ? null : wanted();
    aimedMesh = null;
    ray.setFromCamera(centre, k.camera);
    ray.camera = k.camera;
    const hits = ray.intersectObjects(within(ray.ray.origin, REACH), false);
    for (const h of hits) {
      const o0 = h.object;
      if (!o0.isMesh || !shown(o0)) continue;        // hidden parts and effect sprites have no body
      if (holding && k.nodes[holding]?.getObjectById(o0.id)) continue;
      aimedMesh ??= o0;
      // What the step wants counts as a whole, with the lid, the basket or the spoon on it.
      if (goal && !holding && lab?.piece(goal) && k.nodes[goal].getObjectById(o0.id)) return goal;
      for (let o = o0; o; o = o.parent) {
        const part = o.userData.part || o.name;
        if (phys?.isProp(o.name)) return o.name;
        if (screwedOn(part)) continue;
        if (PARTS[part]) {
          if(physical && !phys?.has(part))continue;
          const alias=PARTS[part].alias;
          if(!physical && alias && alias===goal)return alias;
          return phys?.has(part) ? part : alias || part;
        }
        if(phys?.has(part))return part;
      }
      if (seeThrough(o0)) continue;                 // decorative glass: aim through it
      return null;                                  // the first solid thing hides the rest
    }
    return null;
  }

  // The meshes a hand could reach from `from`: the ray is tried against these only. (three.js
  // tests every triangle of whatever the ray's line crosses, however far away it is.)
  const nearby = [], ball = new THREE.Sphere();
  function within(from, reach) {
    nearby.length = 0;
    k.scene.traverseVisible((o) => {
      if (!o.isMesh || o.userData.cafe || o.userData.backdrop) return;
      if (o.isInstancedMesh || o.isSkinnedMesh) { nearby.push(o); return; }
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      if (ball.center.distanceTo(from) - ball.radius <= reach) nearby.push(o);
    });
    return nearby;
  }

  function seeThrough(o) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    return !!m && (m.transparent && m.opacity < 0.6 || m.transmission > 0.5);
  }
  function shown(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }
  // The top of the moka pot, while it is screwed on, and the funnel inside it: no hand can lift them off.
  const screwedOn = (part) => (part === 'MokaPot_Top' || part === 'MokaPot_Funnel') &&
    k.nodes[part].parent === k.nodes.MokaPot && k.nodes.MokaPot_Top.parent === k.nodes.MokaPot;

  // The steps that carry something by hand: what, and where to.
  const ERRANDS = {
    beans: ['BeanJar', 'Grinder'], 'pf-grinder': ['Portafilter', 'Grinder'], 'pf-machine': ['Portafilter', 'Espresso'],
    'cup-grinder': ['DosingCup', 'Grinder'], grounds: ['DosingCup', 'V60_Dripper'], 'grounds-press': ['DosingCup', 'FrenchPress'],
    'moka-grounds': ['DosingCup', 'MokaPot'], 'moka-hob': ['MokaPot', 'Hob'],
  };
  const errand = () => ERRANDS[recipe?.steps[step]?.id];
  // What the step carries is in hand, also if it was picked up with Shift+E.
  const onErrand = () => !!holding && holding === errand()?.[0];

  function wanted() {
    const id = recipe?.steps[step]?.id, pour = pourStep();
    if (pour) return holding === pour.source ? pour.target : pour.source;
    if (errand()) return errand()[onErrand() ? 1 : 0];
    if(id==='work'){
      const action=recipe.steps[step].action;
      if(action==='ColdWater'||action==='CubedIce')return action;
      if(action==='chill')return 'Chiller';
      return 'BrewStation';
    }
    if(id==='dial')return recipe.kit==='turkish'?'BrewStation':'Grinder';
    return { heat: 'Kettle', grind: 'Grinder_Button', 'grind-cup': 'Grinder_Button', 'grind-coarse': 'Grinder_Button', 'grind-lab': 'Grinder_Button',
      brew: 'Espresso_Button', tare: 'Scale', steep: 'FrenchPress', plunge: 'FrenchPress', 'moka-open': 'MokaPot', 'moka-close': 'MokaPot',
      'hob-on': 'Hob_Button' }[id] ?? null;
  }

  /* ---- The tool of the step, in white ----------------------------------- */
  // Only the tool of the step in hand is washed in white, and it pulses: the next one lights up
  // when its step comes. The wash is a second skin over each mesh: no material of the kitchen is
  // touched, so what the brew does to them (coffee, soot, cracks) goes on as before.
  const glow = { shells: [], on: false,
    now: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false }) };
  const STEP_TOOL = { heat: 'Kettle', grind: 'Grinder_Button', 'grind-cup': 'Grinder_Button', 'grind-coarse': 'Grinder_Button', 'grind-lab': 'Grinder_Button',
    brew: 'Espresso_Button', tare: 'Scale', steep: 'FrenchPress', plunge: 'FrenchPress', 'moka-open': 'MokaPot', 'moka-close': 'MokaPot', 'hob-on': 'Hob_Button', dial: 'Grinder' };
  // [the name wanted() gives, the node that carries it], the most particular first.
  function toolsOf(r) {
    const names = new Set();
    for (const s of r.steps) {
      for (const n of ERRANDS[s.id] ?? []) names.add(n);
      const pour = s.id === 'work' ? null : (pours ??= counterPours())[s.id];
      if (pour) { names.add(pour.source); names.add(pour.target); }
      if (STEP_TOOL[s.id]) names.add(STEP_TOOL[s.id]);
      if (s.id === 'work' && ['ColdWater', 'CubedIce'].includes(s.action)) names.add(s.action);
    }
    for (const n of [...names]) if (n.endsWith('_Button')) names.add(n.replace(/_Button$/, ''));
    const list = [...names].filter((n) => k.nodes[n]).sort((a, b) => b.length - a.length).map((n) => [n, k.nodes[n]]);
    if (r.kit) for (const { node } of lab.pieces(r.kit)) list.push(['BrewStation', node]);
    return list;
  }
  function unpaint() {
    for (const { shell } of glow.shells) shell.parent?.remove(shell);
    glow.shells.length = 0;
    glow.on = false;
  }
  function paint() {
    unpaint();
    if (!recipe || recipe.free || !k) return;
    const done = new Set();
    for (const [tool, node] of toolsOf(recipe)) {
      node.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.name.startsWith('FX_') || /shadow/i.test(o.name) || done.has(o) || !o.geometry?.attributes?.position) return;
        if (o.material?.transparent && (o.material.opacity ?? 1) < 0.05) return;      // a helper nobody sees
        done.add(o);
        const shell = new THREE.Mesh(o.geometry, glow.now);
        shell.visible = false;
        shell.userData.shell = tool;
        shell.name = 'FX_glow';
        shell.layers.mask = o.layers.mask;
        shell.raycast = () => {};
        shell.renderOrder = 5;
        glow.shells.push({ shell, tool, host: o });
      });
    }
    for (const { shell, host } of glow.shells) host.add(shell);
    glow.on = true;
  }
  function glowTick(time) {
    if (!glow.on) return;
    const want = wanted(), alias = want && PARTS[want]?.alias;
    glow.now.opacity = 0.42 + 0.22 * Math.sin(time * 0.006);
    const on = running && !recipe?.free && step < recipe.steps.length && !filling();
    for (const s of glow.shells) s.shell.visible = on && (s.tool === want || (Boolean(alias) && s.tool === alias) || (want === 'Grinder' && s.tool === 'Grinder_Button'));
  }

  const labelOf = (name) => t(PARTS[name]?.label || propLabel(name));
  // "Label: what to do", both translated.
  const doing = (name, what) => `${labelOf(name)}: ${low(what)}`;
  function describe(name) {
    if (carrying && holding === 'Extinguisher') {
      if (!extinguisher.ml) return t('Extinguisher empty · Restart to refill');
      const level = Math.ceil(extinguisher.remaining * 100) + '%';
      return extinguisher.firing ? '' : t('{thing}: hold the {button} to put the fire out',
        {thing:labelOf(holding) + ' · ' + level, button:t(BUTTON)});
    }
    if (carrying && holding === 'Torch') return fire.firing ? '' : t('{thing}: hold the {button} to light it', { thing: labelOf('Torch'), button: t(BUTTON) });
    const work = carrying && !pouring.engaged && freeUse(name);
    if (work) return doing(name, work.verb);
    if (carrying && !(name && name === wanted() && onErrand())) {
      const spec = pourStep(), mine = spec?.source === holding, over = mine && pouring.over(spec, aimedMesh) === spec.target;
      const into = spec && t(spec.label), button = t(BUTTON);
      if (mine && name === spec.target && !over && upset()) return t('{thing}: click to put it right', { thing: into });
      if (mine && !pouring.engaged && pouring.state().left <= 1) return t('{thing}: empty, click to set it down', { thing: labelOf(holding) });
      const live = pouring.readout(spec);
      if (live) return live;
      if (!pouring.engaged && fire?.power > .02 && pouring.loaded() && fire.aimed(k.camera.getWorldPosition(eye), k.camera.getWorldDirection(view))) return t('{thing}: hold the {button} to put the fire out', { thing: labelOf(holding), button });
      if (mine) return over ? t('{thing}: hold the {button} to pour {goal} {unit}', { thing: into, button, goal: spec.goal, unit: spec.unit })
        : t('{thing}: aim at the {target}', { thing: labelOf(holding), target: low(spec.label) });
      const under = pouring.over(null, aimedMesh);
      if (under) return t('{thing}: hold the {button} to pour', { thing: labelOf(under), button });
      const shut = pouring.covered(aimedMesh);
      if (shut) return t('{thing}: covered, lift off what is on top to pour in', { thing: labelOf(shut) });
      if (holding === pourer) return doing(holding, 'Click to put it back');
      return doing(holding, phys?.has(holding) ? 'Set it down or hold to throw' : 'Put it back');
    }
    if (!name) return '';
    const job = freeUse(name);
    if (job) return doing(name, job.verb);
    if(name===wanted()&&recipe.steps[step]?.id==='dial')return t('Choose grind · 1–7');
    if(name==='BrewStation'&&name===wanted())return say(recipe.steps[step].text);
    if (phys?.has(name) && !holding && name!==wanted()) return doing(name, 'Pick up');
    if(!PARTS[name])return labelOf(name);
    const part = PARTS[name];
    const id = recipe?.steps[step]?.id;
    if (name === 'Kettle' && id === 'heat') return doing(name, 'Switch on');
    if (name === wanted() && pourStep() && id !== 'moka-serve') return doing(name, 'Pick up');
    if (name === 'V60_Dripper' && holding === 'DosingCup') return doing(name, 'Tip the grounds in');
    if (name === 'Grinder' && holding === 'DosingCup') return doing(name, 'Set it under the chute');
    if (name === 'FrenchPress') {
      if (holding === 'DosingCup') return doing(name, 'Tip the grounds in');
      if (id === 'steep') return doing(name, 'Lid on, steep 4 min');
      if (id === 'plunge') return doing(name, 'Press the plunger');
      if (id === 'serve') return doing(name, 'Pick up');
    }
    if (name === 'MokaPot') {
      if (id === 'moka-open') return doing(name, 'Unscrew it');
      if (holding === 'DosingCup') return doing(name, 'Fill the funnel');
      if (id === 'moka-close') return doing(name, 'Screw the top on');
      if (id === 'moka-hob') return doing(name, 'Pick up');
      if (id === 'moka-serve') return doing(name, hobLit ? 'Take it off the heat' : 'Pick up');
    }
    if (name === 'Hob' && holding === 'MokaPot') return doing(name, 'Set the moka pot on it');
    if (CARRY[name] && canCarry(name)) return doing(name, 'Pick up');
    if (holding && (name === 'Grinder' || name === 'Espresso')) {
      return `${labelOf(name)}: ${t(holding === 'BeanJar' ? (name === 'Grinder' ? 'Pour beans in' : 'Not here') : (name === 'Grinder' ? 'Set it under the grinder' : 'Lock it in'))}`;
    }
    return doing(name, part.verb);
  }

  /* ---- Using things ----------------------------------------------------- */
  // `key`: with the E key, which takes the order that waits whatever is in front; the button of the mouse uses what it looks at.
  function use(key = false) {
    if (busy && snatch()) return;
    if (standUp()) return;
    if (!busy && !holding && !carrying && doorsHere()?.toggle(k.camera.position,look.yaw,look.pitch)) { sound.story('door'); return; }
    // An order waiting to be taken: a click on the order screen takes it.
    if (!busy && !again.hidden && cafe.open() && !carrying && atOrderScreen() && nextOrder()) { sound.page(); return; }
    if (!busy && !aimed()) {
      const near = thingAhead();
      if (near?.talk) { cafe.talkTo(near.talk); return; }
      if (near?.tidy) { if (cafe.tidy(near.tidy)) { if (/Sheet/.test(near.tidy)) sound.cloth(0.7); else sound.hit('wood', 0.35); } else sound.deny(); return; }
      if (near?.dirt) { if (cafe.wipe(near.dirt.at)) sound.cloth(0.8); else sound.deny(); return; }
      if (near?.window) { if (cafe.openWindow()) sound.story('door'); return; }
      if (near?.board !== undefined) { sound.click(); if (world.mend()) { sound.story('screen'); cafe.mend(); if (running && card.classList.contains('is-waiting')) hold(); } return; }
      const seat = seatAhead();
      if (seat && sitDown(seat)) return;
      if (!tillAhead() && canTake() && nextOrder()) { sound.page(); return; }
    }
    if (key && !tillAhead() && canTake() && nextOrder()) { sound.page(); return; }
    if (busy || !recipe || fire?.firing || extinguisher?.firing) return;
    sound.unlock();
    if (pouring.engaged && tilting) return;               // both hands on the pour
    // The till, when nothing stands between it and the eye: the shop.
    if (!carrying && tillAhead() && cafe.shop()) return;
    const job = freeUse(aimed());
    if (job) { if (job.wait) flash(t(job.wait), 3600); else { if (carrying) letLoose(); job.run(); } return; }
    const gone = lost();
    // In hand: over the vessel of this step, the right button pours. A click on the next thing
    // the recipe needs sends back what was poured from; any other click sets it down.
    if (carrying && onErrand() && aimed() === wanted() && !gone) letLoose();
    if (carrying) {
      const spec = pourStep(), at = aimed(), over = pouring.over(spec, aimedMesh);
      if (spec && holding === spec.source && (at === spec.target || over === spec.target)) {
        if (gone) { tellLost(gone); return; }
        const tell = () => flash(t('Hold the {button} to pour. Let go to stop.', { button: t(BUTTON) }), 4000);
        if (over === spec.target) tell();
        else if (upset()) gather(tell);                               // it was knocked over, or is not in its place
        else if (pouring.state().left <= 1) sendHome();               // empty: it is full again when it is picked up
        else flash(t('Aim at the {target} and hold the {button} to pour.', { target: low(spec.label), button: t(BUTTON) }), 4000);
        return;
      }
      if (holding === pourer && at && at === wanted()) { sendHome(use); return; }
      if (holding === pourer && (lab.piece(holding) || !phys?.has(holding))) sendHome();
      else if (phys?.has(holding)) setDown(); else putBack();
      return;
    }
    const name = aimed();
    if (!name) return;
    const stage=recipe.steps[step];
    if (gone && name === wanted()) { tellLost(gone); return; }
    if (pourStep() && name === wanted()) return takePourer(pourStep());
    if(!holding&&stage?.id==='dial'&&(name===wanted()||name==='Grinder_Button')){
      chooseGrade(Number(dial.value)%7+1);return;
    }
    if(!holding&&stage?.id==='work'&&name===wanted()&&(name==='BrewStation'||name==='Chiller')){
      const {action}=stage;
      const total=action==='settle'?4:parseInt(recipe.time,10);
      let mark=-1;
      gather(()=>{
        busy=true;
        lab.run(action,()=>{busy=false;flash('',0);next();},part=>{
          const at=Math.floor(part*total*60);
          if(mark===at)return;mark=at;
          const hours=recipe.time.endsWith('h');
          flash(t(hours?'Hours':'Minutes')+' · '+Math.floor(at/60)+':'+String(at%60).padStart(2,'0')+' / '+recipe.time,0);
        });
      });
      return;
    }
    if(!holding && name==='Chiller'){
      busy=true;
      sound.click();const from=cold.door.rotation.y,to=from>0?0:1.52;
      animate(.56,t=>{cold.door.rotation.y=from+(to-from)*t;if(t===1)busy=false;});
      return;
    }
    // The keys of the dispenser: when the recipe asks for it the glass is brought back first, and it
    // waits for the last drop. At any other time they only open the tap.
    if(!holding && (name==='ColdWater'||name==='CubedIce')){
      if(name!==wanted()){cold.run(name);return;}
      gather(()=>{busy=true;cold.run(name,()=>{busy=false;next();},recipe.water);});
      return;
    }
    if(!holding && !busy && name!==wanted() && phys?.has(name)){grab(name);return;}
    const want = wanted();
    if (name !== want && CARRY[name] && canCarry(name)) { carry(name); return; }
    if (name !== want) {
      if (recipe.free) return;
      flash(name === 'Cup' ? t('The cup waits on the drip tray.') : t('Not yet: {step}', { step: low(recipe.steps[step]?.text || 'Recipe complete') }));
      return;
    }
    gather(() => {
      if (errand() && !onErrand()) return pickUp(errand()[0]);
      if (holding) cancelGripTween(k.nodes[holding]);
      ACTS[stage.id]?.();
    });
  }
  // What each step of the counter does, once everything it works with is in its place.
  const ACTS = {
    heat: () => heat(), beans: () => pourBeans(),
    'pf-grinder': () => place('Portafilter', 'anc_grinder_pf', next), grind: () => grind(),
    'pf-machine': () => place('Portafilter', 'anc_espresso_group', next), brew: () => brew(),
    'cup-grinder': () => place('DosingCup', k.nodes.anc_grinder_cup ? 'anc_grinder_cup' : 'anc_grinder_pf', next),
    'grind-cup': () => grind('DosingCup'), 'grind-coarse': () => grind('DosingCup'), 'grind-lab': () => grind('DosingCup'),
    grounds: () => tipGrounds(), tare: () => tare(),
    'grounds-press': () => tipIntoPress(), steep: () => steep(), plunge: () => plunge(),
    'moka-open': () => mokaOpen(), 'moka-grounds': () => mokaGrounds(), 'moka-close': () => mokaClose(),
    'moka-hob': () => mokaOnHob(), 'hob-on': () => hobOn(),
  };
  // Shift+E, or a long press on a touch screen: take whatever is there. What this step pours from is
  // taken the same way as with a click, so the hob goes off and the lids come off.
  function seize() {
    if (busy && snatch()) return;
    const name = aimed(true), spec = pourStep();
    if (busy || holding || !phys?.has(name)) return;
    if (spec?.source === name) takePourer(spec); else grab(name);
  }
  // While the lamp of the siphon heats it, the siphon can be taken away, flame and all: the step
  // stops there and starts again when it is asked for.
  function snatch() {
    if (holding || !fire?.lit || !lab.stage || recipe?.kit !== 'siphon') return false;
    const name = aimed(true);
    if (lab.piece(name)?.kit !== 'siphon' || !phys?.has(name)) return false;
    const lit = lab.lamp().flame;
    lab.cancel(); busy = false; flash('', 0);
    lit.visible = true;
    grab(name);
    return true;
  }
  // From carried for its own sake to carried for the step.
  function letLoose() {
    pouring.end();
    carrying = tilting = vessel = false; pourer = null;
    gripBase.identity(); clearGrip();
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
      rotatedOffset.copy(centreOffset).applyQuaternion(gripRotation).applyQuaternion(handFrame);
      grip.addScaledVector(rotatedOffset,-inspect);
    }
    return grip;
  }
  function pickUp(name) {
    const n = k.nodes[name];
    holding = name;
    phys?.follow(name,true);thrownTools.delete(name);
    handPos.copy(HAND);normalReach=-HAND.z;
    vessel=false;gripBase.identity();
    clearGrip();frameHand();
    n.getWorldPosition(lastHand);
    k.camera.attach(n);
    const e = phys?.entry(name);
    sound.pickup(e?.matName ?? CARRY[name], name, e?.radius);
    tween(n, { pos: handTarget().clone(), quat: handFrame.clone() }, 0.35/handling(name));
    refresh();
  }
  function place(name, anchor, then) {
    const n = k.nodes[name], a = k.nodes[anchor];
    busy = true;
    k.scene.attach(n);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    a.getWorldPosition(pos); a.getWorldQuaternion(quat);
    holding = null;
    tween(n, { pos, quat }, 0.55, () => { a.parent.attach(n); leaveAt(name); sound.place(name === 'Portafilter' ? 'metal' : 'ceramic'); busy = false; then?.(); });
  }
  // The grams a recipe grinds: its own, or those of the counter methods (30 coarse, 15 in the cup, 18).
  function dose(into) {
    if(recipe.free)return into==='DosingCup'?15:18;
    const asks=(id)=>recipe.steps.some((s)=>s.id===id);
    return recipe.grams??(asks('grind-coarse')?30:asks('grind-cup')?15:18);
  }
  function pourBeans(then=next) {
    const jar=k.nodes.BeanJar,home=start.get('BeanJar'),grinder=k.nodes.Grinder;
    const beans=(name)=>k.fx.grind.coffeeKg(name)*1000,need=dose()*1.04+(recipe.free?beans('Grinder'):0);
    if(beans('BeanJar')+beans('Grinder')<need*1.2)k.fx.grind.refillJar();     // the player has spilled some
    busy=true;
    k.scene.attach(jar);
    const opening=grinder.localToWorld(new THREE.Vector3(0,.38,0));
    const frame=grinder.getWorldQuaternion(new THREE.Quaternion());
    const upright=opening.clone().add(new THREE.Vector3(-.16,.053,0).applyQuaternion(frame));
    // Tipped by an angle, with the lip always over the opening.
    const tipped=(angle)=>{
      const quat=frame.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-angle));
      return {quat,pos:opening.clone().add(new THREE.Vector3(0,.047,0)).sub(new THREE.Vector3(.048,.168,0).applyQuaternion(quat))};
    };
    k.fx.grind.setHopperOpen(true);
    tween(jar,{pos:upright,quat:frame},.34,()=>{
      k.fx.grind.setJarOpen(true);
      tween(jar,tipped(2.35),.42,()=>{
        sound.beans(.85);
        const back=()=>tween(jar,{pos:upright,quat:frame},.32,()=>{
          k.fx.grind.setJarOpen(false);k.fx.grind.setHopperOpen(false);
          holding=null;home.parent.attach(jar);
          tween(jar,{pos:home.pos,quat:home.quat},.4,()=>{busy=false;then();});
        });
        // The jar tips on until the hopper holds what the recipe grinds.
        let turns=0;
        const more=()=>{
          if(++turns>16||beans('Grinder')>=need)return back();
          if(turns%5===0)sound.beans(.85);
          tween(jar,tipped(Math.min(2.95,2.35+turns*.045)),.15,more);
        };
        tween(jar,tipped(2.35),.85,more);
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
  function grind(into = 'Portafilter') {
    busy = true;
    press('Grinder_Button');
    const secs = 4;
    const grams=dose(into);
    effect('grind', secs, into, grams);
    sound.grinder(true);
    // Ground at another setting than the recipe's: the cup is made all the same, and on a paid order it is a
    // mistake, which takes from the tip (economy.js › tipShare). The dial was right when the order began.
    if(!recipe.free&&recipe.grade&&grade!==recipe.grade){cafe.mistake();flash(t('For {name} choose {n} · {grade}.',{name:t(recipe.name),n:recipe.grade,grade:low(GRADES[recipe.grade-1])}));}
    else flash(t('Grinding {g} g · {grade}…',{g:grams,grade:low(GRADES[grade-1])}));
    after(secs, () => { sound.grinder(false); busy = false; next(); });
  }
  function brew() {
    busy = true;
    press('Espresso_Button');
    const secs = 6;                                     // the game's shot runs fast; the recipe says 27 s
    effect('brew', secs);
    sound.pump(true);
    flash(t('Pulling the shot…'));
    const c = k.nodes.Cup_Coffee;
    if (hasLiquids() && recipe.free) freeShot(secs);
    else if (hasLiquids()) fillTo('Cup_Coffee', 0.85, secs, 0.6);
    // The liquid is wider at the top than at the bottom of the cup: narrow it as it
    // flattens (0.86 = bottom/top radius) so a low fill never pokes through the cup wall.
    else if (c) { c.visible = true; c.scale.set(0.86, 0.02, 0.86); tween(c, { scale: new THREE.Vector3(1, 1, 1) }, secs); }
    after(secs, () => { sound.pump(false); if (!recipe.free) effect('steam', true); busy = false; next(); });
  }

  /* ---- Free play ---------------------------------------------------------- */
  // No recipe and nothing to finish. What can be worked is worked with a click, in any order; all the
  // rest is picked up, poured, thrown, broken and burnt as in any brew. Shift+E always picks up.
  const FREE = { name: 'Free play', free: true, steps: [], facts: [], grade: 2, time: '',
    about: 'Nothing to brew and nothing to finish: pick up, pour, throw, break or burn whatever you like. The grinder, the machine, the hob and the pots work too. What breaks stays broken until you restart.' };
  const hereA = new THREE.Vector3(), hereB = new THREE.Vector3();
  const sits = (name, anchor) => !!k.nodes[anchor] && !isBroken(name) && k.nodes[name].parent === k.nodes[anchor].parent &&
    k.nodes[name].getWorldPosition(hereA).distanceTo(k.nodes[anchor].getWorldPosition(hereB)) < .02;
  const cupRest = () => (k.nodes.anc_grinder_cup ? 'anc_grinder_cup' : 'anc_grinder_pf');
  const underChute = () => (sits('Portafilter', 'anc_grinder_pf') ? 'Portafilter' : sits('DosingCup', cupRest()) ? 'DosingCup' : null);
  const CONE_PARTS = new Set(['V60_Dripper', 'V60_Server', 'Filter_Paper']);
  // What a click on this part does now: { verb, run }, or { verb, wait } with what is missing. Null: nothing special.
  function freeUse(name) {
    if (!recipe?.free || !name || busy) return null;
    const N = k.nodes, coffee = (what) => k.fx.grind.coffeeKg(what) * 1000, ml = (what, full) => (k.fx.liquid.getFill?.(what) ?? 0) * full;
    const job = (verb, run, wait = null) => (wait ? { verb, wait } : { verb, run });
    const lidOff = N.FrenchPress_Plunger.parent !== N.FrenchPress, open = N.MokaPot_Top.parent !== N.MokaPot, funnelIn = N.MokaPot_Funnel.parent === N.MokaPot;
    const water = ml('MokaPot_Water', 210), brewed = ml('MokaPot_Coffee', 209);
    if (holding === 'BeanJar' && name === 'Grinder') return job('Pour beans in', () => pourBeans(), isBroken('Grinder_Hopper') && 'The glass hopper is broken. Restart (Backspace) to get a new one.');
    if (holding === 'Portafilter') {
      if (name === 'Grinder') return job('Set it under the grinder', () => place('Portafilter', 'anc_grinder_pf', next), underChute() && 'Something is under the chute already.');
      if (name === 'Espresso') return job('Lock it in', () => place('Portafilter', 'anc_espresso_group', next));
    }
    if (holding === 'DosingCup') {
      const empty = coffee('DosingCup') < 1 && 'The dosing cup is empty: grind into it first.';
      if (name === 'Grinder') return job('Set it under the chute', () => place('DosingCup', cupRest(), next), underChute() && 'Something is under the chute already.');
      if (CONE_PARTS.has(name) && N.Filter_Paper.parent === N.V60_Dripper) return job('Tip the grounds in', tipGrounds, empty);
      if (name === 'FrenchPress' || name === 'FrenchPress_Plunger') return job('Tip the grounds in', tipIntoPress, empty);
      if (name === 'MokaPot_Funnel' || (name === 'MokaPot' && open)) return job('Fill the funnel', mokaGrounds, empty || (!open && 'Unscrew the moka pot first.'));
    }
    if (holding === 'MokaPot' && name === 'Hob') return job('Set the moka pot on it', mokaOnHob);
    if (holding) return null;
    if (name === 'Grinder_Button') {
      const into = underChute();
      return job('Press', () => grind(into), isBroken('Grinder_Hopper') ? 'The glass hopper is broken. Restart (Backspace) to get a new one.'
        : !into ? 'Set the portafilter or the dosing cup under the chute first.' : coffee('Grinder') < 2 && 'The hopper is empty: take the bean jar and pour some in.');
    }
    if (name === 'Espresso_Button') return job('Press', brew, !sits('Portafilter', 'anc_espresso_group') ? 'Lock the portafilter into the machine first.' : coffee('Portafilter') < 2 && 'The portafilter is empty: grind into it first.');
    if (name === 'Hob_Button') return job(hobLit ? 'Switch off' : 'Switch on', () => {
      flash('', 0);
      if (hobLit) { press('Hob_Button'); mokaOffHeat(); } else if (sits('MokaPot', 'anc_hob_slot') && !open && funnelIn && water > 40 && coffee('MokaPot_Funnel') > 2) hobOn();
      else { press('Hob_Button'); setHob(true); }
    });
    if (name === 'FrenchPress') {
      if (lidOff && !isBroken('FrenchPress') && !isBroken('FrenchPress_Plunger') && ml('FrenchPress_Coffee', 1) > .05) return job('Put the lid on', () => { busy = true; plungerOn(() => { busy = false; refresh(); }); });
      const home = start.get('FrenchPress_Plunger').pos;
      if (!lidOff && ml('FrenchPress_Coffee', 1) > .05 && coffee('FrenchPress') > 2 && N.FrenchPress_Plunger.position.distanceTo(home) < .004) return job('Press the plunger', plunge);
    }
    if (name === 'MokaPot' && !sits('MokaPot', 'anc_hob_slot')) {
      if (open && funnelIn) return job('Screw the top on', mokaClose);
      if (!open && brewed < 5 && (water < 40 || coffee('MokaPot_Funnel') < 2)) return job('Unscrew it', mokaOpen);
    }
    return null;
  }
  // The shot runs into whatever stands open under the spout; with nothing there, into the drip tray.
  function freeShot(secs) {
    const under = pouring.below(k.nodes.anc_stream_top.getWorldPosition(hereA));
    if (!under) return;
    if (under.name === 'Cup') { fillTo('Cup_Coffee', .85, secs, .6); return; }
    let had = 0;
    animate(secs, (u) => { const now = 60 * u; under.add(now - had, 'coffee'); had = now; });
  }

  /* ---- Pouring by hand (pouring.js) -------------------------------------- */
  // The steps where the player pours: from what, into what, and how much. The kits have their own.
  const BUTTON = matchMedia('(pointer: coarse)').matches ? 'screen with two fingers' : 'right button';
  let pours = null;
  function pourStep() {
    const s = recipe?.steps[step];
    if (!s || !pouring) return null;
    if (s.id === 'work') return lab.pour(s.action);
    return (pours ??= counterPours())[s.id] ?? null;
  }
  function counterPours() {
    const N = k.nodes, CONE = 330;             // grams that fit in the filter
    const cone = { name: 'V60_Dripper', body: N.V60_Dripper, radius: .056, gap: .05, depth: .08, jet: {}, ml: () => pouring.got('V60_Dripper'),
      mouth: (out) => N.V60_Dripper.localToWorld(out.set(0, .088, 0)), add: (ml) => Math.min(ml, Math.max(0, CONE - pouring.got('V60_Dripper'))) };
    const brew = { source: 'Kettle', target: 'V60_Dripper', into: cone, over: [N.V60_Server], unit: 'g', label: 'V60' };
    return {
      bloom: { ...brew, goal: 50, landed: (g) => coneFills(g, 0, 10 * Math.min(1, g / 50)) },
      pour: { ...brew, goal: 250, landed: (g, ml) => coneFills(g, scaleShow.s + 70 * ml / 200) },
      'water-press': { source: 'Kettle', target: 'FrenchPress', into: pouring.receiver('FrenchPress'), goal: 500, unit: 'g', label: 'French press' },
      serve: { source: 'FrenchPress', target: 'Mug', into: pouring.receiver('Mug'), goal: 270, unit: 'ml', label: 'Mug' },
      'moka-water': { source: 'Kettle', target: 'MokaPot', into: pouring.receiver('MokaPot'), goal: 150, unit: 'g', label: 'Moka pot' },
      'moka-serve': { source: 'MokaPot', target: 'Mug', into: pouring.receiver('Mug'), goal: 100, unit: 'ml', label: 'Mug' },
    };
  }
  // The cone fills with the water that has landed, and the scale under it weighs it.
  function coneFills(g, ...clock) {
    const f = Math.min(1.12, g / 250), slurry = k.nodes.V60_Slurry;
    if (slurry) { slurry.visible = true; slurry.scale.set(.6 + .4 * f, Math.max(.05, f), .6 + .4 * f); }
    scaleSet(g, clock.at(-1));
  }
  // Picks up what the step pours from, with what it pours into in its place. The lid of a kit comes
  // off first, and its glass is brought.
  function takePourer(spec) {
    const { id, action } = recipe.steps[step];
    const take = () => {
      busy = false;
      pouring.restock(spec.source);
      if (spec.source === 'IceGlass' && cold.stats().ml < spec.goal * .6) pouring.restock('IceGlass', spec.goal);   // it was poured away
      spots.delete(spec.source);              // from now on the moka pot belongs on the counter, not on the hob
      grab(spec.source);
      if (holding !== spec.source) return;
      pourer = spec.source;
      flash(t('Aim at the {target} and hold the {button} to pour {goal} {unit}.', { target: low(spec.label), button: t(BUTTON), goal: spec.goal, unit: spec.unit }), 6000);
    };
    gather(() => { if (id !== 'work') return take(); busy = true; lab.ready(action, take); });
  }
  // The player has let go with enough in the vessel.
  function poured(spec, total) {
    const { id, action } = recipe.steps[step], off = Math.round(total) - spec.goal;
    const got = { amount: Math.round(total), unit: spec.unit, off: Math.abs(off) };
    const amount = t(Math.abs(off) <= spec.goal * .06 ? '{amount} {unit}.' : off > 0 ? '{amount} {unit}, {off} over the recipe.' : '{amount} {unit}, {off} short.', got);
    sound.click();
    if (id === 'bloom') return bloomWait(amount);
    if (id === 'pour') return gather(() => drawdown(amount, total));
    flash(amount, 3200);
    if (id === 'serve' || id === 'moka-serve') effect('steam', true, 'Mug');
    if (id !== 'work') return next();
    busy = true;
    lab.finish(action, () => { busy = false; next(); });
  }
  // What was poured from goes back to its place.
  function sendHome(then) {
    const name = holding, n = k.nodes[name], piece = lab.piece(name), home = piece ? lab.expected(name) : start.get(name);
    pouring.end();
    spots.delete(name);
    cancelGripTween(n);
    holding = pourer = null; carrying = tilting = false; tiltAmt = 0; busy = true;
    const done = () => { busy = false; refresh(); then?.(); };
    if (name === 'IceGlass') { cold.putBack(() => { phys?.follow(name); done(); }); return; }
    home.parent.attach(n);
    const land = () => tween(n, { pos: home.pos.clone(), quat: home.quat.clone() }, .42, () => {
      if (piece) { lab.home(name); phys?.follow(name); settleSound(name); } else sound.place(name === 'FrenchPress' ? 'glass' : 'metal');
      done();
    });
    const front = lab.approach(name);
    if (front) tween(n, { pos: home.pos.clone().add(front), quat: home.quat.clone() }, .42, land); else land();
  }

  /* ---- Pour over -------------------------------------------------------- */
  function heat() {
    busy = true;
    flash(t('Heating the water to 94 °C…'));
    effect('steam', true, 'Kettle');
    sound.click();
    sound.kettle(true);
    after(3, () => { sound.kettle(false); effect('steam', false); busy = false; next(); });
  }
  // Something held is tipped over the dripper, then goes back to where it was.
  function overDripper(up) {
    const d = new THREE.Vector3(); k.nodes.V60_Dripper.getWorldPosition(d);
    return d.add(new THREE.Vector3(0, up, 0));
  }
  function goHome(name, then) {
    const n = k.nodes[name], home = start.get(name);
    spots.delete(name);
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
      after(.8, () => goHome('DosingCup', () => { busy = false; next(); }));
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
  function bloomWait(amount) {
    busy = true;
    flash(amount + ' ' + t('Blooming: the coffee lets out its gas…'), 3400);
    countTo('s', scaleShow.s, 30, 3);
    after(3, () => { busy = false; next(); });
  }
  function drawdown(amount, water) {
    const slurry = k.nodes.V60_Slurry, server = k.nodes.Server_Coffee;
    busy = true;
    flash(amount + ' ' + t('Drawdown: the coffee drips into the server…'), 4800);
    const secs = 5;
    effect('drip', secs);
    sound.drips(true);
    countTo('s', scaleShow.s, 180, secs);
    if (slurry) tween(slurry, { scale: new THREE.Vector3(0.62, 0.08, 0.62) }, secs);
    // The 15 g of coffee keep twice their weight in water; the server holds 563 ml.
    if (hasLiquids()) fillTo('Server_Coffee', (water - 30) / 563, secs, 0.15);
    else if (server) { server.visible = true; server.scale.set(1, 0.02, 1); tween(server, { scale: new THREE.Vector3(1, 1, 1) }, secs); }
    after(secs, () => { sound.drips(false); effect('steam', true, 'V60_Server'); busy = false; next(); });
  }

  /* ---- French press ----------------------------------------------------- */
  // The plunger and lid come off before the grounds go in, and stand on the counter
  // behind the press until the steep.
  function plungerOff(then) {
    const pl = k.nodes.FrenchPress_Plunger, press = k.nodes.FrenchPress;
    if (!pl) { then(); return; }
    if (pl.parent !== press) { leaveAt('FrenchPress_Plunger'); then(); return; }      // the player took it off
    k.scene.attach(pl);
    const up = pl.position.clone().add(new THREE.Vector3(0, 0.22, 0));
    const base = new THREE.Vector3(); press.getWorldPosition(base);
    tween(pl, { pos: up }, 0.4, () => {
      const box = new THREE.Box3().setFromObject(pl);
      const drop = pl.position.y - box.min.y;               // origin height above its lowest point
      // behind and to the right: clear of the kettle (it pours from the left) and of the view
      const spot = new THREE.Vector3(base.x + 0.06, base.y + drop + 0.002, base.z - 0.12);
      tween(pl, { pos: spot }, 0.5, () => { leaveAt('FrenchPress_Plunger'); sound.place('metal'); then(); });
    });
  }
  function plungerOn(then) {
    const pl = k.nodes.FrenchPress_Plunger, press = k.nodes.FrenchPress, home = start.get('FrenchPress_Plunger');
    if (!pl || !home) { then(); return; }
    reclaim('FrenchPress_Plunger');
    press.attach(pl);
    spots.delete('FrenchPress_Plunger');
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
        after(.8, () => goHome('DosingCup', () => { busy = false; next(); }));
      });
    });
  }
  function steep() {
    busy = true;
    plungerOn(() => {
      let left = -1;
      animate(4, (u) => {                      // four minutes in four seconds, a quarter of a minute at a time
        if (u === 1) { flash(t('Four minutes: time to press.')); busy = false; next(); return; }
        const now = 240 - 15 * Math.floor(u * 16);
        if (now === left) return;
        left = now;
        flash(t('Steeping: {time}', { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` }), 0);
      });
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
    const { quat } = start.get('FrenchPress_Plunger');
    tween(pl, { pos: to }, secs, () => { spots.set('FrenchPress_Plunger', { parent: k.nodes.FrenchPress, pos: to, quat }); busy = false; next(); });
  }
  /* ---- Moka pot --------------------------------------------------------- */
  // The top unscrews a turn and a half and stands behind the pot; the funnel lifts out
  // and stands beside it. Both go back the same way. On the hob the lid opens so you can
  // watch the coffee come up the chimney (render.js draws it: fx.moka, and the ring: fx.hob).
  const SCREW = Math.PI * 1.5, THREAD = 0.008, LID_OPEN = THREE.MathUtils.degToRad(100);
  const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
  let hobLit = false;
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
    tween(n, { pos: lift }, 0.3, () => tween(n, { pos, quat }, 0.5, () => { leaveAt(name); then(); }));
  }
  function setHob(on) {
    const h = k.fx?.hob;
    hobLit = on;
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
    after(.85, () => standAt('MokaPot_Top', 'anc_moka_top_aside', () => {
      sound.place('metal');
      standAt('MokaPot_Funnel', 'anc_moka_funnel_aside', () => { sound.place('metal'); busy = false; next(); });
    }));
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
      after(.8, () => goHome('DosingCup', () => {
        // the full funnel goes back into the base
        const f = start.get('MokaPot_Funnel');
        f.parent.attach(funnel);
        spots.delete('MokaPot_Funnel');
        const above = f.pos.clone().add(new THREE.Vector3(0, 0.1, 0));
        tween(funnel, { pos: above, quat: f.quat }, 0.5, () => tween(funnel, { pos: f.pos }, 0.35, () => { sound.place('metal'); busy = false; next(); }));
      }));
    });
  }
  function mokaClose() {
    const top = k.nodes.MokaPot_Top, home = start.get('MokaPot_Top');
    busy = true;
    reclaim('MokaPot_Top');
    home.parent.attach(top);
    spots.delete('MokaPot_Top');
    const turned = home.quat.clone().multiply(spin(UP, SCREW));
    const seat = home.pos.clone().add(new THREE.Vector3(0, THREAD, 0));
    flash(t('Screwing the top on, hand-tight…'));
    tween(top, { pos: seat.clone().add(new THREE.Vector3(0, 0.08, 0)), quat: turned }, 0.5, () => tween(top, { pos: seat }, 0.3, () => {
      sound.unscrew(0.8);
      animate(0.8, (t) => { top.quaternion.copy(home.quat).multiply(spin(UP, SCREW * (1 - t))); top.position.y = home.pos.y + THREAD * (1 - t); });
      after(.85, () => { busy = false; next(); });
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
      tween(pot, { pos }, 0.3, () => { slot.parent.attach(pot); leaveAt('MokaPot'); sound.place('metal'); busy = false; next(); }));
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
    // What goes up: all but a last 25 ml under the funnel, and what the 15 g of coffee keep.
    const rise = 7, water = recipe.free ? (k.fx.liquid.getFill?.('MokaPot_Water') ?? .7) * 210 : pouring.got('MokaPot') || 150, coffee = Math.max(40, water - 25 - 18);
    pourStepOf('moka-serve').goal = Math.round(coffee * .184) * 5;
    after(1.8, () => {
      k.fx?.moka?.start?.();
      sound.moka('flow');
      flash(t('The coffee comes up the chimney…'), 0);
      fillTo('MokaPot_Coffee', coffee / 209, rise, 0.1);
      fillTo('MokaPot_Water', 25 / 210, rise);
      after(rise * .7, () => {
        k.fx?.moka?.setPhase?.('blonde');
        flash(t('It turns blonde: nearly done…'), 0);
        after(rise * .3, () => {
          k.fx?.moka?.setPhase?.('sputter');            // it lets off steam too
          sound.moka('sputter');
          flash(t('It gurgles: take it off the heat now.'), 0);
          pouring.keep('MokaPot', coffee);
          busy = false; next();
        });
      });
    });
  }
  const pourStepOf = (id) => (pours ??= counterPours())[id];
  function mokaOffHeat() {
    k.fx?.moka?.stop?.();
    effect('steam', false);
    sound.moka('off');
    setHob(false);
    const lid = k.nodes.MokaPot_Lid, lidHome = start.get('MokaPot_Lid');
    if (lid && lidHome) tween(lid, { quat: lidHome.quat }, 0.4);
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
  /* ---- Carrying things for their own sake -------------------------------- */
  // The cup and the mug can be carried once they hold coffee; the bottles any time.
  function canCarry(name) {
    if (busy || (holding && !carrying) || !start.has(name) || phys?.entry(name)?.broken) return false;
    if (name === 'Cup') return hasLiquids() && (k.fx.liquid.getFill?.('Cup_Coffee') ?? 0) > 0.05;
    if (name === 'Mug') return wanted() !== 'Mug' && (!hasLiquids() || (k.fx.liquid.getFill?.('Mug_Coffee') ?? 0) > 0.05);
    return true;
  }
  function carry(name) {
    carrying = true;
    pickUp(name);
    flash(t('Move and look around: the liquid sways. Hold R or the right button to pour. Click to put it back.'), 5000);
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
  // A vessel is held with its lip to the left, and tips that way; anything else rolls to the right.
  const gripBase=new THREE.Quaternion(), tipAxis=new THREE.Vector3(Math.cos(-2.03),0,-Math.sin(-2.03)), tipTurn=new THREE.Quaternion();
  let vessel=false;
  // What holds a drink or grounds is carried level, wherever the player looks: only the heading of
  // the camera turns it. Anything else follows the view.
  const STEADY=new Set(['DosingCup','BeanJar','MokaPot','Kitchen_CinnamonJar','Extinguisher']);
  const loaded=()=>vessel?pouring.loaded():STEADY.has(holding);
  const handFrame=new THREE.Quaternion(), cameraBack=new THREE.Quaternion(), bearing=new THREE.Euler();
  // The hand's own axes, seen from the camera.
  function frameHand(){
    k.camera.getWorldQuaternion(cameraRotation);
    if(!vessel && !STEADY.has(holding))return handFrame.identity();
    bearing.setFromQuaternion(cameraRotation,'YXZ');bearing.x=bearing.z=0;
    return handFrame.setFromEuler(bearing).premultiply(cameraBack.copy(cameraRotation).invert());
  }
  function clearGrip(){
    handGoal.set=false;
    gripRotation.copy(gripBase);
    gripLinear.set(0,0,0); gripSpin.set(0,0,0);
    trackingGrip=manualGrip=false;
    reachGoal=normalReach || -handPos.z;
    sway.yaw=sway.pitch=sway.vx=sway.vy=0;
    tiltAmt=0;
  }
  function turnGrip(x,y,roll=0){
    if(loaded())y=roll=0;                // a full cup turns, but does not lean
    turn.setFromEuler(handAngles.set(y,x,roll,'YXZ'));
    gripRotation.premultiply(turn).normalize();
    manualGrip=true;
  }
  function changeReach(amount){
    reachGoal=THREE.MathUtils.clamp(reachGoal+amount,nearReach,Math.max(1.26,normalReach+.35));
  }
  function stepHand(dt) {
    const n=holding && k.nodes[holding], torch=holding==='Torch' && carrying, hose=holding==='Extinguisher' && carrying;
    const pressed=tilting && carrying && !busy && !torch && !hose;
    tiltAmt+=((pressed && !pouring.engaged?1:0)-tiltAmt)*(1-Math.exp(-dt*7));
    if(!torch){fire?.fire(false);phys?.ghost('Torch',false);}
    if(!n || n.parent!==k.camera || !(phys?.has(holding) || carrying))return;
    const lifting=tweens.some(t=>t.obj===n);
    if(hose)extinguisher.press(tilting && !lifting && !busy && !charge.on);
    frameHand();
    if(!lifting){
      // The hand has its own pose: what is drawn may lag behind it when the
      // object in it is stopped by something (physics.js hold).
      if(!handGoal.set){handGoal.pos.copy(n.position);handGoal.quat.copy(n.quaternion).premultiply(cameraBack.copy(handFrame).invert());handGoal.set=true;}
      const weight=handling(holding);
      const smooth=1-Math.exp(-dt*10*weight);
      sway.yaw+=(sway.vx-sway.yaw)*smooth;
      sway.pitch+=(sway.vy-sway.pitch)*smooth;
      sway.vx*=Math.exp(-dt*11);sway.vy*=Math.exp(-dt*11);
      handPos.z+=(-reachGoal-handPos.z)*(1-Math.exp(-dt*13*weight));
      const lean=loaded()?.2:1;
      targetRotation.setFromEuler(handAngles.set(
        lean*THREE.MathUtils.clamp(sway.pitch*.6,-.35,.35),0,
        lean*THREE.MathUtils.clamp(sway.yaw*.8,-.45,.45)-(vessel?0:tiltAmt*1.55),'XYZ')).multiply(gripRotation);
      if(vessel && tiltAmt>.001)targetRotation.premultiply(tipTurn.setFromAxisAngle(tipAxis,tiltAmt*1.95));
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
      worldRotation.copy(cameraRotation).multiply(handFrame).multiply(handGoal.quat);
      if(torch)pointTorch(dt);
    }
    const rinse = vessel && !lifting && extinguisher.rinsePose(dt,holding,worldGrip,
      pressed && !pouring.engaged && extinguisher.hasFoam && pouring.loaded() && pouring.source(holding)?.kind()==='water');
    phys?.limitGrip(holding,eye,worldGrip,worldRotation);
    // Over another vessel with the right button held: it pours instead of staying in the hand.
    const flames=carrying && !torch && !hose && fire?.power>.02 ? fire.aimed(eye,k.camera.getWorldDirection(view)) : null;
    if(carrying && !lifting && pouring.hold(dt,{name:holding,pressed,spec:pourStep(),mesh:aimedMesh,pos:worldGrip,quat:worldRotation,flames:flames||rinse})){
      n.position.copy(worldGrip);k.camera.worldToLocal(n.position);
      n.quaternion.copy(k.camera.getWorldQuaternion(cameraRotation)).invert().multiply(worldRotation);
      trackingGrip=false;lastHand.copy(worldGrip);lastRotation.copy(worldRotation);
      return;
    }
    if(lifting || !phys?.hold(holding,worldGrip,worldRotation)){
      n.position.copy(worldGrip);k.camera.worldToLocal(n.position);
      if(!lifting)n.quaternion.copy(handFrame).multiply(handGoal.quat);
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
    // Walking, turning or looking down never spills it: only tipping it on purpose does.
    if(carrying && dt>0 && (pressed || tiltAmt>.2)){
      handVelocity.subVectors(worldGrip,lastHand).multiplyScalar(1/dt).clampLength(0,8);
      k.fx.shatter?.tip?.(holding,dt,handVelocity);
      pouring.spill(dt,handVelocity,pourStep()?.source===holding,flames);
    }
    trackingGrip=!lifting;
    lastHand.copy(worldGrip);lastRotation.copy(worldRotation);
  }

  /* ---- The torch ---------------------------------------------------------- */
  // It burns while the right button (or R) is held: the hand reaches out and points the flame at
  // what is under the crosshair, coming from below and from the right so that it hides nothing.
  const TORCH_GRIP=new THREE.Quaternion().setFromEuler(new THREE.Euler(.1,Math.PI/2+.3,0,'YXZ'));
  const jetWay=new THREE.Vector3(), jetUp=new THREE.Vector3(), jetSide=new THREE.Vector3(), muzzle=new THREE.Vector3(), view=new THREE.Vector3(), facing=new THREE.Vector3();
  const torchTurn=new THREE.Quaternion(), torchBasis=new THREE.Matrix4(), torchFix=new THREE.Quaternion();
  const torchAt=new THREE.Vector3(), torchQ=new THREE.Quaternion(), torchHand=new THREE.Vector3();
  const TORCH_ARM=1.95;                             // from the eyes: bending down it gets to the floor and the lower cupboards
  let torchAim=0;
  // The ways the flame can come in, sideways and upwards against the view: from the right, from the
  // left, from below, from above, straight on. The first one with room for the torch is used.
  const JET_WAYS=[[-.85,.30],[.85,.30],[-.35,.12],[0,.75],[-.25,-.75],[.35,.12]];
  let jetSideOf=0, jetLook=0;
  // Where the torch has to be for its flame to come that way: its place goes in `muzzle`, its turn in `torchTurn`.
  function torchPose([across,rise],hit,far){
    jetSide.set(1,0,0).applyQuaternion(cameraRotation);jetUp.set(0,1,0).applyQuaternion(cameraRotation);
    jetWay.copy(view).addScaledVector(jetSide,across).addScaledVector(jetUp,rise).normalize();
    if(hit){
      // It comes in steeply enough to keep the tank off a worktop.
      facing.copy(hit.normal).negate();
      const c=facing.dot(jetWay);
      if(c<.72)jetWay.addScaledVector(facing,-c).setLength(.694).addScaledVector(facing,.72);
    }
    // Where the muzzle has to be, and the torch behind it.
    muzzle.copy(eye).addScaledVector(view,far).addScaledVector(jetWay,-.115);
    jetSide.crossVectors(jetWay,jetUp).normalize();jetUp.crossVectors(jetSide,jetWay);
    torchBasis.makeBasis(jetWay,jetUp,jetSide);
    torchTurn.setFromRotationMatrix(torchBasis).multiply(torchFix.setFromUnitVectors(fire.AIM,torchHand.set(1,0,0)));
  }
  // Whether the flame would get to what is aimed at from there, and the torch would touch nothing.
  function torchFits(way,hit,far){
    torchPose(way,hit,far);
    const first=fire.sight(muzzle,jetWay,.16);
    if(!first || first.entry!==hit.entry || Math.abs(first.distance-.115)>.03)return 0;
    muzzle.sub(torchHand.copy(fire.torch.reach).applyQuaternion(torchTurn));
    torchHand.copy(muzzle);
    if(phys.limitGrip('Torch',eye,torchHand,torchTurn).distanceTo(muzzle)>.02)return 1;
    return phys.fits('Torch',muzzle,torchTurn)?3:2;
  }
  function pointTorch(dt){
    const on=tilting && !busy;
    fire.fire(on);
    torchAim+=((on?1:0)-torchAim)*(1-Math.exp(-dt*(on?8:6)));
    phys.ghost('Torch',torchAim>=.004);
    if(torchAim<.004){torchAim=0;jetSideOf=0;jetLook=0;fire.aim(null);return;}
    k.camera.getWorldDirection(view);
    const hit=fire.sight(eye,view,TORCH_ARM), far=hit?.distance??1.2;
    if(hit && (jetLook-=dt)<=0){
      jetLook=.12;
      let best=torchFits(JET_WAYS[jetSideOf],hit,far);
      for(let i=0;i<JET_WAYS.length && best<3;i++){const n=torchFits(JET_WAYS[i],hit,far);if(n>best){best=n;jetSideOf=i;}}
    }
    fire.aim(hit?.point);
    torchPose(JET_WAYS[jetSideOf],hit,far);
    muzzle.sub(torchHand.copy(fire.torch.reach).applyQuaternion(torchTurn));
    if(torchAt.lengthSq()===0||torchAim<.03){torchAt.copy(muzzle);torchQ.copy(torchTurn);}
    const follow=1-Math.exp(-dt*16);torchAt.lerp(muzzle,follow);torchQ.slerp(torchTurn,follow);
    const s=THREE.MathUtils.smoothstep(torchAim,0,1);
    worldGrip.lerp(torchAt,s);worldRotation.slerp(torchQ,s);
  }

  /* ---- Loose things: pick up, set down, throw (physics.js) --------------- */
  // Anything loose can be picked up when the hands are free. Bigger things ride further out.
  function handling(name){
    const kg=phys?.entry(name)?.mass ?? .3;
    return THREE.MathUtils.clamp(1.24/Math.sqrt(1+kg*1.32),.27,1.04);
  }
  function grab(name) {
    const n = k.nodes[name], e = phys?.entry(name);
    if (busy || holding || !n || e?.broken || (!e && !pouring.source(name))) return;
    if (hobLit && (name === 'MokaPot' || name === 'Hob')) mokaOffHeat();
    thrownTools.delete(name);
    carrying = true; pourer = null;
    holding = name;
    phys?.follow(name,true);
    if (name === 'Kettle') pouring.restock(name);          // always full when it is picked up
    // Measured where it stands: how it has to be held for its spout to point to the left.
    const base = pouring.begin(name);
    vessel = !!base; gripBase.copy(base ?? new THREE.Quaternion());
    if (name === 'Torch') { gripBase.copy(TORCH_GRIP); torchAim = 0; }
    k.camera.attach(n);
    const bounds=e ? new THREE.Box3().setFromArray(e.pts) : new THREE.Box3(new THREE.Vector3(-.05,0,-.05),new THREE.Vector3(.05,.13,.05));
    bounds.getCenter(centreOffset);
    const v=Math.tan(THREE.MathUtils.degToRad(k.camera.fov*.5))*Math.min(1,k.camera.aspect);
    const size=bounds.getSize(new THREE.Vector3()).length()*.5;
    nearReach=Math.max(.27,size*Math.hypot(1,1/v)*1.06);
    normalReach=Math.max(.55,.36+(e?.radius??.14)*1.7,nearReach+.12);
    if(name==='Extinguisher')handPos.set(.38,-.30,-normalReach);
    else handPos.set(.24,-.27,-normalReach);
    clearGrip();frameHand();
    n.getWorldPosition(lastHand);
    sound.pickup(e?.matName ?? CARRY[name] ?? 'glass', name, e?.radius);
    tween(n, { pos: handTarget().clone(), quat: gripBase.clone().premultiply(handFrame) }, .30/handling(name));
    const touchControls=matchMedia('(pointer: coarse)').matches;
    if(name==='Extinguisher'){
      flash(t('Aim at the base of the flames. Hold the {button} and sweep from side to side.',{button:t(BUTTON)}),4600);
      refresh();return;
    }
    if(name==='Kitchen_CinnamonJar'){
      flash(t(touchControls?'Tilt the jar over coffee with two fingers to sprinkle cinnamon.':'Hold R or the right mouse button over coffee to sprinkle cinnamon.'),4800);
      refresh();return;
    }
    if(name==='Torch'){
      flash(t('Hold the {button} to light the torch. Click to set it down · Hold E to throw',{button:t(BUTTON)}),5200);
      refresh();return;
    }
    flash(t(touchControls ? 'Tap to place · Hold to throw · Pinch to move · Twist or drag with two fingers to rotate'
      : vessel ? 'Right button over a cup to pour · Click to place · Hold E to throw · Wheel for distance'
      : 'Click to place · Hold E to throw · Wheel for distance · F + mouse to rotate · X to reset'), 4500);
    refresh();
  }
  function cancelGripTween(node){
    for(let i=tweens.length-1;i>=0;i--)if(tweens[i].obj===node)tweens.splice(i,1);
  }
  function detach(name){
    cancelGripTween(k.nodes[name]);
    pouring.end();
    holding=pourer=null;carrying=false;tilting=false;tiltAmt=0;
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
    if(!name || busy || !phys?.has(name) || !unclippedRelease(name))return;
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
  // `e`: the event of the press. Its own time is used, not the time it was handled at: on a slow
  // machine a tap is handled late, and would count as a long press.
  function startCharge(from, e) {
    if (!holding || busy || !phys?.has(holding) || pouring.engaged || fire?.firing || extinguisher?.firing) return false;
    charge.on = true; charge.t0 = e?.timeStamp ?? performance.now(); charge.from = from;
    return true;
  }
  // Released: a long press throws, a short one is an ordinary click.
  function endCharge(e) {
    if (!charge.on) return false;
    charge.on = false;
    if ((e?.timeStamp ?? performance.now()) - charge.t0 < 220) return false;
    throwHeld(power());
    return true;
  }
  // The sound of a piece put back: a clink for glass, china and metal, a knock for wood,
  // a soft pat for cloth, paper and plastic.
  function settleSound(name) {
    const m = phys?.entry(name)?.mat?.sound;
    if (m === 'glass' || m === 'metal' || m === 'ceramic') sound.place(m);
    else sound.hit(m || 'soft', .25);
  }
  // What each step works with, what stands under something else first. The player can take any of it
  // away or knock it over: it stays like that until a step needs it. What breaks stays broken.
  const V60 = ['Scale', 'V60_Server', 'V60_Dripper', 'Filter_Paper'], MILL = ['Grinder', 'DosingCup'], MOKA = ['MokaPot', 'MokaPot_Top', 'MokaPot_Funnel'];
  const USES = {
    heat: ['Kettle'], beans: ['BeanJar', 'Grinder', 'Grinder_Hopper'],
    'pf-grinder': ['Grinder'], grind: ['Grinder', 'Grinder_Hopper', 'Portafilter'], 'pf-machine': ['Espresso'], brew: ['Espresso', 'Portafilter', 'Kitchen_Esp_Saucer', 'Cup'],
    'cup-grinder': ['Grinder'], 'grind-cup': [...MILL, 'Grinder_Hopper'], 'grind-coarse': [...MILL, 'Grinder_Hopper'], 'grind-lab': [...MILL, 'Grinder_Hopper'], dose: MILL,
    grounds: V60, tare: V60, bloom: V60, pour: V60,
    'grounds-press': ['FrenchPress'], 'water-press': ['FrenchPress'], steep: ['FrenchPress'],
    plunge: ['FrenchPress', 'FrenchPress_Plunger'], serve: ['FrenchPress', 'FrenchPress_Plunger', 'Mug'],
    'moka-open': MOKA, 'moka-water': ['MokaPot'], 'moka-grounds': ['MokaPot', 'MokaPot_Funnel'], 'moka-close': ['MokaPot', 'MokaPot_Funnel'],
    'moka-hob': ['Hob', ...MOKA], 'hob-on': ['Hob', ...MOKA], 'moka-serve': [...MOKA, 'Mug'],
    ColdWater: ['IceGlass'], CubedIce: ['IceGlass'], strain: ['IceGlass'],
  };
  // The vessels that already hold the coffee or the water of the recipe when the step starts.
  const HOLDS = {
    'pf-machine': ['Portafilter'], brew: ['Portafilter'],
    dose: ['DosingCup'], grounds: ['DosingCup'], 'grounds-press': ['DosingCup'], 'moka-grounds': ['DosingCup', 'MokaPot'],
    tare: ['V60_Dripper'], bloom: ['V60_Dripper'], pour: ['V60_Dripper'],
    'water-press': ['FrenchPress'], steep: ['FrenchPress'], plunge: ['FrenchPress'], serve: ['FrenchPress'],
    'moka-close': ['MokaPot', 'MokaPot_Funnel'], 'moka-hob': ['MokaPot_Funnel'], 'hob-on': ['MokaPot_Funnel'],
  };
  // These steps stand a lid or a funnel on the counter around the vessel: it has to be in its own place.
  const AT_HOME = { 'grounds-press': 'FrenchPress', 'moka-open': 'MokaPot', ColdWater: 'IceGlass', CubedIce: 'IceGlass' };
  // A step's name in those lists. The kits have names of their own; their dose comes in the dosing cup,
  // except for the Turkish coffee, which has its mill.
  const keyOf = (s) => (s?.id !== 'work' ? s?.id : s.action === 'dose' && recipe.kit !== 'turkish' ? 'dose' : /^(ColdWater|CubedIce|strain)$/.test(s.action) ? s.action : 'work');
  const task = () => keyOf(recipe?.steps[step]);

  // Where the recipe has left each of its pieces: its own place, until a step puts it somewhere else.
  const spots = new Map();
  const spotOf = (name) => (lab.piece(name) ? lab.expected(name) : spots.get(name) ?? start.get(name));
  function leaveAt(name) {
    const n = k.nodes[name];
    spots.set(name, { parent: n.parent, pos: n.position.clone(), quat: n.quaternion.clone() });
  }
  // Not where the recipe needs it. What belongs on something else goes only there; what stands on
  // its own feet may stand anywhere, as long as it stands.
  const itsUp = new THREE.Vector3(), itsTurn = new THREE.Quaternion();
  function astray(name) {
    const n = k.nodes[name], e = phys.entry(name), at = spotOf(name);
    if (!at) return false;
    if (!lab.piece(name) && !phys.has(at.parent.name) && AT_HOME[task()] !== name) {
      const v = e.body.linvel();
      return itsUp.set(0, 1, 0).applyQuaternion(n.getWorldQuaternion(itsTurn)).y < .97 || !n.visible ||
        (e.mode === 'dynamic' && Math.hypot(v.x, v.y, v.z) > .3);
    }
    return n.parent !== at.parent || n.position.distanceToSquared(at.pos) > 4e-6 ||
      Math.abs(n.quaternion.dot(at.quat)) < .9998 || e.mode !== 'follow' || !n.visible;
  }
  function pieces() {
    if (!phys || !recipe?.steps[step]) return [];
    const kit = recipe.steps[step].id === 'work' ? lab.pieces(recipe.kit).map((p) => p.name) : [];
    // What the step is about to pick up is taken from where it lies.
    return [...kit, ...(USES[task()] ?? [])].filter((name) => phys.has(name) && name !== holding && name !== errand()?.[0]);
  }
  // From wherever the player left it, lying down or still rolling, a piece is the game's to move again.
  function reclaim(name) { cancelGripTween(k.nodes[name]); thrownTools.delete(name); phys?.follow(name); }
  const upset = () => pieces().some((name) => !phys.entry(name).broken && astray(name));
  // Before a step, what it works with goes back to its place: anything the player moved, threw or
  // knocked over glides there, and what it spilled is made good. Then the step runs, at once if
  // there was nothing to do. With a broken piece it does not run at all.
  function gather(then) {
    const gone = lost();
    if (gone) { tellLost(gone); return; }
    const moves = [];
    for (const name of pieces()) {
      if (!astray(name)) continue;
      const n = k.nodes[name], at = spotOf(name);
      reclaim(name);
      at.parent.attach(n);
      n.visible = true;
      moves.push([name, n, at]);
    }
    const ready = () => { for (const name of HOLDS[task()] ?? []) refill(name); then(); };
    if (!moves.length) { ready(); return; }
    busy = true;
    flash(t('First, everything back in its place…'), 1600);
    let left = moves.length;
    for (const [name, n, at] of moves) {
      const landed = () => {
        if (lab.piece(name)) lab.home(name);
        phys.follow(name);
        if (--left) return;
        settleSound(name); busy = false; ready();
      };
      // The tumbler goes round the front of the refrigerator into its bay.
      if (name === 'IceGlass') cold.putBack(landed); else tween(n, { pos: at.pos.clone(), quat: at.quat.clone() }, .7, landed);
    }
  }
  // Gives a vessel back what the recipe had put in it, if it was lost: the water, and the dose of coffee.
  function refill(name) {
    pouring.restock(name);
    const grams = dose();
    if (k.fx.grind.coffeeKg(name) * 1000 < grams * .6 && k.fx.grind.restock(name, grams)) flash(t('The {thing} had lost its coffee: here are another {g} g.', { thing: low(labelOf(name)), g: grams }), 3000);
  }
  // What breaks stays broken, and its pieces stay where they fell. Nothing takes its place until
  // the mode starts again (reset): a step that needs it cannot be done.
  const isBroken = (name) => (name === 'Grinder_Hopper' ? !k.nodes.Kitchen_Grinder_HopperGlass.visible : !!phys?.entry(name)?.broken);
  function needs(s) {
    const work = s.id === 'work';
    return [...(work ? lab.pieces(recipe.kit).map((p) => p.name) : []), ...(USES[keyOf(s)] ?? []),
      (work ? lab.pour(s.action) : pourStepOf(s.id))?.source];
  }
  const lostIn = (steps) => { for (const s of steps) { const name = needs(s).find((n) => n && isBroken(n)); if (name) return name; } return null; };
  // The broken piece that this step cannot do without, and the one that any step still to come needs.
  const lost = () => lostIn(recipe?.steps.slice(step, step + 1) ?? []);
  const doomed = () => lostIn(recipe?.steps.slice(step) ?? []);
  const burnt = new Set();             // the ones that burnt away instead of breaking
  const tellLost = (name) => flash(t(burnt.has(name) ? 'The {thing} burnt away. Restart (Backspace) to get a new one.' : 'The {thing} is broken. Restart (Backspace) to get a new one.', { thing: low(labelOf(name)) }), 6000);
  function broke(name, how) {
    fire?.broke(name, how?.point, how?.velocity);
    if (how?.burnt) burnt.add(name); else burnt.delete(name);
    // It cracked or burnt away in the player's hand.
    if (holding === name && carrying) { detach(name); refresh(); }
    if (phys.isProp(name)) return;
    // The kit was at work: it stops there.
    if (lab.stage && lab.piece(name)?.kit === recipe?.kit) { lab.cancel(); busy = false; }
    const liquid = { Cup: 'Cup_Coffee', Mug: 'Mug_Coffee' }[name];
    if (liquid && hasLiquids()) k.fx.liquid.setFill(liquid, 0);
    const stuck = !ended && !!recipe && recipe.steps.slice(step).some((s) => needs(s).includes(name));
    flash(t(how?.burnt ? 'The {thing} burnt away.' : 'The {thing} broke.', { thing: low(labelOf(name)) }) + (stuck ? ' ' + t('This coffee needs it: restart (Backspace) to get a new one.') : ''), stuck ? 7000 : 2600);
    refresh();
  }
  // A thrown cup or mug that the recipe still needs slides back to its place once it stops.
  function settled(name) {
    if (!thrownTools.has(name)) return;
    if ((name === 'Cup' || name === 'Mug') && step < recipe.steps.length) after(.9, () => goBack(name));
  }
  function goBack(name) {
    if (holding === name || !thrownTools.has(name) || phys.entry(name)?.broken) return;
    const n = k.nodes[name], home = start.get(name);
    reclaim(name);
    home.parent.attach(n);
    tween(n, { pos: home.pos, quat: home.quat }, 0.8, () => sound.place(CARRY[name]));
  }

  /* ---- Steps and the recipe card ---------------------------------------- */
  let ended = null, againText = 'Brew again';          // the line of a finished brew, and the button under it
  // The button under the line, with the key that does the same: the mouse is not free while playing.
  function sayAgain(text) { againText = text; again.textContent = ['Take the order', 'Next order'].includes(text) ? `${t(text)} · E` : t(text); }
  function labelAgain(paid) { sayAgain(paid ? 'Next order' : 'Brew again'); }
  function next() {
    if (recipe.free) { refresh(); return; }
    // Something broke while the step was going on: it is not done.
    const gone = lost();
    if (gone) { refresh(); tellLost(gone); return; }
    step += 1;
    refresh();
    if (step >= recipe.steps.length) {
      // A paid order says what it paid; a practice brew keeps the recipe's own line.
      const paid = cafe.served(), r = recipe;
      ended = paid ?? (() => (typeof r.done === 'function' ? r.done((name) => Math.round(pouring.got(name))) : t(r.done)));
      flash(ended(), 0);
      unpaint();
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
        leaveAt('Portafilter');
        k.fx.grind.restock('Portafilter', 18);
      },
    },
    pourover: {
      keep: ['pour'],
      text: 'Pick up the kettle and pour up to 250 g. The rig has ground, dosed and bloomed the coffee.',
      setup() {
        k.fx.grind.restock('V60_Dripper', 15);
        pouring.credit('V60_Dripper', 50);
        scaleShow.on = true;
        coneFills(50, 30);
      },
    },
    frenchpress: {
      keep: ['serve'],
      text: 'Pick up the press and pour the mug: 270 ml. The rig has brewed and pressed it.',
      setup() {
        const pl = k.nodes.FrenchPress_Plunger, down = k.nodes.anc_press_down, { quat } = start.get('FrenchPress_Plunger');
        k.scene.updateMatrixWorld(true);
        if (down) pl.position.copy(pl.parent.worldToLocal(down.getWorldPosition(new THREE.Vector3())));
        spots.set('FrenchPress_Plunger', { parent: k.nodes.FrenchPress, pos: pl.position.clone(), quat });
        k.fx.grind.restock('FrenchPress', 30);
        pouring.receiver('FrenchPress').add(500, 'coffee');
        pouring.keep('FrenchPress', 500);
        pouring.credit('FrenchPress', 500);
      },
    },
    moka: {
      keep: ['moka-serve'],
      text: 'Take the moka pot off the heat and pour it into the mug. The rig has brewed it.',
      setup() {
        const pot = k.nodes.MokaPot, slot = k.nodes.anc_hob_slot, coffee = 150 - 25 - 18;
        k.scene.attach(pot);
        slot.getWorldPosition(pot.position);
        slot.parent.attach(pot);
        leaveAt('MokaPot');
        k.fx.grind.restock('MokaPot_Funnel', 15);
        if (hasLiquids()) { k.fx.liquid.setFill('MokaPot_Coffee', coffee / 209); k.fx.liquid.setFill('MokaPot_Water', 25 / 210); }
        pouring.keep('MokaPot', coffee);
        pouring.credit('MokaPot', 150);
        setHob(true);
      },
    },
  };
  // The island methods: the rig plays every step but the last at once, with the kit's own
  // actions, and pours for the player what the recipe asks.
  function rigIsland(steps = RECIPES[method].steps.slice(0, -1)) {
    const base = RECIPES[method], grams = base.grams;
    for (const s of steps) {
      if (s.id !== 'work' || s.action === 'ColdWater') continue;   // the grind is put in below; the water comes with the pour
      const spec = lab.pour(s.action);
      if (spec) {
        lab.ready(s.action, () => {});
        const ml = Math.max(0, spec.goal - pouring.got(spec.into.name));
        spec.into.add(ml, 'water');
        pouring.credit(spec.into.name, ml);
        continue;
      }
      if (s.action === 'CubedIce') { for (let i = 0; i < 5; i++) after(.15 * i, () => cold.unit.drop()); continue; }
      let going = true;
      lab.run(s.action, () => { going = false; }, () => {});
      for (let i = 0; going && lab.stage && i < 4000; i++) lab.update(1 / 30);
      if (s.action === 'dose' || s.action === 'mill') k.fx.grind.restock('BrewBed', grams);
    }
  }
  for (const key of Object.keys(specialties)) RIGS[key] = { last: true, setup: () => rigIsland() };
  // The kitchen as the `prep` steps of the recipe would have left it.
  function prepare() {
    const done = recipe.prepped ?? [];
    const has = (id) => done.some((s) => s.id === id);
    if (has('beans')) k.fx.grind.fillHopper?.(dose() * 1.06);
    if (has('cup-grinder')) {
      const cup = k.nodes.DosingCup, at = k.nodes.anc_grinder_cup ?? k.nodes.anc_grinder_pf;
      k.scene.attach(cup);
      at.getWorldPosition(cup.position); at.getWorldQuaternion(cup.quaternion);
      at.parent.attach(cup);
      leaveAt('DosingCup');
    }
    if (has('dial')) { grade = recipe.grade; dial.value = String(grade); k.fx.grind.grade(grade); }
    const work = done.filter((s) => s.id === 'work');
    if (work.length) rigIsland(work);
  }
  // A step that does itself, as soon as its turn comes and nothing else is going on.
  function autoStep() {
    const stage = recipe?.steps[step];
    if (!stage?.auto || busy || recipe.free || !running || lost()) return;
    // What the last step poured from goes back by itself; anything else the player has to put down.
    if (carrying && holding === pourer && !tilting && tiltAmt < .02) { sendHome(); return; }
    if (holding || carrying) return;
    if (stage.id !== 'work') { gather(() => ACTS[stage.id]?.()); return; }
    const { action } = stage;
    if (action === 'ColdWater' || action === 'CubedIce') { gather(() => { busy = true; cold.run(action, () => { busy = false; next(); }, recipe.water); }); return; }
    gather(() => { busy = true; lab.run(action, () => { busy = false; flash('', 0); next(); }, () => {}); });
  }
  const params = new URLSearchParams(location.search);
  const tour = params.has('visita');
  const cleanupVisit = params.get('visita') === 'limpieza';
  const cafe = createCafe(root, {
    readOnly: tour,
    cleanupVisit,
    rigReady: Object.keys(RIGS),
    // The light is mended and the boards are off: the first order can be taken.
    opened: () => { if (running && card.classList.contains('is-waiting')) hold(); },
    // What is in the room to clear before it opens.
    mess: () => (world?.loaded() ? world.mess().map((m) => m.name) : null),
    next: (id) => nextOrder(id),
    lock: () => { if (running) lockPointer(); },
    pause: () => pause(true),
    click: () => sound.click(),
    voice: (who) => sound.voice(who),
    speech: () => sound.speech,
    panel: (open) => sound.panel(open),
    sfx: (name) => sound.story(name),
    // An order paid: the till rings, and the better the brew the more coins jump from it.
    paid: (coins, share) => { sound.till(); till?.pay(3 + Math.round(share * 9)); customers?.served(share, true); },
    // The customer in front left without the order.
    gone: () => { customers?.served(0, false); sound.deny(); },
    hold: (why) => hold(why),
    // The films and the faces of the talks (idle/world.js).
    film: (name, talk) => (world ? world.play(name, talk) : talk()),
    photo: (who, face, guise) => world?.photo(who, face, guise) ?? '',
    gossip: (text, by) => customers?.say(text, 6, false, by) ?? false,
    // A customer complains aloud: whoever is sitting there says it.
    grumble: (text, by) => { sound.deny(); return customers?.say(text, 6, true, by) ?? false; },
    // The room is to be cleaned before the till is counted: the customers go, and nothing is brewed.
    closing: () => { customers?.goHome(); hold(); },
    spent: () => sound.coin(),
    // A rush hour starts, or an achievement is reached: the bell of the till.
    rush: (on) => { if (on) sound.till(); },
    radio: () => sound.story('screen'),
    feat: () => sound.till(),
    // Beto comes in from the storeroom with the grower's sack.
    lot: () => sound.story('door'),
    // The phone of the bar: two short trills.
    phone: () => sound.ring([0, 0.42].flatMap((at) => Array.from({ length: 6 }, (_, i) => [i % 2 ? 1720 : 1380, at + i * 0.05, 0.07])), 0.07),
  });
  function recipeFor(key) {
    if (key === 'free') return FREE;
    const base = RECIPES[key], rig = RIGS[key];
    if (!rig || !cafe.hasRig(key)) return { ...base, steps: base.steps.filter((s) => !s.prep), prepped: base.steps.filter((s) => s.prep) };
    const kept = rig.last ? base.steps.slice(-1) : base.steps.filter((s) => rig.keep.includes(s.id));
    const text = rig.last ? () => `${say(kept[0].text)} ${t('The rig has done the rest.')}` : rig.text;
    return { ...base, steps: [{ ...kept[0], text }, ...kept.slice(1)], rig };
  }
  // Start an order: the given method, or the first ticket. False while an action is running.
  function nextOrder(key) {
    if (!running || busy) return false;
    if (cafe.open() && cafe.cleaning()) { cafe.count(); return false; }
    if (cafe.open() && (cafe.shut() || cafe.quiet())) { hold(); return false; }
    const to = key ?? cafe.next(method), moved = to !== method;
    method = to;
    recipe = recipeFor(method);
    reset();
    if (moved) placePlayer();                     // stand where the new method's tools are
    showRecipe(recipe);
    return true;
  }
  // The mode from its beginning, with everything whole again; also while an action is running.
  function startOver() {
    if (!running || cafe.cleaning()) return;
    recipe = recipeFor(method);
    reset();
    showRecipe(recipe);
  }
  // Q: the next tool, unless it is broken.
  function findNext() {
    if (running && cafe.open() && cafe.shut() && !upstairs) { faceMess(); return; }
    const gone = lost(); if (gone) tellLost(gone); else focusOn(wanted());
  }
  // Before the café opens: the eye goes to the light board, or to the nearest thing still to clear away.
  function faceMess() {
    const p = k.camera.position, far = (o) => Math.hypot(o.x - p.x, o.z - p.z), board = world?.board();
    const to = !cafe.lit() && board?.there ? { x: board.x, y: 1.4, z: board.z } : world?.mess().filter((m) => m.there).sort((a, b) => far(a) - far(b))[0];
    if (to) { stroll = null; face(to); }
  }
  function refresh() {
    const phase=recipe?.steps[step]?.id;
    dialOpen=recipe?.free||(recipe?.kit?phase==='dial':['heat','beans','cup-grinder','pf-grinder','grind','grind-cup','grind-coarse'].includes(phase));
    dial.disabled=!dialOpen;
    [...list.children].forEach((li, i) => {
      li.classList.toggle('is-done', i < step);
      li.classList.toggle('is-now', i === step);
      if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    restart.className = running && doomed() ? 'pause__item btn--primary' : 'pause__item';      // it lives in the pause menu (pause.css)
  }
  function showRecipe(r) {
    title.textContent = t(r.name);
    facts.innerHTML = r.facts.map(([term, d]) => `<div><dt>${t(term)}</dt><dd>${t(d)}</dd></div>`).join('');
    // Steps that do themselves stay in the list (the order of the brew is theirs too) but are not shown.
    let shown = 0;
    list.innerHTML = r.steps.map((s) => (s.auto ? `<li hidden>${say(s.text)}</li>` : `<li value="${shown += 1}">${say(s.text)}</li>`)).join('');
    about.hidden = !r.free; about.textContent = r.free ? t(r.about) : '';
    find.hidden = !!r.free;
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
    pouring.reset(); pourer = null;
    delays.length = 0;
    spots.clear();
    // Everything that broke comes back whole. The old pieces, and what they held, stay where they fell.
    for (const name of phys?.stats().broken ?? []) {
      if (lab.piece(name)) lab.home(name, { empty: true });
      phys.revive(name, 'follow'); fire.renew(name);
    }
    if (isBroken('Grinder_Hopper')) fire.renew('Grinder_Hopper');
    k.nodes.Kitchen_Grinder_HopperGlass.visible = true;
    for (const [name, s] of start) {
      const n = k.nodes[name];
      s.parent.attach(n);
      n.position.copy(s.pos); n.quaternion.copy(s.quat); n.scale.copy(s.scale); n.visible = s.visible;
    }
    for (const name of ['grind', 'brew', 'pour', 'drip', 'scale', 'moka', 'hob']) k.fx[name]?.reset?.(true);
    k.camera.fov=normalFov;k.camera.updateProjectionMatrix();
    cold.reset();
    // A kit piece in hand or on its way somewhere goes back to its own kit.
    const stray = [...new Set([holding, ...tweens.map((t) => t.obj.name)])].filter((name) => phys?.has(name));
    for (const name of stray) if (lab.piece(name)) { lab.home(name); phys.follow(name); }
    lab.reset(recipe);grade=recipe.kit?0:recipe.grade;dial.value=String(grade);
    for (const s of lab.bodies()) PARTS[s.name].alias = s.kit === recipe.kit ? 'BrewStation' : undefined;
    k.fx.grind.grade(recipe.grade);
    hobLit = false;
    tweens.length=0;
    k.fx.steam.reset();
    fire.reset();
    extinguisher.reset();
    phys?.putHome('Extinguisher');
    sound.stopAll();
    animations.length = 0;
    if (hasLiquids()) {
      k.fx.liquid.reset?.();
      for (const name of BREWED) if (k.nodes[name]) k.fx.liquid.setFill(name, 0);
    }
    carrying = false;
    letGo();clearGrip();
    if (phys) {
      for (const name of [...MOVERS, 'IceGlass']) if (phys.has(name)) { phys.revive(name, 'follow'); cold.ice.clear(k.nodes[name]); k.fx.shatter?.films?.dry(name); }
      for (const p of lab.pieces(recipe.kit)) if (phys.has(p.name)) phys.follow(p.name);
      thrownTools.clear();
      phys.reset();
    }
    scaleShow.on = false; scaleShow.g = 0; scaleShow.s = 0; counters.length = 0;
    scaleDraw();
    holding = null; busy = false; step = 0; stroll = null;
    again.hidden = true; ended = null;
    hint.textContent = '';
    if (recipe.rig) recipe.rig.setup(); else prepare();
    cafe.begin(method);
    card.classList.remove('is-waiting');
    paint();
    refresh();
  }
  // An order is on the screen and nobody has taken it: no recipe on the card and no clock yet.
  // E takes it, wherever the player looks; Enter, the button of the card and the order screen as well (nextOrder).
  function hold(why = '') {
    if (!running || recipe.free || !cafe.open()) return;
    unpaint();
    step = recipe.steps.length;
    cafe.hold();
    card.classList.add('is-waiting');
    // Closing time, with the room to clean first: the button counts the till as it is.
    if (cafe.cleaning()) {
      title.textContent = t('Closing time');
      ended = () => t('Clean what the day left: look at it and press E. Enter counts the till as it is.');
      flash(ended(), 0);
      sayAgain('Count the till');
      again.hidden = false;
      refresh();
      return;
    }
    // Not open yet: no light, or the boards still on the front. No order to take.
    if (cafe.shut() || cafe.quiet()) {
      title.textContent = cafe.shut() ? t('The café is shut') : cafe.lull() ? t('The night shift') : t('The café is open');
      ended = () => (!cafe.shut() ? (cafe.lull() ? t('Nobody at the counter. By night they come one at a time.') : t('The first customer is on the way. For now you are on your own: you take the order and you brew it.')) : cafe.lit() ? t('The light is on. Clear the room and the café opens. Left: {n}. Q looks at the next thing.', { n: cafe.toClear() }) : t('No light. The light board is in the logistics room, behind the room: mend it.'));
      flash(ended(), 0);
      again.hidden = true;
      refresh();
      return;
    }
    title.textContent = t('New order');
    ended = () => `${why ? `${why} ` : ''}${asked()}`;
    flash(ended(), 0);
    sayAgain('Take the order');
    again.hidden = false;
    refresh();
  }
  // Who asks first, and for what.
  function asked() {
    const order = cafe.world().orders[0], table = customers?.orders?.()[0]?.table;
    const what = !order ? '' : table ? t('Table {n} asks for: {coffee}.', { n: table, coffee: t(order.name) }) : t('The bar asks for: {coffee}.', { coffee: t(order.name) });
    return `${what} ${t('Press E to take the order and brew it.')}`.trim();
  }
  // An order waits to be taken, and the hands are free to take it.
  const tillAhead = () => !aimed() && Boolean(till?.owns(aimedMesh));
  const canTake = () => running && !busy && !again.hidden && cafe.open() && !cafe.cleaning() && !holding && !carrying && !sitting;
  // The order screen on the wall is in front of the eye, near enough to touch.
  function atOrderScreen() {
    const node = k.scene.getObjectByName('Cafe_OrderScreen');
    if (!node?.visible) return false;
    const to = node.getWorldPosition(new THREE.Vector3()).sub(k.camera.position), far = to.length();
    return far < 4.5 && to.normalize().dot(k.camera.getWorldDirection(new THREE.Vector3())) > 0.93;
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

  /* ---- Delays: on the game's clock -------------------------------------- */
  // A delay waits with the game while the tab is hidden, and reset() drops it: nothing a recipe
  // had started can finish a step of the next one.
  const delays = [];
  function after(secs, then) { delays.push({ left: secs, then }); }
  function stepDelays(dt) {
    for (const d of delays) d.left -= dt;
    for (let i = 0; i < delays.length;) {
      if (delays[i].left > 0) i++;
      else delays.splice(i, 1)[0].then();       // it may add others, or drop them all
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
    if (paused) { last = now; requestAnimationFrame(frame); return; }
    // A frame can be stamped earlier than the moment the game started: time never runs back.
    const took = Math.max(0, now - last || 0), dt = Math.min(0.05, took / 1000), began = performance.now();
    quality.frame(took / 1000);
    residence?.animate(dt,upstairs ? k.camera.position : null);
    storeroom?.animate(dt,upstairs ? null : k.camera.position);
    last = now;
    const filming = world?.filming();
    if (filming) stroll = null;
    else if (stroll && !moving()) strollStep(dt); else { stroll = null; walk(dt); }
    if (!filming) settle(dt);
    autoStep();
    outline(dt);
    stepTweens(dt);
    stepCounters(dt);
    stepAnimations(dt);
    stepDelays(dt);
    stepHand(dt);
    pouring.land(dt, busy ? null : pourStep());
    world?.runSwing(dt);
    phys?.step(dt);
    cold.update(dt);
    lab.update(dt);
    stations.update(dt, cafe.stations());
    till?.update(dt);
    // Lift music in the kitchen; in the room, the café's own, and the voices of whoever is in it.
    const here = k.camera.position, inKitchen = here.z < 1.95 && here.x > -2.9 && here.x < 2.6;
    sound.music(filming ? null : cafe.open() && cafe.shut() ? null : inKitchen ? 'kitchen' : cafe.night() ? 'night' : 'salon');
    sound.murmur(filming || !cafe.open() || cafe.shut() ? 0 : Math.min(1, (customers?.sat?.() ?? 0) / 6), k.camera);
    root.dataset.phase = cafe.phase();
    // Restore covers, carton obstacles and regulars before assigning seats.
    // A reopened save can have orders waiting on its very first frame.
    // The player's own body (world.js › runSelf): where they stand or sit, and whether they walk.
    world?.update(dt, { ...cafe.world(), body: { eye: EYE, moving: !sitting && (moving() || Boolean(stroll)), seat: sitting ? { x: sitting.x, z: sitting.z, top: sitting.top, floor: sitting.floor, yaw: Math.atan2(sitting.fx, sitting.fz) } : null } });
    customers?.call(canTake() && !cafe.shut() && !cafe.quiet());
    customers?.update(dt, cafe.mood(), cafe.open(), cafe.rail(), cafe.staff(), cafe.upstairs());
    glowTick(performance.now());
    upgrades?.update(dt, cafe.tech(), cafe.open());
    machines?.update(dt, cafe.machine(), cafe.open());
    radio?.update(dt, cafe.onAir(), cafe.open());
    deckSets?.update(dt, cafe.open() && cafe.upstairs());
    glassware.update(dt,pouring.state().into,pouring.ml);
    extinguisher.update(dt);
    sound.extinguisher(extinguisher.firing, extinguisher.remaining, extinguisher.audio, k.camera);
    fire.update(dt,pouring.ml);
    k.update(dt);
    k.keepPace?.(took, performance.now() - began);
    // Fold the card only for a real action, not the half-second of setting something down.
    if (!!holding !== root.classList.contains('is-carrying')) root.classList.toggle('is-carrying', !!holding);
    working = busy ? working + dt : 0;
    if ((working > .5) !== card.classList.contains('is-working')) card.classList.toggle('is-working', working > .5);
    const locked = !dialOpen || working > .5;
    if (dial.disabled !== locked) dial.disabled = locked;
    draw();
    const name = aimed();
    const door = !busy && !sitting && !holding && !carrying && doorsHere()?.near(k.camera.position,look.yaw,look.pitch);
    if (charge.on && performance.now() - charge.t0 > 220) {
      const n = Math.round(power() * 10);
      target.textContent = `${t('Throw')} ${'▮'.repeat(n)}${'▯'.repeat(10 - n)}`;
    } else if (door && !upstairs) target.textContent = door.open ? t('E: close storeroom') : t('E: open storeroom');
    else if (door) target.textContent = 'E · ' + t(door.open ? 'Close door' : 'Open door');
    else target.textContent = (!name && !busy && !holding && !carrying && ambientAction()) || (canTake() && !tillAhead() ? t('E: take the order') : describe(name));
    target.classList.toggle('is-wanted', !!name && name === wanted());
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
    after(arg, () => f.stop?.());
  }

  // render.js animates; the game draws the frame (through Gemini's composer when there is one).
  function draw() {
    if (k.render) k.render(); else k.renderer.render(k.scene, k.camera);
  }

  /* ---- The pause menu ---------------------------------------------------- */
  // Esc: the game stands still (the brew, the walk, the customers' patience) and the menu comes up.
  // With the mouse taken, the browser keeps that key for itself and only lets the mouse go: that is
  // the sign (pointerlockchange), unless a card of the café or a scene asked for the mouse.
  // A film stops the same way, and with Space or P: picture, voices and letters go on from there.
  const menu = root.querySelector('[data-kitchen-menu]');
  let paused = false;
  const cardOpen = () => Boolean(root.querySelector(world?.filming() ? '.talk__replies:not([hidden]), .options:not([hidden]), .ending:not([hidden])' : '.cafe__shop:not([hidden]), .talk:not([hidden]), .options:not([hidden]), .ending:not([hidden])'));
  function pause(on) {
    if (paused === on || (on && !running)) return;
    paused = on;
    menu.hidden = !on;
    // Half way through a film there is no recipe to start again, and nowhere else to go.
    menu.classList.toggle('is-film', on && Boolean(world?.filming()));
    cafe.pause(on);
    sound.pause(on);
    if (on) { letGo(); document.exitPointerLock?.(); menu.querySelector('[data-kitchen-resume]').focus(); }
    else { settings.open(false); if (running) lockPointer(); }
  }

  /* ---- Entering and leaving --------------------------------------------- */
  let starting = false;
  // `asked`: the player pressed something (a full screen and the sound need that). The page
  // itself starts the game with the first order of the screen, with no press.
  async function play(key, asked = true) {
    if (running || starting) return;
    starting = true;
    if (asked) sound.unlock();
    method = key;
    recipe = recipeFor(key);
    // Full screen is the player's to ask for (the pause menu, Esc): the game never takes it by itself.
    try { await load(); } catch (err) {
      setStatus('The kitchen could not load. Check your connection and try again.');
      console.error(err);
      return;
    } finally { starting = false; }
    picker.hidden = true;
    running = true;
    reset();
    placePlayer();
    if (cleanupVisit && !asked && residence) visit(5);
    showRecipe(recipe);
    if (tour) card.style.display = recipe.free ? 'none' : '';
    if (tour && recipe.free) {
      const guide = ['salon','mural','terraza','almacen'].includes(params.get('visita'))
        ? t('6 Café · 7 Tables · 8 Kitchen · 9 Windows · 0 Mural')
        : t('1 Study · 2 Back room · 3 Lookout · 4 Patio · 5 Stairs · 6 Café');
      flash(guide, 7500);
    }
    hud.hidden = false;
    root.classList.add('is-playing', 'was-playing');
    k.resize();
    await k.fit?.();
    if (!running) return;                       // left while the picture was being fitted
    quality.restart();
    last = performance.now();
    requestAnimationFrame(frame);
    if (asked && matchMedia('(pointer: fine)').matches) lockPointer();
    if (!asked) hold();
  }
  function stop() {
    if (paused) { running = false; pause(false); }
    running = false;
    sound.music(null);
    unpaint();
    sound.stopAll(); sound.fire(0);
    letGo();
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
    // In full screen the page may keep Esc for its menu; holding it still leaves (where the browser allows).
    try { el.requestFullscreen({ navigationUI: 'hide' })?.then?.(() => navigator.keyboard?.lock?.(['Escape'])).catch?.(() => {}); } catch { /* the button can try again */ }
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
    const b = e.target.closest('[data-method], [data-free]');
    if (b && !b.disabled) play(b.dataset.method ?? 'free');
  });
  // The first press of anything: the sound may start now.
  addEventListener('pointerdown', () => sound.unlock(), { once: true });
  addEventListener('keydown', () => sound.unlock(), { once: true });
  // The game starts by itself, with the order the screen shows first: nobody picks a coffee.
  // kitchen.html?menu opens on the practice menu instead (methods, free play, the controls).
  const direct = !params.has('menu') && (!tour || cleanupVisit);
  root.classList.toggle('is-direct', direct);
  load().then(() => { if (!running && (direct || tour)) play(tour && !cleanupVisit ? 'free' : cafe.next(), false); }).catch(() => {});

  restart.addEventListener('click', () => { pause(false); startOver(); });
  again.addEventListener('click', () => { if (nextOrder()) sound.page(); lockPointer(); });
  leave.addEventListener('click', stop);

  canvas.addEventListener('click', () => {
    if (!running) return;
    if (charge.swallowClick) { charge.swallowClick = false; return; }
    if (matchMedia('(pointer: fine)').matches && document.pointerLockElement !== canvas) { lockPointer(); return; }
    if (world?.filming()) return;
    use();
  });
  // Hold the left button while carrying something to wind up a throw.
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && running && document.pointerLockElement === canvas && !world?.filming()) startCharge('mouse', e);
  });
  document.addEventListener('mouseup', (e) => {
    if (e.button === 0 && charge.on && charge.from === 'mouse' && endCharge(e)) charge.swallowClick = true;
  });
  document.addEventListener('mousemove', (e) => {
    if (!running || document.pointerLockElement !== canvas || world?.filming()) return;
    if(carrying && keys.has('KeyF')){
      if(e.shiftKey)turnGrip(0,0,-e.movementX*.008);
      else turnGrip(e.movementX*.008,e.movementY*.008);
      return;
    }
    stroll = null;
    look.yaw -= e.movementX * 0.0022 * option('look');
    look.pitch -= e.movementY * 0.0022 * option('look');
    sway.vx += e.movementX * 0.004; sway.vy += e.movementY * 0.004;
    applyLook();
  });
  canvas.addEventListener('wheel',e=>{
    if(running&&!busy&&!holding&&dialOpen&&['Grinder','Grinder_Button'].includes(aimed())){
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
  // The window has lost the keyboard and the mouse (Alt+Tab, another tab, Esc): no release will
  // arrive, so nothing is held down any more. In another tab the sound waits too.
  function letGo() {
    keys.clear(); fingers.clear(); touch = null; rest(); fast = false;
    tilting = touchTilt = charge.on = false;
    sound.extinguisher(false);
  }
  window.addEventListener('blur', letGo);
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) return;
    letGo();
    // A card opens in the same breath as it lets the mouse go: look once it had time to.
    setTimeout(() => { if (running && !document.pointerLockElement && !cardOpen()) pause(true); }, 60);
  });
  menu.querySelector('[data-kitchen-resume]').addEventListener('click', () => pause(false));
  root.querySelector('[data-kitchen-pause]').addEventListener('click', () => pause(true));
  // Before anybody else hears the key: a card that is open closes itself with it, and is left to.
  document.addEventListener('keydown', (e) => {
    const film = Boolean(world?.filming()), stops = film ? ['Escape', 'Space', 'KeyP'] : ['Escape'];
    if (!running || e.repeat || cardOpen()) return;
    // The browser gives the mouse only after a click or a key: in a film, the first one of any kind.
    if (film && !paused && e.code !== 'Escape' && !document.pointerLockElement && matchMedia('(pointer: fine)').matches) lockPointer();
    if (!stops.includes(e.code)) return;
    // Space on a button of the menu presses it.
    if (paused && e.code === 'Space' && e.target.closest?.('button, a, select')) return;
    e.preventDefault(); e.stopPropagation();
    pause(!paused);
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); sound.pause(document.hidden || paused); });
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
    if (dx || dy) stroll = null;
    look.yaw -= dx * 0.005 * option('look'); look.pitch -= dy * 0.005 * option('look'); applyLook();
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
      if(!holding && performance.now()-touch.start>460 && phys?.has(aimed(true))) seize();
      else use();
      charge.swallowClick=true;
    }
    if(threw) charge.swallowClick=true;
    touch = null;
  });

  /* ---- Touch screens: a stick to walk with, and the keys as buttons ------------- */
  const stick = root.querySelector('[data-kitchen-stick]'), knob = stick?.firstElementChild;
  const touchy = (on = true) => root.classList.toggle('is-touch', on);
  if (matchMedia('(pointer: coarse)').matches) touchy();
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchy(); }, { capture: true, passive: true });
  function push(e) {
    const r = stick.getBoundingClientRect(), half = r.width / 2;
    let x = (e.clientX - r.left - half) / (half * 0.7), y = (e.clientY - r.top - half) / (half * 0.7);
    const far = Math.hypot(x, y);
    pad.run = far > 1.35;         // the finger well past the ring: run
    if (far > 1) { x /= far; y /= far; }
    pad.x = Math.abs(x) < 0.12 ? 0 : x; pad.y = Math.abs(y) < 0.12 ? 0 : y;
    knob.style.transform = `translate(${x * half * 0.7}px, ${y * half * 0.7}px)`;
  }
  function rest() { pad.x = pad.y = 0; pad.run = false; if (knob) knob.style.transform = ''; stickId = null; }
  let stickId = null;
  if (stick) {
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /* gone already */ } stroll = null; push(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) push(e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(type, (e) => { if (e.pointerId === stickId) rest(); });
    // A key held: E uses on a short press and throws on a long one, R tilts while it is held.
    const key = (sel, down, up) => {
      const el = root.querySelector(sel);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('is-down'); if (running) down(); });
      for (const type of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(type, () => { if (!el.classList.contains('is-down')) return; el.classList.remove('is-down'); if (running) up?.(type === 'pointerup'); });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    key('[data-kitchen-use]', () => { if (!startCharge('pad')) use(); }, (done) => { if (charge.on && charge.from === 'pad' && !endCharge() && done) use(); });
    key('[data-kitchen-drop]', () => { if (carrying) { tilting = false; clearGrip(); } });
    key('[data-kitchen-tilt]', () => { tilting = true; }, () => { tilting = false; });
    key('[data-kitchen-jump]', () => jump());
    // The recipe card folds to the step in hand; a tap on its title opens it.
    root.querySelector('[data-kitchen-recipe]').addEventListener('click', () => { if (root.classList.contains('is-touch')) card.classList.toggle('is-open'); });
  }

  const GAME_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'Space', 'KeyR', 'KeyF', 'KeyX'];
  document.addEventListener('keydown', (e) => {
    fast = e.shiftKey;
    if (!running || document.pointerLockElement !== canvas || world?.filming()) return;
    if (tour && recipe.free && /^Digit[0-9]$/.test(e.code) && !holding && !carrying && !busy && !sitting) {
      e.preventDefault();
      if (!e.repeat) visit((Number(e.code.at(-1))+9)%10);
      return;
    }
    if(e.code==='KeyZ'){
      e.preventDefault();
      if(!e.repeat){k.camera.fov=k.camera.fov===normalFov?22:normalFov;k.camera.updateProjectionMatrix();}
      return;
    }
    if(e.code==='KeyI'){e.preventDefault();focusOn('ColdWater');return;}
    if(e.code==='KeyQ'){e.preventDefault();findNext();return;}
    if(e.code==='Backspace'){e.preventDefault();if(!e.repeat)startOver();return;}
    if(/^(Digit|Numpad)[1-7]$/.test(e.code)){e.preventDefault();if(!e.repeat)chooseGrade(Number(e.code.at(-1)));return;}
    if (!GAME_KEYS.includes(e.code)) return;
    e.preventDefault();
    if(e.code==='KeyE' && e.shiftKey && !holding){seize();return;}
    if(e.code==='KeyX'){
      if(carrying){tilting=false;clearGrip();}
      return;
    }
    if (e.code === 'KeyR') { tilting = true; return; }
    if (e.code === 'Space') { if (!e.repeat) jump(); return; }
    if (e.code === 'KeyE') {
      if (e.repeat) return;
      if (!startCharge('key', e)) use(true);          // something in hand: a short press uses, a long one throws
    } else keys.add(e.code);
  });
  document.addEventListener('keyup', (e) => {
    fast = e.shiftKey;
    keys.delete(e.code);
    if (e.code === 'KeyR') tilting = false;
    if (e.code === 'KeyE' && charge.on && charge.from === 'key' && !endCharge(e) && running) use();
  });
  // Sound on and off from the recipe card.
  const soundBtn = root.querySelector('[data-kitchen-sound]');
  function labelSound() { soundBtn.textContent = t(sound.muted ? 'Sound on' : 'Sound off'); }
  soundBtn.addEventListener('click', () => {
    sound.muted = !sound.muted;
    labelSound();
    soundBtn.setAttribute('aria-pressed', String(sound.muted));
  });
  // The volume, the music and the speed of the view (options.js).
  const settings = optionsCard(root, t, { free: () => document.exitPointerLock?.(), closed: () => { if (running && !paused) lockPointer(); } });
  root.querySelector('[data-kitchen-options]').addEventListener('click', () => settings.open(true));
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyO' || !running || world?.filming() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); settings.open(true);
  });
  // A new language: everything this file wrote is written again, the brew goes on.
  onLanguage(() => {
    labelGraphics(); labelPicker(); labelDial(); labelFull(); labelSound(); settings.relabel();
    cafe.relabel();
    till?.label(t('Shop'));
    sayAgain(againText);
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
      world: () => world,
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
      focus:()=>{focusOn(wanted(),true);return aimed();},
      use, state: () => {
        const s = pourStep();
        return { step, id: recipe?.steps[step]?.id, grade: recipe?.grade, holding, busy, carrying, want: wanted(), pour: s && { source: s.source, target: s.target, goal: s.goal, got: pouring.got(s.target), ...pouring.state() } };
      },
      pouring: () => pouring,
      aimAtPoint(x, y, z) {
        const p = k.camera.position;
        look.yaw = Math.atan2(-(x - p.x), -(z - p.z));
        look.pitch = Math.atan2(y - p.y, Math.hypot(x - p.x, z - p.z));
        applyLook();
        k.scene.updateMatrixWorld(true);
      },
      // Sit on a seat the room has (customers.seatNear gives them), get up again, and where the view points.
      sit: (seat) => sitDown(seat), rise: () => standUp(), view: () => ({ ...look, seated: Boolean(sitting) }),
      // Stand somewhere (x and z of the floor) and look at a point: for pictures of the rooms.
      standAt(x, z, lx, ly, lz, roof = false) {
        upstairs = roof && !!k.nodes.Lookout_Stairs && onLookout(x,z);
        k.camera.position.set(x,EYE+(upstairs ? lookoutHeight(x,z) : k.nodes.Terrace_Turf ? (residenceFloor(x,z) ?? terraceHeight(x,z)) : 0),z);
        if (lx !== undefined) this.aimAtPoint(lx, ly, lz);
      },
      phys: () => phys, grab: (name) => grab(name), throwIt: (p = 1) => throwHeld(p), setDown: () => setDown(),
      solids: () => solids(), free: (x, z) => upstairs ? onLookout(x,z) && (!residence || residence.clear(x,z)) : free(x,z),
      tilt: (on) => { tilting = on; },
      sway: (x, y) => { sway.vx += x; sway.vy += y; },
      kitchen: () => k, fire: () => fire, stations: () => stations, till: () => till, customers: () => customers, upgrades: () => upgrades, machines: () => machines, radio: () => radio, upstairs: () => deckSets, atTill: () => { aimed(); return Boolean(till?.owns(aimedMesh)); }, quality: () => quality,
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
