export function createBrewFx({ THREE, nodes, fxGroup, DYNAMIC_LAYER, getPreset, liquidFx }) {
  // --- 8B. Brew FX (Twin mouse-tail espresso streams, pre-infusion drops & crema ripples) ---
  const brewTipL = new THREE.Vector3();
  const brewTipR = new THREE.Vector3();
  const brewCenter = new THREE.Vector3();
  const brewCupPos = new THREE.Vector3();
  const brewImpactL = new THREE.Vector3();
  const brewImpactR = new THREE.Vector3();

  const BREW_COL_DARK = new THREE.Color('#2A160C');
  const BREW_COL_HAZEL = new THREE.Color('#A8682C');
  const BREW_COL_TIGER = new THREE.Color('#804416');
  const BREW_COL_BLONDE = new THREE.Color('#D9A85E');

  function createEspressoStreamMaterial(phaseSeed) {
    const uniforms = {
      uBrewTime: { value: 0 },
      uColorPhase: { value: 0 },
      uTaperScale: { value: 1.0 },
      uPhase: { value: phaseSeed },
      uDriftXZ: { value: new THREE.Vector2(0, 0) },
      uColDark: { value: BREW_COL_DARK.clone() },
      uColHazel: { value: BREW_COL_HAZEL.clone() },
      uColTiger: { value: BREW_COL_TIGER.clone() },
      uColBlonde: { value: BREW_COL_BLONDE.clone() },
    };

    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#A8682C'),
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.34,
      clearcoatRoughness: 0.10,
      ior: 1.38,
      transparent: true,
      opacity: 0.96,
    });

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uBrewTime;
          uniform float uTaperScale;
          uniform float uPhase;
          uniform vec2 uDriftXZ;
          varying float vStreamT;
          varying float vStreamAngle;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float nT = clamp(-position.y, 0.0, 1.0);
          objectNormal = normalize(vec3(objectNormal.x, 0.035 * (1.0 - nT), objectNormal.z));`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float sT = clamp(-position.y, 0.0, 1.0);
          vStreamT = sT;
          vStreamAngle = atan(position.z, position.x);

          // Mouse-tail ("cola de raton") taper + capillary peristaltic ripples
          float meniscus = 1.0 + 0.16 * exp(-pow((sT - 0.03) / 0.035, 2.0));
          float mouseTail = mix(1.0, .54, pow(sT, 0.55)) * meniscus;
          float capillary = 1.0 + 0.045 * sin(sT * 17.0 - uBrewTime * 23.0 + uPhase);
          float radScale = mouseTail * capillary * uTaperScale;
          transformed.xz *= radScale;

          // Surface-tension inward convergence + gentle organic lateral sway
          vec2 curveXZ = uDriftXZ * (sqrt(0.04 + 0.96*sT) - 0.2)/0.8;
          float swayAmp = 0.00055 * sin(sT*3.14159);
          curveXZ.x += sin(sT * 5.8 - uBrewTime * 9.2 + uPhase) * swayAmp;
          curveXZ.y += cos(sT * 5.1 - uBrewTime * 8.4 + uPhase * 1.3) * swayAmp * 0.85;
          transformed.xz += curveXZ;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uBrewTime;
          uniform float uColorPhase;
          uniform float uPhase;
          uniform vec3 uColDark;
          uniform vec3 uColHazel;
          uniform vec3 uColTiger;
          uniform vec3 uColBlonde;
          varying float vStreamT;
          varying float vStreamAngle;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float flowCoord = vStreamT * 13.0 - uBrewTime * 10.5 + uPhase;
          float tigerBand = 0.5 + 0.5 * sin(flowCoord + sin(vStreamAngle * 2.0 + vStreamT * 6.0) * 0.85);
          float fineStreak = 0.5 + 0.5 * sin(flowCoord * 2.3 - vStreamAngle * 3.0);

          // Extraction progression: dark ristretto -> tiger-striped hazelnut -> blonde tail
          float heartMix = smoothstep(0.05, 0.34, uColorPhase);
          float blondeMix = smoothstep(0.38, 0.94, uColorPhase);

          vec3 midCol = mix(uColTiger, uColHazel, clamp(tigerBand * 0.78 + fineStreak * 0.22, 0.0, 1.0));
          vec3 col = mix(uColDark, midCol, heartMix);
          col = mix(col, uColBlonde, blondeMix);

          // Thin mouse-tail tip transmits slightly warmer golden crema light
          col = mix(col, uColBlonde, smoothstep(0.55, 1.0, vStreamT) * 0.22 * heartMix);
          diffuseColor.rgb = col*vec3(1.13,.99,.77);`
        );
    };
    mat.customProgramCacheKey = () => 'espresso-mousetail-stream-v1';
    mat.userData.uniforms = uniforms;
    return mat;
  }

  // Cylinder anchored at top (y = 0) extending down to y = -1 so scale.y sets exact fall height
  const streamGeo = new THREE.CylinderGeometry(.00187, .00187, 1.0, 14, 24, false);
  streamGeo.translate(0, -0.5, 0);

  const streamMatLeft = createEspressoStreamMaterial(0.0);
  const streamMatRight = createEspressoStreamMaterial(2.35);
  const streamLeft = new THREE.Mesh(streamGeo, streamMatLeft);
  const streamRight = new THREE.Mesh(streamGeo, streamMatRight);
  streamLeft.name = 'FX_EspressoStream_L';
  streamRight.name = 'FX_EspressoStream_R';
  streamLeft.layers.set(DYNAMIC_LAYER);
  streamRight.layers.set(DYNAMIC_LAYER);
  streamLeft.frustumCulled = false;
  streamRight.frustumCulled = false;
  streamLeft.visible = false;
  streamRight.visible = false;
  fxGroup.add(streamLeft, streamRight);

  // Pooled pre-infusion & post-stop droplets (InstancedMesh on DYNAMIC_LAYER)
  const MAX_BREW_DROPS = 16;
  const dropGeo = new THREE.SphereGeometry(0.00155, 8, 6);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#3A1E10'),
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 0.6,
  });
  const brewDropMesh = new THREE.InstancedMesh(dropGeo, dropMat, MAX_BREW_DROPS);
  brewDropMesh.layers.set(DYNAMIC_LAYER);
  brewDropMesh.frustumCulled = false;
  brewDropMesh.visible = false;
  brewDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fxGroup.add(brewDropMesh);

  const brewDrops = [];
  const brewDummy = new THREE.Object3D();
  for (let i = 0; i < MAX_BREW_DROPS; i++) {
    brewDrops.push({
      active: false,
      side: i % 2,
      swelling: false,
      age: 0,
      swellDur: 0.18,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    });
    brewDummy.position.set(0, -100, 0);
    brewDummy.scale.setScalar(0.0001);
    brewDummy.updateMatrix();
    brewDropMesh.setMatrixAt(i, brewDummy.matrix);
  }
  brewDropMesh.instanceMatrix.needsUpdate = true;

  // Pooled surface ripples & impact crowns where streams meet Cup_Coffee
  const MAX_BREW_RIPPLES = 6;
  const rippleGeo = new THREE.RingGeometry(0.0022, 0.0036, 24);
  rippleGeo.rotateX(-Math.PI * 0.5);
  const brewRipples = [];
  for (let i = 0; i < MAX_BREW_RIPPLES; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#B5793E'),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rMesh = new THREE.Mesh(rippleGeo, rMat);
    rMesh.layers.set(DYNAMIC_LAYER);
    rMesh.visible = false;
    fxGroup.add(rMesh);
    brewRipples.push({
      mesh: rMesh,
      age: 999,
      life: 0.55,
      x: 0,
      z: 0,
    });
  }

  const impactCrownGeo = new THREE.SphereGeometry(0.0022, 10, 6);
  const impactCrownMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#B98045'),
    roughness: 0.25,
    clearcoat: 0.45,
    transparent: true,
    opacity: 0.9,
  });
  const impactCrownL = new THREE.Mesh(impactCrownGeo, impactCrownMat);
  const impactCrownR = new THREE.Mesh(impactCrownGeo, impactCrownMat);
  impactCrownL.layers.set(DYNAMIC_LAYER);
  impactCrownR.layers.set(DYNAMIC_LAYER);
  impactCrownL.visible = false;
  impactCrownR.visible = false;
  fxGroup.add(impactCrownL, impactCrownR);

  let brewActive = false;
  let brewStopping = false;
  let brewProgress = 0;
  let brewTime = 0;
  let brewDropAccum = 0;
  let brewDropSide = 0;
  let brewStopDropsLeft = 0;
  let brewStopDropTimer = 0;
  let brewRippleAccum = 0;
  let brewRippleCursor = 0;
  const impactPoints = [brewImpactL, brewImpactR];
  const dropImpact = new THREE.Vector3();

  function spawnBrewDrop(side, pos, swelling = true, swellDur = 0.16) {
    const budgetCap = Math.ceil(MAX_BREW_DROPS * getPreset().particleBudget);
    for (let i = 0; i < budgetCap; i++) {
      const d = brewDrops[i];
      if (!d.active) {
        d.active = true;
        d.side = side;
        d.swelling = swelling;
        d.age = 0;
        d.swellDur = swellDur;
        d.x = pos.x;
        d.y = pos.y;
        d.z = pos.z;
        d.vx = (Math.random() - 0.5) * 0.004;
        d.vy = swelling ? 0.0 : -0.18;
        d.vz = (Math.random() - 0.5) * 0.004;
        brewDropMesh.visible = true;
        return;
      }
    }
  }

  function spawnBrewRipple(x, z, colorPhase) {
    dropImpact.set(x, brewCupPos.y, z);
    liquidFx.splash('Cup_Coffee', 0.26, dropImpact);
    const cap = Math.ceil(MAX_BREW_RIPPLES * getPreset().particleBudget);
    const r = brewRipples[brewRippleCursor % cap];
    brewRippleCursor++;
    r.age = 0;
    r.life = 0.48 + Math.random() * 0.14;
    r.x = x;
    r.z = z;
    r.mesh.material.color.copy(BREW_COL_HAZEL).lerp(BREW_COL_BLONDE, 0.35 + 0.65 * colorPhase);
    r.mesh.visible = true;
  }

  return {
    update,
    get active() {
      return brewActive;
    },
    start() {
      brewActive = true;
      brewStopping = false;
      brewTime = 0;
      brewProgress = 0;
      brewDropAccum = 0.85;
      brewStopDropsLeft = 0;
      brewRippleAccum = 0;
      streamLeft.visible = false;
      streamRight.visible = false;
      impactCrownL.visible = false;
      impactCrownR.visible = false;

    },
    stop() {
      if (brewActive && !brewStopping) {
        brewStopDropsLeft = Math.ceil(5 * getPreset().particleBudget);
        brewStopDropTimer = 0.02;
      }
      brewActive = false;
      brewStopping = true;
      streamLeft.visible = false;
      streamRight.visible = false;
      impactCrownL.visible = false;
      impactCrownR.visible = false;
    },
    reset() {
      brewActive = false;
      brewStopping = false;
      brewProgress = 0;
      brewTime = 0;
      brewDropAccum = 0;
      brewStopDropsLeft = 0;
      brewRippleAccum = 0;
      streamLeft.visible = false;
      streamRight.visible = false;
      impactCrownL.visible = false;
      impactCrownR.visible = false;
      brewDropMesh.visible = false;
      for (let i = 0; i < MAX_BREW_DROPS; i++) {
        brewDrops[i].active = false;
        brewDummy.position.set(0, -100, 0);
        brewDummy.scale.setScalar(0.0001);
        brewDummy.updateMatrix();
        brewDropMesh.setMatrixAt(i, brewDummy.matrix);
      }
      brewDropMesh.instanceMatrix.needsUpdate = true;
      for (const r of brewRipples) {
        r.age = 999;
        r.mesh.visible = false;
        r.mesh.material.opacity = 0;
      }

    },
  };

  function update(step) {
    // Update Brew streams, pre-infusion drops & Cup_Coffee crema ripples
    if (brewActive || brewStopping) {
      // Read exact spout tip world positions every frame (fallback to anc_stream_top ± 13 mm)
      if (nodes.anc_stream_top) {
        nodes.anc_stream_top.getWorldPosition(brewCenter);
      } else {
        brewCenter.set(0.14, 1.172, -1.598);
      }
      if (nodes.anc_spout_tip_L) {
        nodes.anc_spout_tip_L.getWorldPosition(brewTipL);
      } else {
        brewTipL.set(brewCenter.x - 0.013, brewCenter.y, brewCenter.z);
      }
      if (nodes.anc_spout_tip_R) {
        nodes.anc_spout_tip_R.getWorldPosition(brewTipR);
      } else {
        brewTipR.set(brewCenter.x + 0.013, brewCenter.y, brewCenter.z);
      }

      if (brewActive) {
        brewTime += step;
        brewProgress = nodes.Cup_Coffee ? Math.min(1, liquidFx.getFill('Cup_Coffee')/0.85) : Math.min(1, brewTime/6.5);
      }

      // Compute exact liquid surface Y and inward-converging impact points inside Cup
      let surfaceY;
      if (liquidFx.getSurfaceWorldPosition('Cup_Coffee', brewCupPos)) {
        surfaceY = brewCupPos.y;
      } else if (nodes.Cup) {
        nodes.Cup.getWorldPosition(brewCupPos);
        surfaceY = brewCupPos.y + 0.015 + 0.047 * brewProgress;
      } else {
        brewCupPos.set(
          (brewTipL.x + brewTipR.x) * 0.5,
          Math.min(brewTipL.y, brewTipR.y) - 0.17,
          (brewTipL.z + brewTipR.z) * 0.5
        );
        surfaceY = brewCupPos.y;
      }

      // Streams curve gently inward (32%) toward cup center and stay inside 32 mm cup inner radius
      brewImpactL.set(
        brewTipL.x + (brewCupPos.x - brewTipL.x) * 0.32,
        surfaceY,
        brewTipL.z + (brewCupPos.z - brewTipL.z) * 0.32
      );
      brewImpactR.set(
        brewTipR.x + (brewCupPos.x - brewTipR.x) * 0.32,
        surfaceY,
        brewTipR.z + (brewCupPos.z - brewTipR.z) * 0.32
      );
      for (const imp of impactPoints) {
        const dx = imp.x - brewCupPos.x;
        const dz = imp.z - brewCupPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.032) {
          const k = 0.032 / dist;
          imp.x = brewCupPos.x + dx * k;
          imp.z = brewCupPos.z + dz * k;
        }
      }

      const colorPhase = Math.min(1.0, Math.max(0.0, (brewProgress - 0.15) / 0.85));

      if (brewActive) {
        if (brewProgress < 0.15) {
          // Phase 1 (0–15%): Pre-infusion dark viscous droplets from spout tips
          streamLeft.visible = false;
          streamRight.visible = false;
          impactCrownL.visible = false;
          impactCrownR.visible = false;

          brewDropAccum += step * 4.4;
          if (brewDropAccum >= 1.0) {
            brewDropAccum -= 1.0;
            const side = brewDropSide++ % 2;
            spawnBrewDrop(side, side === 0 ? brewTipL : brewTipR, true, 0.16);
          }
        } else {
          // Phase 2 (15–100%): Twin mouse-tail streams (dark -> tiger hazelnut -> blonde)
          const connectRamp = Math.min(1.0, (brewProgress - 0.15) / 0.07);
          const heightL = Math.max(0.005, (brewTipL.y - surfaceY) * connectRamp);
          const heightR = Math.max(0.005, (brewTipR.y - surfaceY) * connectRamp);
          const blondeThin = 1.0 - 0.34 * Math.max(0.0, (brewProgress - 0.75) / 0.25);
          const taperScale = (0.82 + 0.22 * Math.sin(connectRamp * Math.PI * 0.5)) * blondeThin;

          streamLeft.visible = true;
          streamLeft.position.copy(brewTipL);
          streamLeft.scale.set(1, heightL, 1);

          streamRight.visible = true;
          streamRight.position.copy(brewTipR);
          streamRight.scale.set(1, heightR, 1);

          const uL = streamMatLeft.userData.uniforms;
          uL.uBrewTime.value = brewTime;
          uL.uColorPhase.value = colorPhase;
          uL.uTaperScale.value = taperScale;
          uL.uDriftXZ.value.set(
            (brewImpactL.x - brewTipL.x) * connectRamp,
            (brewImpactL.z - brewTipL.z) * connectRamp
          );

          const uR = streamMatRight.userData.uniforms;
          uR.uBrewTime.value = brewTime;
          uR.uColorPhase.value = colorPhase;
          uR.uTaperScale.value = taperScale;
          uR.uDriftXZ.value.set(
            (brewImpactR.x - brewTipR.x) * connectRamp,
            (brewImpactR.z - brewTipR.z) * connectRamp
          );

          // Impact splash meniscus & concentric crema ripples on Cup_Coffee surface
          const connected = connectRamp >= 0.92;
          impactCrownL.visible = connected;
          impactCrownR.visible = connected;
          if (connected) {
            const pulseL = 1.0 + Math.sin(brewTime * 24.0) * 0.18;
            const pulseR = 1.0 + Math.cos(brewTime * 21.0 + 1.4) * 0.18;
            impactCrownL.position.set(brewImpactL.x, surfaceY + 0.0005, brewImpactL.z);
            impactCrownL.scale.set(pulseL, 0.42 * pulseL, pulseL);
            impactCrownR.position.set(brewImpactR.x, surfaceY + 0.0005, brewImpactR.z);
            impactCrownR.scale.set(pulseR, 0.42 * pulseR, pulseR);
            impactCrownMat.color.copy(BREW_COL_HAZEL).lerp(BREW_COL_BLONDE, colorPhase * 0.85);

            const rippleRate = 7.5 * getPreset().particleBudget;
            brewRippleAccum += step * rippleRate;
            if (brewRippleAccum >= 1.0) {
              brewRippleAccum -= 1.0;
              const useLeft = brewRippleCursor % 2 === 0;
              const imp = useLeft ? brewImpactL : brewImpactR;
              spawnBrewRipple(imp.x, imp.z, colorPhase);
            }
          }
        }
      } else if (brewStopping && brewStopDropsLeft > 0) {
        // Post-stop tail: 2–3 final drips per spout after shutoff
        brewStopDropTimer -= step;
        if (brewStopDropTimer <= 0) {
          const side = brewStopDropsLeft % 2;
          spawnBrewDrop(side, side === 0 ? brewTipL : brewTipR, true, 0.11);
          brewStopDropsLeft--;
          brewStopDropTimer = 0.13 + Math.random() * 0.08;
        }
      }

      // Integrate falling & swelling droplets
      let anyDropAlive = false;
      for (let i = 0; i < MAX_BREW_DROPS; i++) {
        const d = brewDrops[i];
        if (!d.active) {
          brewDummy.position.set(0, -100, 0);
          brewDummy.scale.setScalar(0.0001);
          brewDummy.updateMatrix();
          brewDropMesh.setMatrixAt(i, brewDummy.matrix);
          continue;
        }
        anyDropAlive = true;
        d.age += step;
        if (d.swelling) {
          const tip = d.side === 0 ? brewTipL : brewTipR;
          d.x = tip.x;
          d.y = tip.y - 0.0008;
          d.z = tip.z;
          const swellT = Math.min(1.0, d.age / d.swellDur);
          const s = 0.4 + 0.75 * swellT;
          brewDummy.position.set(d.x, d.y, d.z);
          brewDummy.scale.set(s, s * (1.0 + 0.35 * swellT), s);
          brewDummy.updateMatrix();
          brewDropMesh.setMatrixAt(i, brewDummy.matrix);
          if (d.age >= d.swellDur) {
            d.swelling = false;
            d.vy = -0.14;
          }
        } else {
          d.vy -= 9.81 * step;
          d.x += d.vx * step;
          d.y += d.vy * step;
          d.z += d.vz * step;
          if (d.y <= surfaceY) {
            d.active = false;
            spawnBrewRipple(d.x, d.z, colorPhase);
            brewDummy.position.set(0, -100, 0);
            brewDummy.scale.setScalar(0.0001);
            brewDummy.updateMatrix();
            brewDropMesh.setMatrixAt(i, brewDummy.matrix);
          } else {
            const stretchY = 1.0 + Math.min(2.6, Math.abs(d.vy) * 2.2);
            const pinchXZ = 1.0 / Math.sqrt(stretchY);
            brewDummy.position.set(d.x, d.y, d.z);
            brewDummy.scale.set(pinchXZ, stretchY, pinchXZ);
            brewDummy.updateMatrix();
            brewDropMesh.setMatrixAt(i, brewDummy.matrix);
          }
        }
      }
      if (brewDropMesh.visible) {
        brewDropMesh.instanceMatrix.needsUpdate = true;
        if (!anyDropAlive) {
          brewDropMesh.visible = false;
        }
      }

      // Expand & fade surface ripples on Cup_Coffee
      let anyRippleAlive = false;
      for (const r of brewRipples) {
        if (r.age < r.life) {
          anyRippleAlive = true;
          r.age += step;
          const t = Math.min(1.0, r.age / r.life);
          const scale = 1.0 + t * 5.2;
          r.mesh.position.set(r.x, surfaceY + 0.0004, r.z);
          r.mesh.scale.set(scale, 1.0, scale);
          r.mesh.material.opacity = Math.sin(t * Math.PI) * 0.52;
        } else if (r.mesh.visible) {
          r.mesh.visible = false;
          r.mesh.material.opacity = 0;
        }
      }

      if (brewStopping && brewStopDropsLeft <= 0 && !anyDropAlive && !anyRippleAlive) {
        brewStopping = false;
      }
    }
  }
}
