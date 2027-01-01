// The brewing kit of each island method. Since turn 25 every kit is built once and
// stays in the kitchen; loose pieces (filters, lids, spoons, baskets) rest beside
// their brewer until a step seats them. Common materials are reused.
import * as T from 'three';
import {V,group,box,cyl,ring,pipe,shell,footShade,finish,label,mesh} from './wares.js';

// What each kit stands on, for its contact shadow: width and depth in metres, the radius of the corners and how dark.
// Smaller than the foot itself, as they were, the shadows stayed hidden under it and the kits looked pasted on.
const BURNER=[.213,.194,.01,.85];
const FOOT={cowboy:BURNER,turkish:BURNER,percolator:BURNER,napoletana:BURNER,cold:[.104,.104,.052,.5],kyoto:[.214,.214,.107,.8],
  siphon:[.198,.198,.099,.8],electric:[.262,.183,.012,.85],switch:[.118,.118,.059,.5],nel:[.118,.118,.059,.5],phin:[.074,.074,.037,.5]};

export function buildKit(root,id,M){
  const {metal,brass,wood,copper,black,enamel,paper,glass,rim,rubber}=M;
  const main=group(root),pot=group(main),upper=group(pot);
  const pieces={main,pot,upper};
  // rest: where a loose piece waits, in the kit's frame: [x,y,z, rx,ry,rz].
  // bodies: what physics.js turns into rigid bodies (label, material, kg, pushable).
  const rest=pieces.rest={},bodies=pieces.bodies=[];
  const body=(key,label,mat,mass,push=false)=>bodies.push({key,label,mat,mass,push});
  const tapered=(p,m,y,h,r1,r2=r1)=>{
    // The underside stands clear of the counter: in the same plane the two flickered in a star.
    shell(p,m,[[0,.0006],[r1-.003,.0006],[r1-.0026,0],[r1,.004],[r2,h],[r2-.002,h],[r1-.002,.005],[0,.005]],0,y);
    ring(p,m===glass?rim:metal,r2,.00155,y+h);
    ring(p,m===glass?rim:m,r1-.001,.0016,y+.003);
  };
  const handle=(p,m,r,y,h)=>{
    pipe(p,m,.005,[[r,y,0],[r+.036,y+.005,0],[r+.058,y+h*.62,0],[r+.045,y+h,0],[r,y+h,0]]);
  };
  const spout=(p,m,r,y,h)=>{
    pipe(p,m,.009,[[-r,y,0],[-r-.026,y+.019,0],[-r-.046,y+h-.014,0],[-r-.063,y+h,0]]);
    pieces.lip=group(p,-r-.063,y+h);
  };
  function vessel(p,y,r,h,m=glass){
    tapered(p,m,y,h,r*(m===enamel?.79:1),r*.97);handle(p,m===glass?rim:m,r*.94,y+.019,h*.61);
    return group(p,0,y+.006);
  }
  function pad(p,y,r){
    const o=cyl(p,paper,r,.002,y);
    ring(p,metal,r,.0016,y);return o;
  }
  function basket(p,y,r,h){
    tapered(p,metal,y,h,r);
    for(let i=0;i<3;i++)ring(p,metal,r,.001,y+.009+i*.01);
    const holes=new T.InstancedMesh(new T.CylinderGeometry(.0011,.0011,.001,6),black,96);
    holes.layers.set(1);p.add(holes);
    for(let i=0;i<96;i++){
      const a=i*2.4,d=Math.sqrt(i/96)*(r-.004);
      holes.setMatrixAt(i,new T.Matrix4().makeTranslation(d*Math.cos(a),y+.0054,d*Math.sin(a)));
    }
  }
  function spoon(p,x,y,mat){
    // Flat underside at z=-.0015 (spoon) or -.002 (bamboo paddle), so both lie flat.
    const s=group(p,x,y,.006);
    if(mat===wood){
      box(s,mat,.024,.05,.004,0,.025,0,.0018);
      box(s,mat,.01,.156,.004,0,.1185,0,.0018);
      return s;
    }
    const k=.013,bowl=shell(s,mat,[[0,0],[k*.5,.0004],[k*.8,.0018],[k,.005],[k*.94,.005],[k*.76,.0027],[k*.45,.0013],[0,.0009]]);
    bowl.rotation.x=Math.PI/2;bowl.scale.z=1.65;bowl.position.set(0,.0195,-.0015);
    box(s,mat,.0075,.1605,.003,0,.11625,0,.0014);
    return s;
  }
  function burner(){
    box(main,black,.211,.023,.192,0,.013,0,.008);
    box(main,metal,.213,.006,.194,0,.007,0,.003);
    ring(main,metal,.085,.001,.025);
    pieces.heat=ring(main,new T.MeshBasicMaterial({color:0xff5317}),.078,.002,.026);
    pieces.heat.visible=false;
    const dial=cyl(main,black,.012,.012,.014,.067,.099);
    dial.rotation.x=Math.PI/2;pot.position.y=.027;
  }
  // Which side tools come from, as a turn from the kit's right (+x) towards its front (+z),
  // so the kettle or the jar stays clear of what stands beside the brewer.
  pieces.kettleYaw={turkish:.9,nel:.9,siphon:.9,electric:.9}[id]||0;
  pieces.serveYaw=id==='cold'?1:0;
  // Brew baskets that slide out to the front to be loaded, in metres.
  pieces.drawer={electric:.15,kyoto:.16}[id]||0;
  const isCold=id==='cold'||id==='kyoto';
  const stove=['cowboy','turkish','percolator','napoletana'].includes(id);
  if(stove){burner();body('main','Burner','metal',1.3);}
  if(stove||isCold){
    main.position.x=-.059;
    if(!isCold){
      const cup=pieces.cup=group(root,.154,0,.058),r=id==='turkish'?.031:.046,h=id==='turkish'?.056:.093;
      cyl(cup,enamel,r*1.66,.006,.003);ring(cup,brass,r*1.55,.0006,.006);
      pieces.output=vessel(cup,.007,r,h,enamel);
      pieces.outRadius=r*.85;pieces.outHeight=h*.77;
      // The mug narrows towards its foot: the coffee follows the inside of the wall.
      pieces.outProfile=y=>r*.79-.0028+(y+.001)*r*.18/(h-.005);
      footShade(cup,r*3.32,r*3.32,r*1.66,.8,.036).name='Kit_Shadow';
      body('cup',id==='turkish'?'Demitasse':'Enamel mug','ceramic',id==='turkish'?.1:.26,true);
    }
  }
  const shadow=footShade(stove?main:pot,...FOOT[id],.048,id==='electric'?-.044:0);shadow.name='Kit_Shadow';
  let floor=.006,r=.049,h=.09,top=.117,basketY=.009,basketR=.04,basketTop=.112,body0=pot,wet=0;
  if(id==='cowboy'||id==='turkish'){
    const turk=id==='turkish',m=turk?copper:metal;
    r=turk?.027:.079;h=turk?.072:.091;top=h+.012;basketTop=top;basketR=r*.88;
    if(turk){
      shell(pot,m,[[0,0],[.039,0],[.042,.006],[.034,.043],[.028,.068],[.036,.083],[.034,.084],[.026,.069],[.039,.007],[0,.007]]);
      for(let i=0;i<4;i++)ring(pot,brass,.0396-.00078*i,.0008,.018+i*.004);
      const mill=pieces.mill=group(root,.207,0,-.081);
      cyl(mill,wood,.029,.155,.079);
      for(const y of [.012,.048,.142,.155])ring(mill,brass,.029,.0026,y);
      cyl(mill,brass,.031,.009,.162);cyl(mill,metal,.004,.026,.175);
      const crank=pieces.crank=group(mill,0,.189);
      box(crank,metal,.076,.004,.01,.033,0,0,.002);cyl(crank,wood,.009,.026,.015,.066);
      footShade(mill,.06,.06,.03,.8,.036).name='Kit_Shadow';
      body('mill','Hand mill','metal',.45,true);
    }else tapered(pot,m,0,top,r);
    const stem=group(pot,r,.058,0);stem.rotation.z=.38;stem.rotation.y=.51;
    box(stem,m,.06,.009,.016,.026,0,0,.004);
    box(stem,wood,.127,.018,.023,.111,0,0,.008);
    // It pours over its side, a quarter turn from the handle, which then points at the player.
    const lipR=turk?.035:r;pieces.lipYaw=.51-Math.PI/2;
    pieces.lip=group(pot,lipR*Math.cos(pieces.lipYaw),top,-lipR*Math.sin(pieces.lipYaw));
    if(turk)pieces.profile=y=>y<.063?.0384-Math.max(0,y-.001)*.21:.0254+(y-.063)*.53;
    else wet=.0764;
    // The spoon leans on the rim (the cezve's on its neck) across from the handle, bowl down.
    // Its flat underside touches the rim and its tip the floor.
    const off=turk?-.0072:.004;
    pieces.spoon=spoon(pot,0,turk?.0077:.0055,metal);
    pieces.spoon.position.x=-off*Math.cos(.51);pieces.spoon.position.z=off*Math.sin(.51);
    pieces.spoon.quaternion.setFromAxisAngle(V(Math.sin(.51),0,Math.cos(.51)),turk?.47:.63)
      .multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2+.51));
    body('pot',turk?'Cezve':'Saucepan','metal',turk?.22:.55);
    body('spoon',turk?'Spoon':'Long spoon','metal',turk?.02:.05);
  }else if(id==='cold'){
    r=.046;h=.155;top=.199;pieces.profile=y=>.049-y*.021;basketR=.043;basketTop=top;
    tapered(pot,glass,0,top,.052,.048);
    for(let i=0;i<3;i++)ring(pot,rim,.048,.0016,.185+.005*i);
    pieces.cap=group(pot,0,.203);
    cyl(pieces.cap,wood,.051,.017,0);ring(pieces.cap,metal,.05,.002,-.006);
    pieces.spoon=spoon(pot,0,.041,metal);
    pieces.strainer=group(root,.148,.169,0);pieces.strainer.rotation.y=Math.PI/2;   // handle to the back
    ring(pieces.strainer,metal,.053,.002,0);
    const sieve=finish(0xb3a18d,.5,.5,{wireframe:true});
    mesh(pieces.strainer,new T.SphereGeometry(.052,36,18,0,Math.PI*2,Math.PI/2,Math.PI/2),sieve).scale.y=.63;
    box(pieces.strainer,wood,.111,.009,.014,.103,0,0,.004);
    pieces.lip=group(pot,r,top);
    rest.cap=[-.059,.0085,.14];
    rest.spoon=[.07,.0018,-.085,-Math.PI/2,0,Math.PI/2];
    rest.strainer=[-.04,.033,-.2];
    body('pot','Cold brew jar','glass',.55,true);body('cap','Jar lid','wood',.06);
    body('spoon','Long spoon','metal',.03);body('strainer','Strainer','metal',.1);
  }else if(id==='percolator'){
    r=.064;h=.101;top=.162;
    tapered(pot,metal,0,top,.072,.064);
    pieces.profile=y=>Math.min(.064,.0688-.0494*y);   // the pot narrows towards its rim
    handle(pot,black,.069,.043,.092);spout(pot,metal,.068,.073,.081);
    cyl(pot,metal,.006,.16,.084);ring(pot,metal,.035,.003,.008);
    basket(upper,.113,.058,.046);basketY=.12;basketR=.054;basketTop=.16;
    const cap=pieces.cap=group(pot,0,.163);
    cyl(cap,metal,.068,.013,0,0,0,.054);
    tapered(cap,glass,.006,.035,.023,.02);
    pieces.perk=cyl(pot,M.coffee,.005,.03,.174);pieces.perk.visible=false;
    rest.upper=[-.06,-.1125,-.17];rest.cap=[-.06,.0065,.18];
    body('pot','Percolator','metal',.7);body('upper','Percolator basket','metal',.08);
    body('cap','Percolator lid','metal',.1);
  }else if(id==='napoletana'){
    r=.052;h=.093;top=.107;
    tapered(pot,metal,0,.11,.056);basket(upper,.11,.055,.038);
    basketY=.116;basketTop=.149;basketR=.05;
    const cap=pieces.cap=group(pot,0,.269);cap.rotation.z=Math.PI;
    tapered(cap,metal,0,.12,.058,.055);
    spout(cap,metal,.055,.044,.07);
    // The boiler's handle and rings on the boiler; the top pot's on the top pot
    // (cap-local: y = .269 - y, x mirrored), so they go with it when it is lifted off.
    // Both handles are across from the spout, like a jug's.
    box(pot,wood,.115,.014,.023,-.112,.065,0,.006);box(cap,wood,.115,.014,.023,.112,.068,0,.006);
    for(const y of [.015,.103])ring(pot,metal,.056,.002,y);
    for(const y of [.109,.012])ring(cap,metal,.056,.002,y);
    pieces.second=group(cap,0,.006);pieces.secondHeight=.098;pieces.secondRadius=.051;
    rest.upper=[-.06,-.1095,-.17];rest.cap=[-.06,0,.2];
    body('pot','Cuccumella','metal',.35);body('upper','Cuccumella filter','metal',.07);
    body('cap','Cuccumella top','metal',.28);
  }else if(id==='siphon'){
    cyl(pot,black,.099,.013,.007);
    cyl(pot,metal,.007,.32,.163,.09);ring(pot,metal,.0285,.0035,.2495);   // the clamp, round the neck of the globe
    box(pot,metal,.064,.007,.014,.061,.2495,0,.003);
    // The alcohol lamp stands loose under the globe: blown glass, a copper collar, a cotton wick.
    // fire.js draws its flame, which burns while pieces.heat is visible, from the tip of the wick.
    const lamp=pieces.lamp=group(pot,0,.0135);
    shell(lamp,glass,[[0,.0006],[.026,.0006],[.0315,.0025],[.0342,.008],[.0338,.0165],[.0290,.0245],[.0190,.0298],[.0132,.0322],[.0132,.0358],
      [.0114,.0358],[.0114,.033],[.0180,.0284],[.0272,.0233],[.0318,.0162],[.0322,.0085],[.0298,.004],[.0250,.0026],[0,.0026]]);
    ring(lamp,rim,.0312,.0013,.0030);
    cyl(lamp,copper,.0146,.0070,.0372);ring(lamp,copper,.0146,.0008,.0341);ring(lamp,copper,.0140,.0008,.0407);
    cyl(lamp,brass,.0056,.0090,.0452);ring(lamp,brass,.0056,.0006,.0497);
    cyl(lamp,paper,.0041,.0044,.0515,0,0,.0037);cyl(lamp,black,.0037,.0010,.0540,0,0,.0030);
    pipe(lamp,paper,.0021,[[0,.0400,0],[.001,.0262,0],[.008,.0125,.004],[.0205,.0048,.009]]);
    pieces.heat=group(lamp,0,.0545);pieces.heat.visible=false;
    pieces.fuel=group(lamp,0,.0027);
    const globe=Array.from({length:31},(_,i)=>[.074*Math.sin(i*.094),.104+.074*(1-Math.cos(i*.094))]);
    shell(pot,glass,[...globe,[.023,.257]]);
    tapered(upper,glass,.254,.163,.058);
    cyl(upper,rim,.009,.153,.186);cyl(upper,black,.024,.017,.255);
    pad(upper,.262,.052);
    for(let i=0;i<12;i++){   // a chain of upright links, each a quarter turn from the last
      const link=ring(upper,metal,.002,.00053,.248-i*.008);link.rotation.set(0,i%2?0:Math.PI/2,0);link.scale.y=2.2;
    }
    // The paddle rests flat against the side that is the lower one while the chamber lies down.
    pieces.spoon=spoon(upper,.0522,.265,wood);
    pieces.spoon.position.z=0;pieces.spoon.rotation.y=Math.PI/2;
    floor=.106;h=.106;r=.072;
    pieces.profile=y=>Math.sqrt(Math.max(.00003,.0715**2-(y-.072)**2));top=.253;basketY=.267;basketTop=.414;basketR=.052;
    pieces.second=group(upper,0,.266);pieces.secondRadius=.055;pieces.secondHeight=.123;
    // The upper chamber lies on its side in front of the stand, paddle inside.
    rest.upper=[-.27,.0605,.19,0,0,-Math.PI/2];
    body('pot','Siphon','glass',.76);body('lamp','Alcohol lamp','glass',.14);body('upper','Siphon upper chamber','glass',.22);
    body('spoon','Bamboo paddle','wood',.012);
  }else if(id==='kyoto'){
    for(const y of [.011,.199,.399]) {
      cyl(pot,wood,.107,.014,y);ring(pot,brass,.102,.002,y+.007);
    }
    for(let i=0;i<3;i++){
      const a=i*2.094;
      cyl(pot,wood,.007,.567,.285,.096*Math.sin(a),-.096*Math.cos(a));
    }
    pieces.collector=group(pot);
    shell(pieces.collector,glass,[[0,.02],[.061,.02],[.064,.037],[.05,.087],[.023,.121],[.023,.15]]);
    ring(pieces.collector,rim,.024,.002,.151);
    pieces.lip=group(pieces.collector,.023,.15);
    pieces.output=group(pieces.collector,0,.024);pieces.outHeight=.077;pieces.outRadius=.059;
    // Follows the shoulder of the flask up into its neck: a player can fill it to the brim.
    pieces.outProfile=y=>Math.min(.059-Math.max(0,y-.013)*.27,.0478-(y-.063)*.8);
    tapered(upper,glass,.207,.108,.042,.046);pieces.paper=pad(upper,.216,.039);
    basketY=.218;basketR=.038;basketTop=.313;
    tapered(pot,glass,.406,.177,.064,.064);ring(pot,wood,.064,.006,.58);ring(pot,brass,.097,.004,.566);
    cyl(pot,brass,.007,.044,.379);
    pieces.lever=group(pot,0,.374);
    box(pieces.lever,brass,.062,.005,.008,0,0,0,.002);
    floor=.412;top=.583;r=.061;h=.146;
    pieces.valve=group(pot,0,.354);
    pieces.outlet=group(pot,0,.19);
    rest.paper=[.1,.001,.17];
    body('pot','Kyoto tower','glass',2.4);body('collector','Kyoto flask','glass',.28,true);
    body('paper','Filter pad','paper',.002);
  }else{
    const electric=id==='electric',phin=id==='phin',nel=id==='nel';
    if(electric){
      box(pot,black,.262,.024,.183,-.044,.015,0,.011);
      cyl(pot,metal,.073,.008,.029);
      cyl(pot,brass,.045,.262,.154,-.124,-.03);
      tapered(group(pot,-.124,0,0),glass,.274,.117,.05,.05);
      // The riser climbs from the heater column through the tank.
      pipe(pot,metal,.006,[[-.124,.282,-.035],[-.123,.389,-.035],[-.122,.416,-.027],[0,.409,0],[0,.307,0]]);
      cyl(pot,metal,.042,.01,.305);
      box(pot,black,.139,.008,.018,-.06,.291,-.037,.003);
      cyl(pot,copper,.008,.012,.06,-.124,.014).rotation.x=Math.PI/2;
      // The carafe lifts out of the warming plate: its own piece.
      const carafe=pieces.carafe=group(pot);
      pieces.output=vessel(carafe,.034,.062,.12);
      pieces.outHeight=.093;pieces.outRadius=.053;
      floor=.28;top=.39;r=.045;h=.097;pieces.resX=-.124;
      body('pot','Filter machine','plastic',1.9,true);body('carafe','Glass carafe','glass',.36,true);
    }else if(phin){
      tapered(pot,glass,0,.111,.037,.043);
      pieces.output=group(pot,0,.008);pieces.outHeight=.073;pieces.outRadius=.034;
      pieces.outProfile=y=>.034+y*.064;
      body('pot','Glass','glass',.2,true);
    }else{
      pieces.output=vessel(pot,0,.061,.119);
      pieces.outRadius=.052;pieces.outHeight=nel?.049:.09;
      body('pot','Glass server','glass',.3,true);
    }
    if(!phin)pieces.outProfile=electric?y=>.0592-y*.0166:y=>.058-y*.02;
    // The Nel ring rests on the server's rim, so its sock hangs inside, above the coffee.
    const y=phin?.113:electric?.184:nel?.062:.126;
    pieces.outlet=group(upper,0,y-.005);
    if(phin){
      cyl(upper,metal,.059,.003,y);basket(upper,y+.002,.041,.073);
      pieces.press=group(upper,0,y+.026);
      cyl(pieces.press,metal,.037,.003,0);cyl(pieces.press,metal,.004,.024,.013);
      pieces.cap=group(upper,0,y+.079);
      cyl(pieces.cap,metal,.046,.005,0);cyl(pieces.cap,wood,.009,.01,.007);
      floor=y+.026;top=y+.075;r=.037;h=.043;basketY=y+.009;basketTop=top;basketR=.037;
      rest.upper=[.14,-y+.0015,0];rest.cap=[-.12,.0025,0];rest.press=[-.24,.0015,0];
      body('upper','Phin filter','metal',.12);body('press','Phin press','metal',.02);
      body('cap','Phin lid','metal',.03);
    }else{
      const size=nel?.062:.106,base=.012;
      const outer=electric?black:nel?paper:glass;
      if(!nel)tapered(upper,outer,y,size,base,.066);
      const liner=pieces.paper=group(upper,0,y+.005);
      if(nel){
        const cloth=paper.clone();cloth.color.set(0xd0b18c);cloth.name='Kit cloth';
        shell(liner,cloth,[[0,-.004],[.022,.006],[.0555,.057]]);
        box(upper,wood,.132,.013,.019,.1265,y+size,0,.006);
        ring(upper,metal,.0595,.0033,y+size);
        // The sock lies upside down on its rim; the ring and handle lie flat beside it.
        rest.paper=[-.13,.0575,0,Math.PI,0,0];rest.upper=[-.267,.0067-y-size,-.01,0,Math.PI/2,0];
        body('upper','Nel handle','wood',.07);body('paper','Flannel filter','cloth',.012);
      }else{
        shell(liner,paper,[[.007,0],[.061,.106]]);
        if(!electric){
          cyl(upper,rubber,.045,.024,y+.009);
          pieces.lever=group(upper,.038,y+.017,.006);
          box(pieces.lever,black,.057,.009,.015,.024,0,0,.004);
          cyl(pieces.lever,brass,.005,.016,0);
          body('upper','Hario Switch','glass',.32);
        }
        rest.paper=electric?[.21,.107,0,Math.PI,0,0]:[-.17,.107,0,Math.PI,0,0];   // upside down, on the rim
        body('paper','Paper filter','paper',.003);
      }
      if(!electric){
        floor=y+(nel?.014:.036);r=.034;h=nel?.042:.056;top=y+size;
        // Water in a cone: as wide as the paper or the sock at each height.
        pieces.profile=nel?t=>.0234+t*.657:t=>.0222+t*.509;
      }
      basketY=y+(nel?.015:.037);basketR=.022;basketTop=y+size;
    }
  }
  pieces.bed=group(upper,0,basketY);
  pieces.bedRadius=basketR;pieces.depth=basketTop-basketY;
  pieces.inlet=group(pot,pieces.resX||0,top);
  pieces.tank=group(body0,pieces.resX||0,floor);
  pieces.radius=wet||r;pieces.height=h;
  return pieces;
}
