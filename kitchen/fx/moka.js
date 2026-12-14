// ---- Moka pot and induction hob (Gemini, encargo 8) ----
/**
 * Controls the induction hob glowing ring (Hob_Glow) with smooth thermal ramp
 * and subtle high-frequency pulse.
 */
export function createHobFx({ nodes, THREE }) {
  const glowNode = nodes.Hob_Glow || null;
  let glowMat = null;
  const baseEmissive = new THREE.Color('#FF3B12');

  if (glowNode) {
    glowNode.traverse((child) => {
      if (child.isMesh && child.material && !glowMat) {
        glowMat = child.material.clone();
        child.material = glowMat;
        if (glowMat.emissive) {
          baseEmissive.copy(glowMat.emissive);
        }
      }
    });
  }

  let isOn = false;
  let heat = 0.0;
  let pulsePhase = 0.0;

  function syncMaterial() {
    if (!glowMat) return;
    if (heat <= 0.002) {
      glowMat.emissiveIntensity = 0.0;
      glowMat.color.set('#1C0703');
      return;
    }
    const pulse = 1.0 + 0.07 * Math.sin(pulsePhase) * heat;
    glowMat.emissive.copy(baseEmissive);
    glowMat.emissiveIntensity = heat * 3.4 * pulse;
    glowMat.color.set('#3A0D05').lerp(baseEmissive, Math.min(1.0, heat * 0.45));
  }

  syncMaterial();

  return {
    set(on) {
      isOn = Boolean(on);
    },
    update(dt) {
      const target = isOn ? 1.0 : 0.0;
      const speed = isOn ? 2.8 : 1.9;
      heat += (target - heat) * Math.min(1.0, dt * speed);
      if (heat < 0.002 && !isOn) {
        heat = 0.0;
      } else {
        pulsePhase += dt * 5.0;
      }
      syncMaterial();
    },
    reset() {
      isOn = false;
      heat = 0.0;
      pulsePhase = 0.0;
      syncMaterial();
    },
  };
}

/**
 * Moka chimney extraction FX on DYNAMIC_LAYER:
 * - Lathe fountain cap + two glistening rivulets running down the exterior of
 *   the central chimney from nodes.anc_moka_column down to the rising liquid
 *   surface (liquidFx.getSurfaceWorldPosition('MokaPot_Coffee')).
 * - Phases: 'flow' (tiger-striped dark extraction), 'blonde' (golden), 'sputter'
 *   (pulsing bursts, droplets & steamFx.start('MokaPot')).
 */
