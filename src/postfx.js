import * as THREE from 'three';
import { EffectComposer }   from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }       from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass }  from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass }       from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass }       from 'three/addons/postprocessing/OutputPass.js';

// Tiny vignette + warm tint shader — runs after bloom so it darkens the
// edges and adds subtle warmth at the bottom of the frame.
const VignetteShader = {
  uniforms: {
    tDiffuse:  { value: null },
    uOffset:   { value: 1.05 },
    uDarkness: { value: 0.85 },
    uTint:     { value: new THREE.Color(0xff8a4a) },
    uTintMix:  { value: 0.05 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    uniform vec3  uTint;
    uniform float uTintMix;
    varying vec2  vUv;
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(uOffset);
      float v = clamp(dot(d, d) * uDarkness, 0.0, 1.0);
      col.rgb = mix(col.rgb, vec3(0.0), v);
      col.rgb = mix(col.rgb, uTint, uTintMix * pow(1.0 - vUv.y, 2.0));
      gl_FragColor = col;
    }
  `,
};

export function createPostFX(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.6,   // strength
    0.5,   // radius
    0.85   // luminance threshold
  );
  composer.addPass(bloom);

  const vignette = new ShaderPass(VignetteShader);
  composer.addPass(vignette);

  composer.addPass(new OutputPass());

  window.addEventListener('resize', () => {
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    render: () => composer.render(),
    /** Boost bloom + warmth as the world gets darker so glowing things pop. */
    setNight(n) {
      bloom.strength  = 0.55 + n * 1.05;
      bloom.threshold = 0.85 - n * 0.45;
      vignette.uniforms.uTintMix.value = 0.04 + n * 0.07;
      vignette.uniforms.uDarkness.value = 0.85 + n * 0.45;
    },
  };
}
