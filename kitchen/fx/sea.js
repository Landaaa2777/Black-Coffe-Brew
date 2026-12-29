// The sea of the far view: one flat sheet with a painted texture, made to move.
//
// No vertex moves. For each pixel of the water the slope of six swells is worked out from where
// that pixel is in the world, and with that slope:
//   - the painted water is a little lighter on the side of the swell that faces the sun;
//   - the sky is seen in it, more the flatter the look (Fresnel);
//   - the sun, or the moon, leaves its path of glints.
// A swell that is smaller than a pixel is left out (far away the water is flat, and its glint
// wide), so nothing shimmers at the horizon.
//
//   seaWaves(material) → { time, sun, sunGlint, moon, moonGlint, sky, high }   (uniforms)
//
// `material` is the sea's MeshBasicMaterial: its texture, fog and colour stay as they are.
import * as THREE from 'three';

const HEAD = /* glsl */`
  varying vec3 vSeaAt;
  uniform float seaTime;
  uniform vec3 seaSun, seaSunGlint, seaMoon, seaMoonGlint, seaSky, seaHigh;
`;

const WAVES = /* glsl */`
  vec3 seaGlow = vec3(0.);
  {
    vec3 toEye = cameraPosition - vSeaAt;
    float dist = length(toEye);
    vec3 V = toEye / dist;
    vec2 p = vSeaAt.xz;
    // No crest is a ruled line: the water is pushed about a little before the swells are read.
    p += 2.6 * sin(p.yx * .041 + seaTime * .07) + 1.2 * sin(p.yx * .113 - seaTime * .05);
    // How much water one pixel covers, along the look.
    float foot = dist * dist * .0016 / max(abs(toEye.y), 1.);
    vec2 g = vec2(0.);
    float lost = 0., keep, f;
    #define SWELL(dir, len, amp, speed) f = 6.2832 / len; keep = 1. - smoothstep(.18, .55, foot / len); lost += 1. - keep; g += dir * (amp * f * keep * cos(dot(dir, p) * f + seaTime * speed));
    SWELL(vec2(.21, .98), 34., .55, .55)
    SWELL(vec2(-.35, .94), 19., .32, .8)
    SWELL(vec2(.62, .78), 9.5, .16, 1.15)
    SWELL(vec2(-.72, .69), 4.3, .07, 1.7)
    SWELL(vec2(.93, .37), 2.1, .035, 2.4)
    SWELL(vec2(-.10, -.99), 1.2, .018, 3.1)
    lost /= 6.;
    vec3 N = normalize(vec3(-g.x, 1., -g.y));
    float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 R = reflect(-V, N);
    R.y = abs(R.y);
    // The side of the swell that faces the light.
    diffuseColor.rgb *= clamp(1. - .8 * dot(g, seaSun.xz), .62, 1.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(seaSky, seaHigh, smoothstep(.03, .85, R.y)), fres * .7);
    // Glints: sharp where the swells are seen, one wide soft path where they are not.
    float shine = mix(340., 26., lost), gain = mix(2.6, .55, lost);
    seaGlow = seaSunGlint * (gain * pow(max(dot(R, seaSun), 0.), shine)) + seaMoonGlint * (gain * pow(max(dot(R, seaMoon), 0.), shine * .6));
  }
`;

export function seaWaves(material) {
  const u = {
    seaTime: { value: 0 },
    seaSun: { value: new THREE.Vector3(-0.3, 0.37, 0.88).normalize() },
    seaSunGlint: { value: new THREE.Vector3(1.0, 0.84, 0.6) },
    seaMoon: { value: new THREE.Vector3(0, 1, 0) },
    seaMoonGlint: { value: new THREE.Vector3(0, 0, 0) },
    seaSky: { value: new THREE.Vector3(1.0, 0.77, 0.52) },
    seaHigh: { value: new THREE.Vector3(0.12, 0.31, 0.81) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeaAt = (modelMatrix * vec4(position, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WAVES}`)
      // The glints go on after the haze of the distance, which would put them out: the path of
      // the sun on the water is seen as far as the horizon.
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb += seaGlow * (1. - .72 * fogFactor);\n#else\ngl_FragColor.rgb += seaGlow;\n#endif');
  };
  material.customProgramCacheKey = () => 'sea-waves';
  material.needsUpdate = true;
  return { time: u.seaTime, sun: u.seaSun, sunGlint: u.seaSunGlint, moon: u.seaMoon, moonGlint: u.seaMoonGlint, sky: u.seaSky, high: u.seaHigh };
}
