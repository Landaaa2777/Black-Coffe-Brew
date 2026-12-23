import * as T from 'three';

// What is dissolved in a liquid, and how that looks. Every vessel of the kitchen keeps one
// of these: how much of each thing there is per millilitre, next to the undiluted drink
// (coffee 1 is filter coffee; an espresso is stronger). What is left over is water.
// Alcohol has no colour; fire.js looks for it.
const PARTS=['coffee','milk','caramel','vanilla','alcohol'];
export const ESPRESSO=2.5;
export const mixture=(o={})=>({coffee:0,milk:0,caramel:0,vanilla:0,alcohol:0,...o});
export const PURE={
  water:mixture(),coffee:mixture({coffee:1}),espresso:mixture({coffee:ESPRESSO}),moka:mixture({coffee:1.7}),
  milk:mixture({milk:1}),caramel:mixture({caramel:1}),vanilla:mixture({vanilla:1}),alcohol:mixture({alcohol:1}),
};
export const copyMix=(to,from)=>{for(const k of PARTS)to[k]=from[k]||0;return to;};
// `added` ml of one into `ml` of the other, by volume. Returns how different they were.
export function stirIn(mix,ml,from,added){
  const f=added/Math.max(1e-9,ml+added);let apart=0;
  for(const k of PARTS){const d=(from[k]||0)-mix[k];apart=Math.max(apart,Math.abs(d));mix[k]+=d*f;}
  return apart;
}
// The nearest of the plain kinds: for its sound, its drops and its puddles.
export function kindOf(mix){
  if(mix.coffee>.12&&(mix.milk<.8||mix.coffee>.3))return 'coffee';
  if(mix.milk>.3)return 'milk';
  if(mix.caramel>.3)return 'caramel';
  if(mix.vanilla>.3)return 'vanilla';
  return mix.coffee>.12?'coffee':'water';
}
// Grams of ground coffee per ml of water that give filter coffee in the end.
export const DOSE=.06;

// Light lost per metre of drink, red, green and blue. Coffee takes blue first, then green:
// a little of it turns water to straw, more to amber, and a full cup is nearly black.
const COFFEE=[50,96,160],CARAMEL=[11,40,96],VANILLA=[3.5,15,44];
const milkWhite=[.92,.87,.77],caramelTone=[.147,.024,.003],vanillaTone=[.658,.305,.039];
export const makeLook=()=>({absorb:new T.Vector3(),tone:new T.Vector3(...milkWhite),cloud:0});
export function lookOf(mix,out){
  const {coffee,milk,caramel,vanilla}=mix,tone=[0,0,0];
  const a=[0,1,2].map(i=>COFFEE[i]*coffee+CARAMEL[i]*caramel+VANILLA[i]*vanilla);
  out.absorb.set(a[0],a[1],a[2]);
  // Milk scatters the light back. How much of each colour returns follows Kubelka and Munk:
  // the more coffee for the same milk, the darker.
  const clouded=1-Math.exp(-16*milk),syrup=.22*Math.min(1,caramel+vanilla)*(1-clouded);
  for(let i=0;i<3;i++){
    const ks=a[i]*.0041*(i===2?1.25:.9)/(milk+.015),back=1+ks-Math.sqrt(ks*ks+2*ks);
    const thick=(caramelTone[i]*caramel+vanillaTone[i]*vanilla)/Math.max(1e-6,caramel+vanilla);
    tone[i]=clouded+syrup>1e-4?(milkWhite[i]*back*clouded+thick*syrup)/(clouded+syrup):milkWhite[i];
  }
  out.tone.set(tone[0],tone[1],tone[2]);
  out.cloud=clouded+syrup;
  return out;
}

// The shared shader of every drink. While two liquids are still mixing, `swirl` draws the
// streaks of one inside the other.
export const drinkUniforms=()=>({
  fxAbsorb:{value:new T.Vector3()},fxTone:{value:new T.Vector3(...milkWhite)},fxCloud:{value:0},
  fxSwirl:{value:0},fxClock:{value:0},
});
export const DRINK_GLSL=`
  uniform vec3 fxAbsorb,fxTone;
  uniform float fxCloud,fxSwirl,fxClock;
  float inkGrain(vec3 p){p=fract(p*.3183+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float inkNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(inkGrain(i),inkGrain(i+vec3(1,0,0)),f.x),mix(inkGrain(i+vec3(0,1,0)),inkGrain(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(inkGrain(i+vec3(0,0,1)),inkGrain(i+vec3(1,0,1)),f.x),mix(inkGrain(i+vec3(0,1,1)),inkGrain(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  // 1 when it is mixed; above and below it inside the streaks. q is in metres.
  float inkStreaks(vec3 q){
    if(fxSwirl<.004)return 1.;
    vec3 p=q*vec3(62.,34.,62.)+vec3(0.,fxClock*.9,0.);
    p.xz+=1.7*vec2(inkNoise(p.zyx*.6+fxClock*.24),inkNoise(p.yxz*.6-fxClock*.19));
    float n=inkNoise(p)*.68+inkNoise(p*2.3)*.32;
    return max(0.,1.+fxSwirl*(3.*n-1.5));
  }
  // Colour and cover of a drink: \`film\` is the cover of plain water there, \`water\` its colour,
  // \`behind\` the light of what shows through, \`light\` what falls on it, \`glow\` how much
  // of it the coffee gives back from inside, \`depth\` in metres.
  vec4 inkDrink(float depth,float streak,vec3 water,float film,vec3 behind,vec3 light,vec3 glow){
    vec3 through=exp(-fxAbsorb*streak*depth);
    float least=min(through.r,min(through.g,through.b));
    float cover=1.-(1.-film)*least;
    vec3 c=water*film*through+behind*(through-least)*(1.-film)+vec3(.030,.0142,.0056)*glow*(1.-through.g);
    float cloud=clamp(fxCloud*mix(1.,streak,.6),0.,1.);
    c=mix(c,fxTone*light,cloud);cover=mix(cover,1.,cloud);
    return vec4(c/max(cover,.001),cover);
  }
`;
export function showLook(uniforms,look){
  uniforms.fxAbsorb.value.copy(look.absorb);uniforms.fxTone.value.copy(look.tone);uniforms.fxCloud.value=look.cloud;
}
