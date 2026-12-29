import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original painted panel, looking out towards the Pacific. All the drawing
// coordinates below are in the 1536 x 1152 surface, from the top left.
const W = 1536, H = 1152, TAU = 2 * Math.PI;
const ink = '#212137', milk = '#fff1ce', gold = '#ffbd26', red = '#ec3943';

function mural() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.lineJoin = c.lineCap = 'round';
  let seed = 71;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const choose = list => list[Math.floor(rand() * list.length)];
  function fade(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function paint(p, fill, outline, w) {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (outline) { c.lineWidth = w; c.strokeStyle = outline; c.stroke(p); }
  }
  function path(d, fill, outline = ink, w = 5) {
    paint(new Path2D(d), fill, outline, w);
  }
  const line = (d, color = ink, w = 4) => path(d, null, color, w);
  function dot(x, y, a, b, fill, outline, w = 4, angle = 0) {
    const p = new Path2D();
    p.ellipse(x, y, a, b, angle, 0, TAU);
    paint(p, fill, outline, w);
  }
  function rect(x, y, w, h, fill, outline, lw = 4) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    if (outline) { c.strokeStyle = outline; c.lineWidth = lw; c.strokeRect(x, y, w, h); }
  }
  function motif(x, y, s, draw, angle = 0, flip = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(flip * s, s);
    draw();
    c.restore();
  }
  function rays(count, r, R, fill, edge, w) {
    const p = new Path2D();
    for (let i = 0; i < 2 * count; i++) {
      const a = Math.PI * i / count, l = i % 2 ? r : R;
      p.lineTo(l * Math.sin(a), -l * Math.cos(a));
    }
    p.closePath();
    paint(p, fill, edge, w);
  }
  function cloud() {
    path('M-125 6 Q-108 -20 -81 -12 C-79 -42 -52 -49 -32 -37 C-14 -86 51 -79 54 -39 Q91 -46 96 -9 Q120 -12 132 8 C90 18 64 10 44 19 Q18 28 -16 20 Q-68 29 -125 6Z', '#acdcec', '#225a92', 3);
    path('M-112 2 Q-94 -13 -70 -6 Q-70 -38 -27 -30 C-17 -64 32 -72 48 -29 Q85 -38 89 -5 L113 6 Q19 -3 -3 11Z', milk, null);
    line('M-26 -30 C-2 -32 -8 -4 -20 -15 M50 -30 Q28 -19 49 -10', '#69b7dc', 3);
  }
  function smile() {
    for (const side of [-1, 1]) {
      dot(17 * side, 0, 5, 9, ink);
      dot(17 * side + 1, -3, 1.8, 2.6, milk);
      dot(28 * side, 10, 7, 4, '#e38662');
    }
    line('M-13 12 Q0 28 14 11');
  }
  function cup() {
    line('M56 -19 C122 -46 102 39 45 25', ink, 22);
    line('M56 -19 C122 -46 102 39 45 25', milk, 12);
    dot(0, 42, 78, 14, '#72bab8', ink);
    dot(0, 40, 67, 8, milk);
    path('M-66 -28 Q-57 51 0 43 Q58 48 66 -28Z', '#8ed4c8');
    path('M-56 -20 Q-36 54 30 26 Q49 11 55 -25Z', milk, null);
    dot(0, -28, 66, 16, milk, ink);
    dot(0, -25, 55, 10, '#623227');
    line('M-38 -24 Q27 -38 39 -22 Q-13 -17 -10 -25', '#e7aa59', 3);
    smile();
    for (const i of [-18, 13]) motif(i, -41, 1, () => {
      line('M0 0 C20 -19 -23 -26 1 -47', '#adebdf', 6);
    });
  }
  function heart() {
    path('M0 -15 C-40 -65 -85 -13 0 42 C85 -13 40 -65 0 -15Z', red);
    line('M-31 -12 Q-28 -26 -15 -19', '#ffbda0', 5);
  }
  rect(0, 0, W, H, fade(0, 510, '#192c64', '#004dad', '#009ae2', '#6ce4e4'));
  for (let i = 0; i < 130; i++) {
    const x = rand() * W, y = 410 * rand();
    motif(x, y, .3 + rand(), () => rays(4, 2, 8, '#fff7c4'));
  }
  for (const [x,y,s] of [[55,319,.84],[242,258,.44],[730,387,.62],[963,337,.55],[1431,263,1.1],[1517,338,.64]]) {
    motif(x,y,s,cloud);
  }
  motif(146,147,1, () => {
    rays(12, 60, 104, '#f89922', ink, 4);
    rays(12, 53, 90, '#ffdf40');
    dot(0,0,62,62,gold,ink);
    dot(0,-4,54,52,'#ffe44a','#c56d2d',3);
    motif(0, -2, 1.35, smile);
    line('M-35 -24 Q-24 -36 -12 -26 M13 -26 Q25 -37 35 -24');
  });
  motif(324,179,1.03,cup,-.13);
  motif(534,164,.89,cup,.13,-1);
  motif(432,80,.7,heart);
  motif(1364,90,.62,heart,.3);
  for (const [x,y,r] of [[56,53,21],[241,63,16],[440,213,20],[614,67,19],[640,324,25],[916,183,23],[1120,65,19],[1245,262,20],[1482,154,24]]) {
    motif(x,y,r,() => rays(5,.48,1,gold,ink,.11),.18);
  }
  // A winged heart filled with coffee, framed by the two halves of a bean.
  motif(773,197,1.15, () => {
    for (const side of [-1,1]) motif(0,0,1,() => {
      path('M53 0 Q90 -22 140 -18 Q121 5 100 3 L121 6 Q111 20 85 20 L96 26 Q88 37 51 33Z',milk);
      line('M76 -2 L110 -10 M70 9 L93 7 M65 19 L78 20','#51819b',3);
    },0,side);
    path('M-25 -47 C-53 -90 3 -75 -6 -124 Q32 -91 18 -72 L44 -89 Q46 -54 25 -44Z',gold);
    path('M-10 -40 Q-28 -61 6 -83 Q3 -59 23 -54 L9 -40Z',red,null);
    motif(0, 3, 1.85, heart);
    dot(0,0,30,44,'#663026',gold,6,.51);
    line('M19 -35 C-25 -22 26 8 -21 34',milk,5);
  });
  // Flying moka pot and a paraglider over the Costa Verde.
  motif(1012,110,.94,() => {
    line('M36 -30 H68 L57 18',ink,14);
    path('M-44 -32 L-77 -51 L-42 7 L-28 28 L-44 76 H43 L25 24 L43 -31 L0 -57Z', '#c0ded9');
    path('M-14 -32 L-9 25 L-18 72 H16 L9 25 L13 -32Z',milk,null);
    line('M-44 -32 H44 M-31 23 H30 M-34 30 H33 M0 -58 V-63');
    dot(0,-65,10,7,ink);
    motif(0,-4,.66,smile);
  },.16);
  motif(1115,306,1,() => {
    line('M-130 14 L-26 73 L-49 -18 M125 12 L23 74 L51 -22','#fff8d1',3);
    path('M-132 16 C-127 -133 118 -139 132 16 Q-5 -64 -132 16Z',red);
    path('M-47 -81 Q0 -95 46 -82 L52 -14 Q0 -32 -53 -14Z', milk, ink, 3);
    for (const x of [-99,-74,74,99]) line(`M${x} -5 l${-.12*x} -49`,'#ff8955',3);
    dot(0,-54,15,16,gold,ink,3);
    line('M-12 92 L-18 117 L-36 117 M13 91 L18 114 L48 121',ink,10);
    path('M-12 60 L-35 41 L-44 51 L-18 83 L-19 101 H20 L16 82 L43 54 L36 44 L10 60Z', gold);
    dot(0,38,22,25,'#eba377',ink);
    motif(0,38,.46,smile);
    path('M-24 36 C-27 -7 31 3 25 32Z',red);
  },.11);
  for (const [x,y,s] of [[1250,114,.9],[1315,162,.59],[1424,121,.66],[239,318,.52],[304,288,.41]]) {
    motif(x,y,s,() => path('M-68 -22 Q-17 -24 0 -2 Q24 -26 65 -17 Q26 -9 0 20 Q-30 -11 -68 -22Z',milk,ink,3),-.23);
  }
  // Distant headland, then bands of curling foam and broken reflections.
  path('M-10 368 L63 362 L155 428 H1169 L1265 379 L1360 387 L1492 305 L1550 311 V530 H-10Z','#4373a1','#284570');
  path('M-10 414 Q98 401 198 446 L1320 441 L1494 362 L1543 373 V523 H-10Z','#295780',null);
  rect(0,448,W,430,fade(448,320,'#0779c7','#103ba4','#16266a'));
  line('M0 449 Q675 443 1536 450','#b8fafa',6);
  for (let j=0; j<8; j++) {
    for (let i=-1; i<9; i++) {
      const x=i*202 + (j%2)*103, y=486+j*43 + 10*Math.cos(i*3+j);
      motif(x,y,1, () => {
        path('M-22 12 C49 10 65 -56 143 -26 Q111 -30 114 -13 C121 11 179 15 198 14 Q72 54 -22 12Z',choose(['#1045ad','#0e66d1','#1236a0']),null);
        line('M-15 12 C46 10 59 -52 143 -26 Q112 -29 114 -15 C116 12 176 7 214 15','#49d5f0',6);
        line('M42 -5 Q95 -43 141 -25 Q97 -29 121 -7',milk,4);
        for (let k=0;k<5;k++) dot(119+rand()*39,-10-rand()*30,rand()*3+1,2,milk);
      });
    }
  }
  for (let i=0;i<280;i++) dot(rand()*W,456+rand()*296,4+rand()*21,1+rand()*2,'#cafefe86',null,1,-.18);

  motif(460,446,1,() => {
    line('M-182 25 L-108 -136 L-37 -171 L58 -137 L176 3 M-108 -136 L-30 3 L58 -137',ink,3);
    for (const [x,y,s] of [[-110,-131,.84],[-34,-169,1],[54,-137,.88]]) {
      motif(x,y,s,() => {
        line('M0 -12 V177','#412531',7);
        for (let k=0;k<3;k++) motif(0,6+k*49,1,() => {
          path('M-25 0 L38 4 Q16 21 30 44 L-39 38 Q-47 14 -25 0Z', milk,ink,3);
          path('M-32 5 L22 40 L-34 35Z','#89c5df',null);
          line('M-39 0 L44 4',ink,4);
        });
      });
    }
    path('M-35 -184 Q-84 -207 -151 -173 L-137 -133 Q-78 -167 -35 -145Z',red);
    path('M-116 -184 L-108 -148 L-70 -155 L-74 -191Z',milk,null);
    path('M60 -135 L169 -11 L84 -22Z',milk);
    path('M-183 17 L-120 -108 L-135 4Z',milk);
    path('M-200 10 Q-38 23 188 -8 L139 52 Q-4 77 -149 64Z','#70413b');
    line('M-186 23 Q-46 37 173 6',gold,8);
    for (let i=-148;i<151;i+=32) dot(i,48-.068*i-.00047*i*i,7,7,ink,milk,3);
    line('M-193 63 Q-153 46 -103 68 T-4 65 T106 57 T192 45','#b2f6ef',7);
  },-.04);
  function flamingo() {
    line('M-11 11 V91 H-27 M16 8 L-18 45 L22 75','#ff855c',7);
    path('M-80 -32 Q-46 -55 21 -19 C64 -8 8 -91 54 -108 C78 -121 99 -94 83 -77 Q72 -68 60 -77 C46 -59 92 -14 51 11 C12 35 -34 19 -45 -10Z','#ff9dad');
    path('M-51 -22 Q-6 -43 23 0 Q-11 17 -51 -22Z','#f45776','#bc3053',3);
    dot(72,-94,5,5,ink);
    path('M86 -99 Q116 -95 102 -69 L80 -80Z',milk,ink,4);
    line('M104 -80 L102 -69 L95 -73',ink,6);
    line('M-22 -19 L-3 -7 M-7 -19 L7 -9','#fdc9c2',4);
  }
  motif(162,485,1.06,flamingo);
  motif(1300,475,.96,flamingo,.04,-1);
  motif(868,512,1,() => {
    for (const d of [-1,1]) motif(0,0,1,() => {
      line('M61 -8 L99 -26 L110 -54',ink,15);
      line('M61 -8 L99 -26 L110 -54','#fa7434',8);
      path('M107 -38 Q77 -50 92 -87 L107 -65 L124 -98 Q145 -46 107 -38Z',red);
      for(let i=0;i<3;i++) line(`M44 ${i*13} l${52-i*9} 3 l19 20`,'#ff8745',6);
    },0,d);
    dot(0,4,72,45,red,ink,5);
    dot(0,-2,59,32,'#ff843a');
    for (const x of [-23,23]) {
      dot(x,-36,17,18,milk,ink);
      dot(x+3,-34,8,10,ink);
    }
    line('M-24 3 Q0 37 24 3',ink,6);
  },-.13);

  // The road winds between the cliff and the towers on the right.
  path('M0 554 Q218 617 343 720 Q746 736 943 682 Q1220 615 1550 432 V1160 H0Z','#ad7958');
  for (let i=0;i<120;i++) {
    const x=675+rand()*880, y=716-.00034*(x-680)**2+rand()*48;
    motif(x,y,.55+rand(),()=>path('M-22 3 L3 -9 L19 2 L-7 157Z',choose(['#684449','#504144','#805546','#92644b']),ink,2));
  }
  line('M643 716 Q1029 715 1548 457','#e7c396',12);
  line('M657 745 Q1040 743 1548 481','#e7a65e',7);
  path('M530 1160 C685 919 1137 912 1231 579 L1539 459 C1488 816 1021 999 988 1160Z','#373b48','#f3b66e',12);
  c.setLineDash([31,26]);
  line('M756 1160 C922 947 1272 829 1370 519',milk,6);
  c.setLineDash([]);
  function bus() {
    rect(-81,-33,162,54,'#ffd05a',ink,5);
    rect(-81,-33,162,33,milk);
    for(let i=0;i<6;i++) rect(-75+i*26,-27,20,19,'#37576b');
    rect(-81,7,162,7,red);
    for(const x of [-52,52]) dot(x,22,14,14,ink,milk,3);
  }
  motif(969,914,1.12,bus,-.57);
  motif(1156,735,.58,bus,-.76);
  motif(874,1060,.83,bus,-.76,-1);

  function tower(x,y,w,rows,wall,skew) {
    motif(x,y,1,() => {
      c.transform(1,skew,0,1,0,0);
      const dy=w*.54;
      path(`M0 0 L${-w*.31} 20 V830 H0Z`,'#383644');
      rect(0,0,w,rows*dy+20,wall,ink,6);
      for (let j=0;j<rows;j++) {
        const top=12+j*dy;
        rect(4,top,w-8,dy*.71,'#f4e7ce',ink,2);
        for(let a=0;a<3;a++) {
          const left=w*(a*.3+.08);
          rect(left,top+4,w*.23,dy*.54,choose(['#314452','#45616a','#283149','#eda446']));
          line(`M${left+3} ${top+dy*.43} l${w*.14} ${-dy*.25}`,'#b6c9c3',2);
        }
        rect(-w*.22,top+14,w*.1,dy*.43,'#819495');
      }
      rect(-3,-6,w+6,11,milk,ink,3);
    });
  }
  tower(1261,630,106,11,'#6496aa',-.27);
  tower(1384,543,122,10,'#817b6b',-.23);
  tower(1487,489,111,12,'#ba8466',-.13);
  tower(1141,828,139,6,'#71716e',-.37);
  tower(1314,766,148,6,'#487674',-.18);
  tower(-22,492,131,6,'#8c9690',.1);
  tower(113,587,100,8,'#c59065',.06);
  // Painted café, walk above it and the little figures in the railing.
  rect(-4,772,760,395,'#f4b453',ink,7);
  rect(145,853,396,298,'#712e28',ink,9);
  rect(163,875,360,277,'#213143',milk);
  rect(174,954,340,15,'#975649');
  for(let i=0;i<10;i++) {
    const x=180+i*33;
    rect(x,927,17,23,choose([milk,'#4aaa98',red,gold]));
    rect(x+4,918,9,10,milk);
  }
  rect(147,1001,391,159,'#874433',ink);
  for(let i=0;i<16;i++) rect(156+i*24,1020,16,135,i%2?'#a86240':'#bc7351',ink,2);
  rect(123,985,430,27,'#eec17d',ink);
  motif(292,966,.4,cup);
  motif(409,969,.35,cup,0,-1);
  for(const x of [12,573]) {
    rect(x,831,106,323,'#36b3b4',ink,7);
    for(let i=0;i<4;i++) rect(x+9+i*24,852,16,280,'#155278',milk,2);
  }
  for(let i=0;i<13;i++) {
    const x=53+55*i,y=670+rand()*22;
    motif(x,y,.84+rand()*.22,()=>{
      line('M-12 28 L-11 81 M10 28 L13 81',ink,11);
      path('M-18 8 L-23 56 H20 L16 8Z',choose([red,milk,gold,'#21c0a9','#6559ae']));
      dot(0,-7,20,24,ink);
      dot(0,-4,16,17,choose(['#b35e42','#f4bb7c','#d48c61']),ink,2);
      motif(0,-5,.36,smile);
      if (rand()>.5) dot(0,-20,28,6,milk,ink,3);
    });
  }
  for(let i=0;i<10;i++) {
    const x=i*76;
    line(`M${x} 771 v-66 l76 66 V705Z`,'#431e29',10);
  }
  rect(-5,696,774,15,'#a75c3e',ink);
  rect(-5,766,774,19,'#703130',ink);
  for(let j=0;j<11;j++) {
    const x=14+j*65, y=787+29*Math.sin(j*.31);
    path(`M${x} ${y} l29 38 l28 -38Z`,[red,milk,'#169398'][j%3],ink,3);
  }
  // Border of coffee leaves, berries and flowers.
  for(let i=0;i<130;i++) {
    const x=rand()*W, y=1168-158*Math.pow(Math.abs(x-768)/768,4)-rand()*34;
    motif(x,y,.53+rand()*.8,()=>{
      path('M0 0 Q-51 -42 0 -108 Q40 -61 0 0Z',choose(['#14624e','#15927c','#548342','#276455']));
      line('M0 -9 L-3 -85 M-1 -46 L11 -63 M-1 -59 L-12 -71','#b2c963',3);
      if(rand()<.27) {
        dot(0,-37,12,15,red,ink,3);
        dot(3,-45,4,3,milk);
        dot(17,-27,12,15,'#fc6936',ink,3);
      }
    },rand()*2.34-1.17);
  }
  // Dry brush streaks, pigment granulation and shade from the real eaves.
  for(let i=0;i<8000;i++) {
    const x=rand()*W,y=rand()*H;
    dot(x,y,2+rand()*31,.4+rand()*1.5,i%2?'#fffee612':'#1f0a230e',null,1,.23*Math.sin(x/66+y/87));
  }
  rect(0,0,W,H,fade(0,H,'#120e3470','#1919490f','#fff1cb05','#45142814','#0c081f57'));
  const pixels=c.getImageData(0,0,W,H), data=pixels.data;
  for(let i=0;i<data.length;i+=4) {
    const n=(rand()-.5)*23;
    data[i]+=n; data[i+1]+=n; data[i+2]+=n;
  }
  c.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

