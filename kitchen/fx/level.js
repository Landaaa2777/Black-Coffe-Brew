// How much liquid a round vessel holds, how high it stands, and how far the vessel can be
// tipped before the liquid reaches its lip. Everything in metres, m³ and radians.
// `radius(y)` is the inner radius `y` above the floor; `top` is the height of the rim.
// The volume comes from horizontal slices. Under a tilted plane, the part of a slice that is
// wet is a circular segment.
export function column(radius,top,slices=30){
  const dy=top/slices,rows=[];
  let total=0;
  for(let i=0;i<slices;i++){
    const y=(i+.5)*dy,r=Math.max(1e-5,radius(y)),v=Math.PI*r*r*dy;
    rows.push({y,r,v,under:total});total+=v;
  }
  function volume(h){
    const i=Math.min(slices-1,Math.max(0,Math.floor(h/dy))),row=rows[i];
    return row.under+row.v*Math.min(1,Math.max(0,h/dy-i));
  }
  function height(v){
    let i=0;while(i<slices-1&&rows[i+1].under<v)i++;
    return dy*(i+Math.min(1,Math.max(0,(v-rows[i].under)/rows[i].v)));
  }
  // Volume under the plane y·cos - x·sin = s, with x towards the side it is tipped to: `s` is
  // the height of the surface over the middle of the floor. (A slice is round, so the sum is
  // the same on either side of the axis.)
  function below(sin,cos,s){
    if(sin<1e-4)sin=1e-4;
    let sum=0;
    for(const {y,r,v} of rows){
      const t=(s-y*cos)/(r*sin);
      if(t>=1)sum+=v;
      else if(t>-1)sum+=v*(Math.acos(-t)+t*Math.sqrt(1-t*t))/Math.PI;
    }
    return sum;
  }
  // The surface a volume settles at when the vessel is tipped: s, along the vertical, from the
  // middle of its floor.
  function surface(v,sin,cos){
    const wide=Math.max(...rows.map(p=>p.r))*sin+1e-4;
    let lo=Math.min(0,top*cos)-wide,hi=Math.max(0,top*cos)+wide;
    if(v>=total)return hi;
    for(let i=0;i<18;i++){const s=(lo+hi)/2;if(below(sin,cos,s)<v)lo=s;else hi=s;}
    return (lo+hi)/2;
  }
  // The angle at which a volume reaches a lip `x` out from the axis and `y` above the floor.
  function angle(v,x,y){
    let lo=0,hi=2.1;
    for(let i=0;i<14;i++){
      const a=(lo+hi)/2,sin=Math.sin(a),cos=Math.cos(a);
      if(below(sin,cos,y*cos-x*sin)>v)lo=a;else hi=a;
    }
    return (lo+hi)/2;
  }
  return {top,total,volume,height,below,surface,angle};
}
