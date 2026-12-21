import * as THREE from 'three';

// The optical path across a cylindrical jet is longest at its centre. Its
// narrowest section transmits the most of the warm light behind the coffee.
export function createCoffeeStreamMaterial() {
  const time = { value: 0 }, strength = { value: 1 };     // 1: filter coffee; less: diluted
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x96501e, roughness: .11, clearcoat: .6, clearcoatRoughness: .085,
    metalness: 0, ior: 1.34,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.jetTime = time; shader.uniforms.jetStrength = strength;
    shader.vertexShader = 'varying vec2 jetUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n jetUV=uv;');
    shader.fragmentShader = 'varying vec2 jetUV; uniform float jetTime, jetStrength;\n'+shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float twist = jetUV.x*6.283+jetUV.y*13.-jetTime*7.;
      normal=normalize(normal+.055*sin(twist)*normalize(dFdx(vViewPosition)+vec3(.00001)));
    `).replace('#include <opaque_fragment>', `
      float chord=max(.01,abs(dot(normal,normalize(vViewPosition))));
      vec3 light=exp(-vec3(.85,2.5,6.2)*jetStrength*chord*mix(.68,1.1,jetUV.y));
      outgoingLight=.45*totalDiffuse + totalSpecular + mix(vec3(.95,.86,.68),vec3(.95,.59,.19),min(1.,jetStrength))*light;
      #include <opaque_fragment>`);
  };
  return { material, time, strength };
}

export function createImpactCrown() {
  const points = [[.0008,.0003],[.0023,.0016],[.0048,.0028],[.007,0]]
    .map(([x,y])=>new THREE.Vector2(x,y));
  const geometry = new THREE.LatheGeometry(points,24);
  const position = geometry.attributes.position;
  for (let i=0;i<position.count;i++) {
    const a=Math.atan2(position.getX(i),position.getZ(i));
    position.setY(i,position.getY(i)*(1+.38*Math.cos(5*a)+.19*Math.sin(3*a)));
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,new THREE.MeshPhysicalMaterial({
    color:0xc7843f,roughness:.19,side:THREE.DoubleSide,transparent:true,opacity:.78,depthWrite:false,
  }));
  mesh.visible=false;
  return mesh;
}