// The two existing frames beside the sofas were blank paper. Two small
// coastal prints share a single diffuse map. UV1 keeps their baked shadows.
// Use muted ink and the paper's own tint so the painted panel leads.
function finishPrints(scene) {
  const sheet=scene.getObjectByName('Cafe_CafePrint__LM_Salon');
  if (!sheet) return;
  const paper=document.createElement('canvas');
  paper.width=768; paper.height=400;
  const c=paper.getContext('2d');
  const ink='#404748', sea='#788d88', sun='#c58350', cream='#fff9e7';
  c.fillStyle=cream;
  c.fillRect(0,0,768,400);
  function draw(shape,color=ink,width=0) {
    const p=new Path2D(shape);
    if (width) { c.strokeStyle=color; c.lineWidth=width; c.stroke(p); }
    else { c.fillStyle=color; c.fill(p); }
  }
  function coast(x,w,vertical) {
    c.save();
    c.translate(x+28,28);
    const side=w-56, horizon=vertical ? 202 : 176;
    c.strokeStyle=ink; c.lineWidth=2;
    c.strokeRect(-5,-5,side+10,354);
    c.beginPath(); c.rect(0,0,side,344); c.clip();
    c.fillStyle=sun;
    c.beginPath(); c.arc(side*.72,horizon-50,vertical?45:59,0,TAU); c.fill();
    c.fillStyle=sea;
    c.fillRect(0,horizon,side,344-horizon);
    for(let i=0;i<37;i++) {
      const y=horizon+4+i*4.6;
      c.fillStyle=i%3===1 ? ink : cream;
      c.fillRect((83*i)%side,y,9+(17*i)%97,1+i*.033);
      c.fillRect(side*.72-((i*17)%21),y,12+(13*i)%37,1.75);
    }
    for(const [a,b] of [[16,60],[52,44],[86,76]]) draw('M'+a+' '+b+' q9 -2 15 6 q6 -9 16 -8',ink,2.5);
    if (vertical) {
      draw('M-20 156 L38 142 78 155 114 170 121 199 184 240 109 263 55 307 -20 328Z');
      draw('M31 154 L41 86 61 86 73 158Z',cream);
      draw('M34 137 L37 122 66 122 69 137Z M39 103 L41 92 62 92 64 103Z',sun);
      draw('M33 83 h35 v7 H33Z M38 70 h25 l-12 -10Z M41 70 h4 v15 h-4Z M57 70 h4 v15 h-4Z M49 147 h7 v11 h-7Z');
      draw('M-8 187 L68 181 102 222 M19 233 L73 213 133 242 M-3 275 L59 249',sea,3);
    } else {
      draw('M-8 146 L58 137 107 169 150 179 -8 185Z M416 131 L374 152 336 146 268 183 420 180Z');
      draw('M78 228 L261 228 240 251 126 251Z M178 74 h4 v155 h-4Z');
      draw('M173 83 L171 217 95 212 Q163 140 173 83 M187 114 L251 211 188 218Z',cream);
      draw('M45 259 Q166 266 274 255 M169 135 L164 208 131 207',ink,2);
    }
    c.restore();
  }
  coast(0,472,false);
  coast(472,296,true);
  const {position:p,uv}=sheet.geometry.attributes;
  for(let i=0;i<p.count;i++) {
    const z=p.getZ(i), wide=z>5.4;
    const u=wide ? (6.28-z)/.66*472 : 472+(5.18-z)/.41*296;
    const v=(p.getY(i)-(wide ? 1.42 : 1.52))/.56;
    uv.setXY(i,u/768,v);
  }
  uv.needsUpdate=true;
  const map=new T.CanvasTexture(paper);
  map.colorSpace=T.SRGBColorSpace;
  sheet.material.map=map;
}

