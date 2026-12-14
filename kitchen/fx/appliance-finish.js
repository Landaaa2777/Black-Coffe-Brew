import * as THREE from 'three';

// Shape the reflections as a product photographer would, while keeping the room
// and its baked lighting visible. The cards exist only inside this one-time bake.
export function createMetalEnvironment(renderer, room) {
  const studio = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { room: { value: room } },
    vertexShader: `varying vec3 ray;
      void main() { ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 ray;
      uniform sampler2D room;
      void main() {
        vec3 d = normalize(ray);
        vec2 uv = vec2(atan(d.z,d.x)*0.15915494+0.5, asin(d.y)*0.31830989+0.5);
        vec3 kitchen = ${room ? 'texture2D(room,uv).rgb' : 'vec3(0.44)'};
        float luma = dot(kitchen,vec3(.2126,.7152,.0722));
        float horizon = smoothstep(-.39,.12,d.y+.10*d.x);
        float rear = smoothstep(.04,.74,-d.z);
        vec3 wall = mix(vec3(.96,.67,.404),vec3(.62,.59,.56),horizon);
        vec3 back = mix(vec3(.36,.21,.105),vec3(1.46,1.12,.75),smoothstep(-.92,.48,d.y));
        vec3 roomColor = mix(vec3(luma),kitchen,.43);
        vec3 bounce = mix(wall,back,rear)*(.63+.37*abs(d.x));
        float horizonFlag=exp(-pow(abs(d.y+.035+.09*d.x)/.117,2.));
        vec3 c=mix(bounce,roomColor,.33-.22*rear);
        float flag=1.-smoothstep(.12,.52,abs(d.x-.14));
        c*=1.-.56*flag*smoothstep(.22,.78,d.z);
        c*=1.-.72*horizonFlag*(1.-rear);
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  studio.add(dome);
  const panel = new THREE.PlaneGeometry();
  const cards = [];
  function card(x, y, z, width, height, r, g, b, tilt = 0) {
    // Feather one edge of each diffuser. A curved surface compresses a
    // rectangular emitter into a long, graded specular highlight.
    const material = new THREE.ShaderMaterial({
      side:THREE.DoubleSide,uniforms:{radiance:{value:new THREE.Color(r,g,b)}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st; uniform vec3 radiance;
        void main(){
          float soft=.29+.71*smoothstep(.0,.74,st.x+.06*st.y);
          float edge=1.-.58*smoothstep(.18,.56,abs(st.y-.56));
          gl_FragColor=vec4(radiance*soft*edge,1.);
        }`,
    });
    cards.push(material);
    const mesh = new THREE.Mesh(panel, material);
    mesh.position.set(x,y,z);
    mesh.lookAt(0,0,0);
    mesh.rotateZ(tilt);
    mesh.scale.set(width,height,1);
    studio.add(mesh);
  }
  // Broad window at camera left, vertical strip at right and a dark flag just off-axis.
  card(-3.1,2.2,3.8, 2.22,4.3, 3.8,3.62,3.5);
  card(3.6,1.25,2.65, 1.28,5.1, 14.2,13.92,13.54,-.055);
  card(2.35,.9,3.65, .16,4.7, 2.1,2.04,2.0,.06);
  card(.93,.93,3.95, 1.28,2.54, .083,.07,.065,-.22);
  card(-1.65,.96,3.98, .34,2.48, .15,.135,.117,.24);
  card(-4.2,.25,.54, 1.15,4.5, .039,.03,.025,.13);
  card(-3.3,1.15,-2.8, .18,2.4, 1.8,1.6,1.45);
  card(3.82,.44,-1.86, 1.02,4.6, .043,.035,.029);
  card(.3,-1.57,4.3, 3.5,.36, .13,.082,.058);
  card(.4,4,-.9, 4.5,2.2, 3.4,3.31,3.24);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(studio, 0.008);
  pmrem.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  panel.dispose();
  for (const material of cards) material.dispose();
  return target;
}

