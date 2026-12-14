// Only mount the selected method on the island. Common materials are reused.
import * as T from 'three';
import {V,group,box,cyl,ring,pipe,shell,shade,finish,label,mesh} from './wares.js';

export function buildKit(root,id,M){
  const {metal,brass,wood,copper,black,enamel,paper,glass,rim,rubber}=M;
  const main=group(root),pot=group(main),upper=group(pot);
  const pieces={main,pot,upper};
  const tapered=(p,m,y,h,r1,r2=r1)=>{
    shell(p,m,[[0,0],[r1-.003,0],[r1,.004],[r2,h],[r2-.002,h],[r1-.002,.005],[0,.005]],0,y);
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
    const s=group(p,x,y,.006);
    box(s,mat,.009,.177,.005,0,.108,0,.002);
    const bowl=cyl(s,mat,.013,.004,0);bowl.scale.z=1.65;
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
  const isCold=id==='cold'||id==='kyoto';
  const stove=['cowboy','turkish','percolator','napoletana'].includes(id);
  if(stove)burner();
  if(stove||isCold){
    main.position.x=-.059;
    if(!isCold){
      const cup=pieces.cup=group(root,.154,0,.058),r=id==='turkish'?.031:.046,h=id==='turkish'?.056:.093;
      cyl(cup,enamel,r*1.66,.006,.003);ring(cup,brass,r*1.55,.0006,.006);
      pieces.output=vessel(cup,.007,r,h,enamel);
      pieces.outRadius=r*.85;pieces.outHeight=h*.77;
    }
  }
  shade(root,.43,.262,main.position.x);
  let floor=.006,r=.049,h=.09,top=.117,basketY=.009,basketR=.04,basketTop=.112,body=pot;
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
    }else tapered(pot,m,0,top,r);
    const stem=group(pot,r,.058,0);stem.rotation.z=.38;stem.rotation.y=.51;
    box(stem,m,.06,.009,.016,.026,0,0,.004);
    box(stem,wood,.127,.018,.023,.111,0,0,.008);
    pieces.lip=group(pot,r,top);
    pieces.spoon=spoon(pot,0,.025,metal);
  }else if(id==='cold'){
    r=.046;h=.155;top=.199;pieces.profile=y=>.049-y*.021;basketR=.043;basketTop=top;
    tapered(pot,glass,0,top,.052,.048);
    for(let i=0;i<3;i++)ring(pot,rim,.048,.0016,.185+.005*i);
    pieces.cap=group(pot,0,.203);
    cyl(pieces.cap,wood,.051,.017,0);ring(pieces.cap,metal,.05,.002,-.006);
    pieces.spoon=spoon(pot,0,.041,metal);
    pieces.strainer=group(root,.148,.169,0);
    ring(pieces.strainer,metal,.053,.002,0);
    const sieve=finish(0xb3a18d,.5,.5,{wireframe:true});
    mesh(pieces.strainer,new T.SphereGeometry(.052,36,18,0,Math.PI*2,Math.PI/2,Math.PI/2),sieve).scale.y=.63;
    box(pieces.strainer,wood,.111,.009,.014,.103,0,0,.004);
    pieces.lip=group(pot,r,top);
  }else if(id==='percolator'){
    r=.064;h=.101;top=.162;
    tapered(pot,metal,0,top,.072,.064);
    handle(pot,black,.069,.043,.092);spout(pot,metal,.068,.073,.081);
    cyl(pot,metal,.006,.16,.084);ring(pot,metal,.035,.003,.008);
    basket(upper,.113,.058,.046);basketY=.12;basketR=.054;basketTop=.16;
    const cap=pieces.cap=group(pot,0,.163);
    cyl(cap,metal,.068,.013,0,0,0,.054);
    tapered(cap,glass,.006,.035,.023,.02);
    pieces.perk=cyl(pot,M.coffee,.005,.03,.174);pieces.perk.visible=false;
  }else if(id==='napoletana'){
    r=.052;h=.093;top=.107;
    tapered(pot,metal,0,.11,.056);basket(upper,.11,.055,.038);
    basketY=.116;basketTop=.149;basketR=.05;
    const cap=pieces.cap=group(pot,0,.269);cap.rotation.z=Math.PI;
    tapered(cap,metal,0,.12,.058,.055);
    spout(cap,metal,.055,.044,.07);
    for(const y of [.065,.201])box(pot,wood,.115,.014,.023,.112,y,0,.006);
    for(const y of [.015,.103,.16,.257])ring(pot,metal,.056,.002,y);
    pieces.second=group(cap,0,.006);pieces.secondHeight=.098;pieces.secondRadius=.051;
  }else if(id==='siphon'){
    cyl(pot,black,.099,.013,.007);
    cyl(pot,metal,.007,.32,.163,.09);ring(pot,metal,.046,.005,.249);
    box(pot,metal,.05,.009,.016,.068,.249,0,.004);
    cyl(pot,copper,.036,.041,.035);cyl(pot,metal,.014,.016,.061);
    pieces.heat=cyl(pot,new T.MeshBasicMaterial({color:0xffc264}),.008,.036,.084,0,0,.001);
    pieces.heat.visible=false;
    const globe=Array.from({length:31},(_,i)=>[.074*Math.sin(i*.094),.104+.074*(1-Math.cos(i*.094))]);
    shell(pot,glass,[...globe,[.023,.257]]);
    tapered(upper,glass,.254,.163,.058);
    cyl(upper,rim,.009,.153,.186);cyl(upper,black,.024,.017,.255);
    pad(upper,.262,.052);
    for(let i=0;i<12;i++)ring(upper,metal,.002,.00053,.248-i*.008).rotation.x=i%2?0:1.57;
    pieces.spoon=spoon(upper,0,.276,wood);
    floor=.106;h=.106;r=.072;
    pieces.profile=y=>Math.sqrt(Math.max(.00003,.0715**2-(y-.072)**2));top=.253;basketY=.267;basketTop=.414;basketR=.052;
    pieces.second=group(upper,0,.266);pieces.secondRadius=.055;pieces.secondHeight=.123;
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
    pieces.outProfile=y=>.059-Math.max(0,y-.013)*.27-Math.max(0,y-.065)*.36;
    tapered(pot,glass,.207,.108,.042,.046);pieces.paper=pad(pot,.216,.039);
    basketY=.218;basketR=.038;basketTop=.313;
    tapered(pot,glass,.406,.177,.064,.064);ring(pot,wood,.064,.006,.58);ring(pot,brass,.097,.004,.566);
    cyl(pot,brass,.007,.044,.379);
    pieces.lever=group(pot,0,.374);
    box(pieces.lever,brass,.062,.005,.008,0,0,0,.002);
    floor=.412;top=.583;r=.061;h=.146;
    pieces.valve=group(pot,0,.354);
    pieces.outlet=group(pot,0,.19);
  }else{
    const electric=id==='electric',phin=id==='phin',nel=id==='nel';
    if(electric){
      box(pot,black,.262,.024,.183,-.044,.015,0,.011);
      cyl(pot,metal,.073,.008,.029);
      cyl(pot,brass,.045,.262,.154,-.124,-.03);
      tapered(group(pot,-.124,0,0),glass,.274,.117,.05,.05);
      pipe(pot,metal,.006,[[-.123,.389,-.035],[-.122,.416,-.027],[0,.409,0],[0,.307,0]]);
      cyl(pot,metal,.042,.01,.305);
      box(pot,black,.139,.008,.018,-.06,.291,-.037,.003);
      cyl(pot,copper,.008,.012,.06,-.124,.014).rotation.x=Math.PI/2;
      pieces.output=vessel(pot,.034,.062,.12);
      pieces.outHeight=.093;pieces.outRadius=.053;
      floor=.28;top=.39;r=.045;h=.097;pieces.resX=-.124;
    }else if(phin){
      tapered(pot,glass,0,.111,.037,.043);
      pieces.output=group(pot,0,.008);pieces.outHeight=.073;pieces.outRadius=.034;
      pieces.outProfile=y=>.034+y*.064;
    }else{
      pieces.output=vessel(pot,0,.061,.119);
      pieces.outRadius=.052;pieces.outHeight=.09;
    }
    if(!electric&&!phin)pieces.outProfile=y=>.058-y*.02;
    const y=phin?.113:electric?.184:.126;
    pieces.outlet=group(upper,0,y-.005);
    if(phin){
      cyl(upper,metal,.059,.003,y);basket(upper,y+.002,.041,.073);
      pieces.press=group(upper,0,y+.026);
      cyl(pieces.press,metal,.037,.003,0);cyl(pieces.press,metal,.004,.024,.013);
      pieces.cap=group(upper,0,y+.079);
      cyl(pieces.cap,metal,.046,.005,0);cyl(pieces.cap,wood,.009,.01,.007);
      floor=y+.026;top=y+.075;r=.037;h=.043;basketY=y+.009;basketTop=top;basketR=.037;
    }else{
      const size=nel?.095:.106,base=nel?.022:.012;
      const outer=electric?black:nel?paper:glass;
      if(!nel)tapered(upper,outer,y,size,base,.066);
      const liner=pieces.paper=group(upper,0,y+.005);
      if(nel){
        const cloth=paper.clone();cloth.color.set(0xd0b18c);
        shell(liner,cloth,[[0,-.005],[.027,.011],[.056,.09]]);
        box(upper,wood,.132,.013,.019,.127,y+size,0,.006);
        ring(upper,metal,.065,.0035,y+size);
      }else{
        shell(liner,paper,[[.007,0],[.061,.106]]);
        if(!electric){
          cyl(upper,rubber,.045,.024,y+.009);
          pieces.lever=group(upper,.038,y+.017,.006);
          box(pieces.lever,black,.057,.009,.015,.024,0,0,.004);
          cyl(pieces.lever,brass,.005,.016,0);
        }
      }
      if(!electric){floor=y+.036;r=.034;h=.056;top=y+size;}
      basketY=y+.037;basketR=.022;basketTop=y+size;
    }
  }
  if(pieces.spoon)pieces.spoon.visible=false;
  if(pieces.cap)pieces.cap.visible=false;
  if(pieces.strainer)pieces.strainer.visible=false;
  if(pieces.press)pieces.press.visible=false;
  if(pieces.paper)pieces.paper.visible=false;
  if(['phin','percolator','siphon','napoletana'].includes(id))upper.visible=false;
  pieces.bed=group(upper,0,basketY);
  pieces.bedRadius=basketR;pieces.depth=basketTop-basketY;
  pieces.inlet=group(pot,pieces.resX||0,top);
  pieces.tank=group(body,pieces.resX||0,floor);
  pieces.radius=r;pieces.height=h;
  return pieces;
}