// The optional lounge study hangs above the two couches. Shorten only
// that pendant's cord, keeping the ceiling cap, shade, socket and bulb
// together. At 2.63 m the shade clears the artwork from the main aisle.
function raiseLoungeLamp(scene) {
  for (const name of ['Cafe_Brass__LM_Salon','Cafe_EspressoDark__LM_Salon','Cafe_Pendant_8_bulb']) {
    const mesh=scene.getObjectByName(name);
    if (!mesh?.geometry) continue;
    const p=mesh.geometry.attributes.position;
    for (let i=0; i<p.count; i++) {
      const y=p.getY(i);
      if(y>2 && y<2.24 && Math.abs(p.getX(i)+2.9)<.14 && Math.abs(p.getZ(i)-8.39)<.14)
        p.setY(i,y+.58);
    }
    p.needsUpdate=true;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }
}

export function addMural(group, scene, lounge=false) {
  finishPrints(scene);
  // The exterior position is on solid wood, beyond the lateral shutters.
  // A read-only tour can instead display the same single panel indoors.
  const [x,y,z,scale]=lounge ? [-4.197,1.89,8.39,.90] : [5.394,1.46,8.66,1];
  const w=2.42*scale, h=1.83*scale, trim=.045*scale;
  if (lounge) raiseLoungeLamp(scene);
  const face=new T.Mesh(new T.PlaneGeometry(w-2*trim,h-2*trim),new T.MeshBasicMaterial({map:mural()}));
  face.rotation.y=Math.PI/2;
  face.position.set(x+.038,y,z);
  face.name='Buenavista_Pacifico';
  group.add(face);

  // Shallow picture frame, with an inset brass lip.
  const parts=[], tint=new T.Color();
  function wood(dx,dy,dz,width,height,depth,color) {
    const geo=new T.BoxGeometry(width,height,depth);
    const n=geo.attributes.normal, p=geo.attributes.position, rgb=[];
    tint.setHex(color);
    for(let i=0;i<n.count;i++) {
      const light=(.73+.25*n.getY(i)+.16*n.getZ(i)-.13*n.getX(i))*(1+.08*p.getY(i));
      rgb.push(tint.r*light,tint.g*light,tint.b*light);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    parts.push(geo.translate(dx,dy,dz).rotateY(Math.PI/2).translate(x,y,z));
  }
  for(const side of [-1,1]) {
    wood(side*(w-trim)/2,0,.029,trim,h,.06,0x743d29);
    wood(0,side*(h-trim)/2,.029,w-2*trim,trim,.06,0x955735);
    wood(side*(w/2-trim+.0055),0,.061,.011,h-2*trim,.006,0xe9a754);
    wood(0,side*(h/2-trim+.0055),.061,w-2*trim,.011,.006,0xe9a754);
  }
  const frame=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true}));
  frame.name='Buenavista_Marco';
  group.add(frame);
}