function finishMaterial(source, finish, env, benchHeight) {
  const mat = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(mat, source);
  mat.defines = { STANDARD: '', PHYSICAL: '' };
  if (finish === 'porcelain') {
    mat.color.setHex(0xfffcf7);
    mat.map = null;
    mat.normalScale.multiplyScalar(0.12);
    mat.roughnessMap = null;
    mat.roughness = .135;
    mat.metalness = 0;
    mat.clearcoat = .88;
    mat.clearcoatRoughness = .075;
    mat.envMap=env;
    mat.envMapIntensity=.92;
    mat.ior=1.52;
    mat.customProgramCacheKey=()=>'kiln-glaze';
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 glazePosition;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n glazePosition=position;');
      shader.fragmentShader='varying vec3 glazePosition;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec3 q=glazePosition*vec3(680.,915.,723.);
          float kiln=sin(q.x+q.y)*cos(q.y*.79+q.z)*sin(q.z-q.x*.76);
          float coat=kiln*(1.-smoothstep(.6,3.3,length(fwidth(q))));
          roughnessFactor+=.033*coat;
        `).replace('#include <lights_physical_fragment>',`
          #include <lights_physical_fragment>
          material.clearcoatRoughness+=.019*coat;
          material.clearcoatF0=vec3(.0426);
        `);
    };
    return mat;
  }
  const wood = finish === 'walnut';
  const brushed = finish === 'steel' || finish === 'front';
  mat.envMap = env;
  mat.envMapIntensity = wood ? .74 : brushed ? .94 : .98;
  mat.roughnessMap = null;
  mat.metalnessMap = null;
  mat.metalness = wood ? 0 : 1;
  mat.roughness = wood ? .39 : finish==='front' ? .154 : brushed ? .214 : finish === 'aluminum' ? .31 : .065;
  mat.anisotropy = brushed ? (finish==='front' ? .33 : .49) : 0;
  mat.normalScale.multiplyScalar(wood ? 0.5 : 0.26);
  mat.color.setHex(wood ? 0xffffff : finish === 'aluminum' ? 0xd3d6d9 : brushed ? 0xe7e3de : 0xf0efed);
  if (wood) {
    mat.ior = 1.46;
    mat.clearcoat = .39;
    mat.clearcoatRoughness = .21;
  }

  mat.customProgramCacheKey = () => 'appliance-' + finish;
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vFinishPos;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinishPos = position;');
    shader.fragmentShader = 'varying vec3 vFinishPos;\n' + shader.fragmentShader;
    if (finish === 'chrome') {
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=.009*sin(dot(vFinishPos,vec3(89.,134.,42.)));
      `);
      // A drawn chrome shell has a slight crown between its edges. Vary
      // the reflected normal in object space so highlights wrap around it.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float crown = .022*sin(vFinishPos.y*94.+.5*sin(vFinishPos.x*140.));
        normal = normalize(normal + crown * vChromeAxis);
      `);
      shader.vertexShader='varying vec3 vChromeAxis;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vChromeAxis=normalize(normalMatrix[1]);');
      shader.fragmentShader='varying vec3 vChromeAxis;\n'+shader.fragmentShader;
    }
    if (brushed) {
      // Align the microfacet lobe with the rolling direction of the sheet.
      // A UV seam should not rotate the highlight. Keep the UV basis on caps.
      shader.vertexShader='varying vec3 sheetAxis;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n sheetAxis=normalize(normalMatrix[1]);');
      shader.fragmentShader='varying vec3 sheetAxis;\n'+shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',`
          #include <lights_physical_fragment>
          vec3 along=cross(normal,sheetAxis);
          if(dot(along,along)>.012){
            material.anisotropyT=normalize(along);
            material.anisotropyB=cross(normal,material.anisotropyT);
          }
          material.anisotropy=clamp(material.anisotropy+brush*2.,.1,.7);
          material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy));
        `);
      // Correct the reflected direction for a nearby counter and overhead cards.
      // A flat sheet then sees a different part of the bounce from its base to its rim.
      shader.uniforms.benchHeight = { value: benchHeight };
      shader.vertexShader = 'uniform float benchHeight; varying float vCardHeight;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vCardHeight = clamp(((modelMatrix*vec4(position,1.)).y - benchHeight - .20)/.68,-.52,.52);');
      const envLighting = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
        'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
        `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
         vec3 origin = vec3(0.,vCardHeight,0.);
         vec3 boundary = mix(vec3(-1.),vec3(1.),step(vec3(0.),reflectVec));
         vec3 t = abs(boundary-origin)/max(abs(reflectVec),vec3(.0001));
         reflectVec = normalize(origin + reflectVec*min(min(t.x,t.y),t.z));`);
      shader.fragmentShader = 'varying float vCardHeight;\n' + shader.fragmentShader.replace(
        '#include <envmap_physical_pars_fragment>',envLighting);
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        float line = vFinishPos.y*11900.0 + .31*sin((vFinishPos.x+vFinishPos.z)*59.0);
        float resolved = 1.0-smoothstep(.5,3.5,fwidth(line));
        float scratch=fract(sin(floor(line*.36)*12.78)*4375.421);
        float brush = resolved*.065*(scratch-.5);
        brush += .012*sin(line*.53+sin(line*.217)*2.1)*(1.-smoothstep(.8,2.9,fwidth(.53*line)));
        float band=line*.081;
        vec2 ids=floor(band)+vec2(0.,1.);
        vec2 wear=fract(sin(ids*43.212)*19283.523);
        float polish=.009*(mix(wear.x,wear.y,smoothstep(0.,1.,fract(band)))-.5);
        roughnessFactor += brush+polish*(1.-smoothstep(.34,1.,fwidth(band)));
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        reflectedLight.indirectSpecular *= 1.0 + 1.25*brush;
        #ifdef USE_LIGHTMAP
          vec3 baked = texture2D(lightMap,vLightMapUv).rgb;
          reflectedLight.indirectSpecular *= mix(.70,1.,smoothstep(.025,.48,dot(baked,vec3(.2126,.7152,.0722))));
        #endif
      `);
    }
    if (wood) {
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float poreDepth=.11*pores+.046*(.5-figure)+.022*(.5-grain);
        roughnessFactor+=poreDepth;
      `).replace('#include <lights_physical_fragment>',`
        #include <lights_physical_fragment>
        material.clearcoatRoughness+=.74*poreDepth;
        material.clearcoat*=1.-.35*pores;
      `);
      shader.fragmentShader = `
        float fibreHash(vec2 p) {
          p = fract(p*vec2(.1031,.11369)); p += dot(p,p.yx+19.19);
          return fract((p.x+p.y)*p.x);
        }
        float fibreNoise(vec2 p) {
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(fibreHash(i),fibreHash(i+vec2(1,0)),f.x),
            mix(fibreHash(i+vec2(0,1)),fibreHash(i+1.),f.x),f.y);
        }\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float timber = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec2 cut = vec2(vFinishPos.x+.28*vFinishPos.z, vFinishPos.y+.82*vFinishPos.z);
        float bend = .003*fibreNoise(cut*46.)+.0011*sin(46.*cut.y);
        float figure = fibreNoise(vec2((cut.x+bend)*285.,cut.y*21.));
        vec2 fibre = vec2((cut.x+bend)*1790.,cut.y*76.);
        float grain=mix(.5,fibreNoise(fibre),1.-smoothstep(.4,1.55,fwidth(fibre.x)));
        float pores = smoothstep(.58,.88,grain);
        float strand = fibreNoise(vec2((cut.x+bend)*650.,cut.y*31.))-.5;
        float tone = clamp(.59*sqrt(timber)+.62*figure+.43*grain-.15*pores-.145
                           + .38*strand*(1.-smoothstep(.5,1.5,fwidth(cut.x)*650.)),0.,1.);
        diffuseColor.rgb = mix(vec3(.042,.013,.005),vec3(.39,.165,.083),tone*(.48+.52*tone));
      `);
    }

  };
  return mat;
}

// Numbers and radial divisions are printed on the existing porcelain faces.
// The exported brass bezels and physical hands remain in front of the print.
function dialMaterial(upper,environment) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.translate(256,256);
  const shade=ctx.createRadialGradient(-42,-46,20,0,0,248);
  shade.addColorStop(0,'#fffaf1');
  shade.addColorStop(.72,'#f3ece0');
  shade.addColorStop(1,'#908579');
  ctx.fillStyle=shade;
  ctx.fillRect(-256,-256,512,512);
  ctx.strokeStyle=ctx.fillStyle='#271f1a';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font='bold 30px Georgia, serif';
  const count=upper?30:40;
  for(let i=0;i<=count;i++){
    const a=(i/count-.5)*Math.PI*1.47, x=Math.sin(a), y=-Math.cos(a);
    const major=i%5===0;
    ctx.lineWidth=major?4:2.2;
    ctx.beginPath();ctx.moveTo(207*x,207*y);ctx.lineTo((major?177:193)*x,(major?177:193)*y);ctx.stroke();
    if(major)ctx.fillText(String(upper?i*.4:i*.05),147*x,147*y);
  }
  ctx.font='bold 25px Georgia, serif';ctx.fillText('bar',0,76);
  ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(0,0,215,0,2*Math.PI);ctx.stroke();
  const ink=new THREE.CanvasTexture(canvas);
  ink.colorSpace=THREE.SRGBColorSpace;ink.anisotropy=4;
  const dial=new THREE.MeshPhysicalMaterial({name:'Enamel pressure dial',map:ink,roughness:.39,
    clearcoat:.52,clearcoatRoughness:.12,envMap:environment,envMapIntensity:.53});
  dial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = .5 + vec2(position.x,-position.z)/.031;');
  };
  return dial;
}

export function installApplianceFinishes({ nodes, environment }) {
  const front = nodes.Kitchen_Esp_FrontSplash;
  const bin = nodes.Kitchen_KnockBox_Body;
  if (bin?.isMesh) {
    // A satin spun finish spreads the studio cards over the cylindrical wall.
    // Keep the baked lighting and UVs on this static prop.
    const satin = bin.material.clone();
    satin.roughness = .32;
    satin.roughnessMap = null;
    satin.normalScale.multiplyScalar(.16);
    bin.material = satin;
    const geometry = bin.geometry.clone();
    const p = geometry.attributes.position, n = geometry.attributes.normal;
    for (let i=0; i<p.count; i++) {
      const x=p.getX(i), z=p.getZ(i), r=Math.hypot(x,z);
      if (r < 1e-6) continue;
      const ny=n.getY(i);
      const radial=Math.sqrt(Math.max(0,1-ny*ny))*Math.sign(x*n.getX(i)+z*n.getZ(i));
      n.setXYZ(i,radial*x/r,ny,radial*z/r);
    }
    bin.geometry = geometry;
  }
  const materials = new Map();
  const benchHeight = nodes.Espresso?.getWorldPosition(new THREE.Vector3()).y ?? 0.92;
  for (const name of ['Espresso','Portafilter','Kettle','Kettle_Lid','Grinder','FrenchPress','MokaPot','Cup','V60_Dripper',
    'Mug','DosingCup','BeanJar','Kitchen_MilkPitcher','Kitchen_CocoaTin','Kitchen_HandGrinder',
    'Kitchen_Tamper','Kitchen_GroundCoffeeCanister','Kitchen_CoffeeSpoons','Kitchen_MilkThermometer',
    'Kitchen_KnockBox','FrenchPress_Plunger','MokaPot_Top','MokaPot_Funnel']) {
    nodes[name]?.traverse(o => {
      if (!o.isMesh || o===bin || o.userData.liquid_kind) return;
      if(o.name.startsWith('Kitchen_Esp_GaugeDial_')){
        o.material=dialMaterial(o.name.endsWith('Upper'),environment);
        return;
      }
      const source = o.material;
      if (Array.isArray(source)) return;
      const label = source.name;
      let finish;
      if (o === front) finish = 'front';
      else if (/^CeramicCream/.test(label)) finish = 'porcelain';
      else if (/^Steel/.test(label)) finish = 'steel';
      else if (/^Chrome/.test(label)) finish = 'chrome';
      else if (/^MokaAluminum/.test(label)) finish = 'aluminum';
      else if (/^WalnutVeneer/.test(label)) finish = 'walnut';
      else return;
      const key = source.uuid + finish;
      if (!materials.has(key)) materials.set(key, finishMaterial(source,finish,environment,benchHeight));
      o.material = materials.get(key);
      if (o.name === 'Kitchen_Pf_Collar') {
        // The exported trim is capped. Leave the chrome ring around the
        // 88 mm opening, so the filter and the changing dose are visible.
        const chrome=o.material, ring=chrome.clone();
        ring.customProgramCacheKey=()=>'portafilter-open-ring';
        ring.onBeforeCompile=shader=>{
          chrome.onBeforeCompile(shader);
          shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\n if (length(vFinishPos.xz)<.044) discard;');
        };
        o.material=ring;
      }
    });
  }

}