export function createMokaFx({ nodes, fxGroup, DYNAMIC_LAYER, THREE, steamFx, liquidFx, getPreset }) {
  const columnAnc = nodes.anc_moka_column || null;
  const topNode = nodes.MokaPot_Top || null;

  const group = new THREE.Group();
  group.name = 'FX_MokaChimney';
  group.layers.set(DYNAMIC_LAYER);
  fxGroup.add(group);

  const darkMat = new THREE.MeshPhysicalMaterial({
    name: 'MokaDarkExtractionMat',
    color: 0x1e0b03,
    emissive: 0x0b0301,
    emissiveIntensity: 0.08,
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.32,
  });

  const blondeMat = new THREE.MeshPhysicalMaterial({
    name: 'MokaBlondeExtractionMat',
    color: 0xb87634,
    emissive: 0x2c1404,
    emissiveIntensity: 0.12,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.28,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.35,
  });

  const dropMat = new THREE.MeshPhysicalMaterial({
    name: 'MokaSputterDropMat',
    color: 0xc4823e,
    emissive: 0x2b1304,
    emissiveIntensity: 0.12,
    roughness: 0.20,
    metalness: 0.0,
    clearcoat: 0.30,
    envMapIntensity: 0.35,
  });

  // 1. Fountain crown & collar hugging the top of the chimney (r_chimney ~ 0.0066 m)
  const fountainPts = [
    new THREE.Vector2(0.0000, 0.0052),
    new THREE.Vector2(0.0036, 0.0046),
    new THREE.Vector2(0.0068, 0.0026),
    new THREE.Vector2(0.0084, 0.0000),
    new THREE.Vector2(0.0080, -0.0055),
    new THREE.Vector2(0.0074, -0.0090),
    new THREE.Vector2(0.0063, -0.0090),
    new THREE.Vector2(0.0063, 0.0002),
    new THREE.Vector2(0.0000, 0.0014),
  ];
  const crownGeo = new THREE.LatheGeometry(fountainPts, 24);
  const crownMesh = new THREE.Mesh(crownGeo, darkMat);
  crownMesh.visible = false;
  crownMesh.layers.set(DYNAMIC_LAYER);
  crownMesh.renderOrder = 3;
  group.add(crownMesh);

  // 2. Two curved glistening rivulets sliding down the outer cone of the chimney
  function buildRivulets() {
    const specs = [
      { angle: 0.45, rScale: 1.05 },
      { angle: 3.45, rScale: 0.92 },
    ];
    return specs.map((sp) => {
      const pts = [
        new THREE.Vector3(Math.cos(sp.angle) * 0.0072, -0.001, Math.sin(sp.angle) * 0.0072),
        new THREE.Vector3(Math.cos(sp.angle + 0.08) * 0.0075, -0.018, Math.sin(sp.angle + 0.08) * 0.0075),
        new THREE.Vector3(Math.cos(sp.angle - 0.06) * 0.0080, -0.036, Math.sin(sp.angle - 0.06) * 0.0080),
        new THREE.Vector3(Math.cos(sp.angle + 0.05) * 0.0086, -0.056, Math.sin(sp.angle + 0.05) * 0.0086),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 16, 0.00185 * sp.rScale, 8, false);
      const mesh = new THREE.Mesh(geo, darkMat);
      mesh.visible = false;
      mesh.layers.set(DYNAMIC_LAYER);
      mesh.renderOrder = 3;
      group.add(mesh);
      return mesh;
    });
  }
  const rivulets = buildRivulets();

  // 4. Sputter droplets
  const MAX_DROPS = 18;
  const dropGeo = new THREE.SphereGeometry(0.0016, 8, 6);
  const drops = [];
  for (let i = 0; i < MAX_DROPS; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat);
    m.visible = false;
    m.layers.set(DYNAMIC_LAYER);
    m.renderOrder = 3;
    group.add(m);
    drops.push({
      mesh: m,
      vel: new THREE.Vector3(),
      age: 0,
      life: 0.24,
      active: false,
    });
  }

  let phase = 'off'; // 'off' | 'flow' | 'blonde' | 'sputter'
  let elapsed = 0.0;
  let sputterAcc = 0.0;
  let surfacePulse = 0;
  let steamStarted = false;

  const colWorldPos = new THREE.Vector3();
  const colWorldQuat = new THREE.Quaternion();
  const upVec = new THREE.Vector3();
  const surfWorldPos = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);

  function hideStreamMeshes() {
    crownMesh.visible = false;
    for (let i = 0; i < rivulets.length; i++) {
      rivulets[i].visible = false;
    }
  }

  function clearDrops() {
    for (let i = 0; i < drops.length; i++) {
      drops[i].active = false;
      drops[i].mesh.visible = false;
    }
  }

  function stopSteamIfNeeded() {
    if (steamStarted && steamFx) {
      steamFx.stop();
      steamStarted = false;
    }
  }

  function spawnSputterDrop(floor) {
    const limit = Math.ceil(drops.length * getPreset().particleBudget);
    for (let i = 0; i < limit; i++) {
      const d = drops[i];
      if (!d.active) {
        d.active = true;
        d.age = 0;
        d.floor = floor;
        d.life = 0.35;
        const theta = Math.random() * Math.PI * 2;
        const radial = 0.045 + Math.random() * 0.075;
        d.mesh.position.copy(colWorldPos).addScaledVector(upVec, 0.0035);
        d.vel.set(
          Math.cos(theta) * radial,
          0.17 + Math.random() * 0.20,
          Math.sin(theta) * radial
        );
        d.mesh.scale.setScalar(0.65 + Math.random() * 0.7);
        d.mesh.visible = true;
        return;
      }
    }
  }

  return {
    start() {
      phase = 'flow';
      elapsed = 0.0;
      sputterAcc = 0.0;
      surfacePulse = 0;
      stopSteamIfNeeded();
    },
    setPhase(nextPhase) {
      if (nextPhase === 'off') {
        this.stop();
        return;
      }
      if (nextPhase === 'flow' || nextPhase === 'blonde' || nextPhase === 'sputter') {
        phase = nextPhase;
        if (nextPhase === 'sputter') {
          if (steamFx && !steamStarted) {
            steamFx.start(nodes.anc_moka_column ? 'anc_moka_column' : 'MokaPot');
            steamStarted = true;
          }
        } else {
          stopSteamIfNeeded();
        }
      }
    },
    stop() {
      phase = 'off';
      hideStreamMeshes();
      stopSteamIfNeeded();
    },
    update(dt) {
      // Always advance active sputter droplets so they finish their arc cleanly
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        if (!d.active) continue;
        d.age += dt;
        if (d.age >= d.life) {
          d.active = false;
          d.mesh.visible = false;
          continue;
        }
        const pos = d.mesh.position;
        pos.addScaledVector(d.vel, dt);
        pos.y -= 4.905*dt*dt;
        d.vel.y -= 9.81*dt;
        if (pos.y <= d.floor && d.vel.y < 0) {
          pos.y = d.floor;
          liquidFx.splash('MokaPot_Coffee', 0.14, pos);
          d.active = d.mesh.visible = false;
        }
      }

      if (phase === 'off' || !columnAnc) return;

      elapsed += dt;
      columnAnc.updateWorldMatrix(true, false);
      columnAnc.getWorldPosition(colWorldPos);
      columnAnc.getWorldQuaternion(colWorldQuat);
      upVec.copy(yAxis).applyQuaternion(colWorldQuat).normalize();

      // Measure distance from chimney mouth down to MokaPot_Coffee surface (max 0.056 m)
      let dropHeight = 0.054;
      if (liquidFx && typeof liquidFx.getSurfaceWorldPosition === 'function') {
        const surf = liquidFx.getSurfaceWorldPosition('MokaPot_Coffee', surfWorldPos);
        if (surf) {
          const dist = Math.max(0.008, Math.min(0.056, colWorldPos.y - surf.y));
          dropHeight = dist;
        }
      }
      const rivuletScaleY = Math.max(0.14, dropHeight / 0.056);

      const isBlonde = phase === 'blonde' || phase === 'sputter';
      const isSputter = phase === 'sputter';
      const mat = isBlonde ? blondeMat : darkMat;

      // Tiger-striped dark espresso -> reddish-hazelnut shimmer in 'flow'
      if (!isBlonde) {
        const stripe = 0.5 + 0.5 * Math.sin(elapsed * 11.0);
        darkMat.color.setRGB(
          0.11 + stripe * 0.16,
          0.038 + stripe * 0.058,
          0.010 + stripe * 0.016,
          THREE.SRGBColorSpace   // the stripe colours are sRGB, like the 0x1e0b03 base
        );
      }

      crownMesh.material = mat;
      for (let i = 0; i < rivulets.length; i++) {
        rivulets[i].material = mat;
      }

      surfacePulse += dt;
      if (surfacePulse > 0.22/getPreset().particleBudget) {
        surfacePulse = 0;
        liquidFx.splash('MokaPot_Coffee', isSputter ? 0.34 : 0.12, surfWorldPos);
      }
      if (isSputter) {
        const burst = 0.5 + 0.5 * Math.sin(elapsed*22.0 + 1.7*Math.sin(elapsed*5.3));
        const activeBurst = burst > 0.18;

        crownMesh.visible = activeBurst;
        crownMesh.position.copy(colWorldPos);
        crownMesh.quaternion.copy(colWorldQuat);
        crownMesh.scale.set(
          0.94 + burst * 0.28,
          0.60 + burst * 1.12,
          0.94 + burst * 0.28
        );

        for (let i = 0; i < rivulets.length; i++) {
          rivulets[i].visible = burst > 0.22;
          rivulets[i].position.copy(colWorldPos);
          rivulets[i].quaternion.copy(colWorldQuat);
          rivulets[i].scale.set(0.90 + burst * 0.22, rivuletScaleY, 0.90 + burst * 0.22);
        }


        sputterAcc += dt * 48.0 * getPreset().particleBudget;
        while (sputterAcc >= 1.0) {
          sputterAcc -= 1.0;
          if (burst > 0.20) {
            spawnSputterDrop(colWorldPos.y-dropHeight);

          }
        }
      } else {
        const ramp = Math.min(1.0, elapsed * 2.5);
        const pulse = 1.0 + 0.11 * Math.sin(elapsed * 11.0);

        crownMesh.visible = true;
        crownMesh.position.copy(colWorldPos);
        crownMesh.quaternion.copy(colWorldQuat);
        crownMesh.scale.set(
          (0.88 + 0.24 * ramp) * pulse,
          (0.75 + 0.40 * ramp) * pulse,
          (0.88 + 0.24 * ramp) * pulse
        );

        const rivScaleYNow = rivuletScaleY * ramp;
        const rivVisible = rivScaleYNow > 0.12;
        for (let i = 0; i < rivulets.length; i++) {
          const w = 1.0 + 0.14 * Math.sin(elapsed * 13.0 + i * 2.1);
          rivulets[i].visible = rivVisible;
          rivulets[i].position.copy(colWorldPos);
          rivulets[i].quaternion.copy(colWorldQuat);
          rivulets[i].scale.set(w, rivScaleYNow, w);
        }

      }
    },
    reset() {
      phase = 'off';
      elapsed = 0.0;
      sputterAcc = 0.0;
      surfacePulse = 0;
      hideStreamMeshes();
      clearDrops();
      stopSteamIfNeeded();
    },
  };
}
