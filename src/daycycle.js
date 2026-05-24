import * as THREE from 'three';

// Day/night cycle controller. Drives the sky shader, sun position/colour,
// hemisphere light, fog, and a star field. Time t is in [0,1):
//   0.00 dawn   0.18 mid-morning   0.50 dusk   0.70 night   1.00 dawn
const STOPS = [
  { t: 0.00, top: '#f6a679', bot: '#ffd6b3', sun: '#ffe4b8', sunI: 1.0,  hemi: 0.65, fog: '#ffd5b3' },
  { t: 0.18, top: '#7fbeff', bot: '#cce4ff', sun: '#ffffff', sunI: 1.6,  hemi: 1.05, fog: '#cce4ff' },
  { t: 0.42, top: '#5d6db0', bot: '#ffb27a', sun: '#ffaf78', sunI: 1.1,  hemi: 0.65, fog: '#f6a679' },
  { t: 0.55, top: '#3a2a55', bot: '#ff6a3a', sun: '#ff7a3a', sunI: 0.55, hemi: 0.35, fog: '#ff7a4a' },
  { t: 0.72, top: '#06081a', bot: '#0e1230', sun: '#6a86c8', sunI: 0.10, hemi: 0.10, fog: '#06081a' },
  { t: 0.92, top: '#0a0d24', bot: '#1d1f3d', sun: '#7a92d0', sunI: 0.12, hemi: 0.12, fog: '#0a0d24' },
  { t: 1.00, top: '#f6a679', bot: '#ffd6b3', sun: '#ffe4b8', sunI: 1.0,  hemi: 0.65, fog: '#ffd5b3' },
];

const _ca = new THREE.Color(), _cb = new THREE.Color();
function lerpCol(a, b, k, out) {
  _ca.set(a); _cb.set(b);
  return out.copy(_ca).lerp(_cb, k);
}

export function createDayCycle({ scene, sun, hemi, fog, skyMaterial }) {
  let t = 0.18;          // start mid-morning
  let speed = 0.008;     // 1 / speed ≈ 125s for full cycle
  let paused = false;

  const _top = new THREE.Color();
  const _bot = new THREE.Color();
  const _sun = new THREE.Color();
  const _fog = new THREE.Color();
  const out  = { sunI: 1, hemi: 1 };

  // --- Stars ---------------------------------------------------------
  const N = 900;
  const positions = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const phi   = Math.acos(2 * Math.random() - 1);
    const theta = Math.random() * Math.PI * 2;
    const r = 240;
    positions[i*3]   = r * Math.sin(phi) * Math.cos(theta);
    positions[i*3+1] = Math.abs(r * Math.cos(phi));
    positions[i*3+2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 1.5, sizeAttenuation: false,
    transparent: true, opacity: 0, depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  function sample(time) {
    for (let i = 0; i < STOPS.length - 1; i++) {
      const a = STOPS[i], b = STOPS[i+1];
      if (time >= a.t && time <= b.t) {
        const k = (time - a.t) / (b.t - a.t);
        lerpCol(a.top, b.top, k, _top);
        lerpCol(a.bot, b.bot, k, _bot);
        lerpCol(a.sun, b.sun, k, _sun);
        lerpCol(a.fog, b.fog, k, _fog);
        out.sunI = a.sunI + (b.sunI - a.sunI) * k;
        out.hemi = a.hemi + (b.hemi - a.hemi) * k;
        return;
      }
    }
  }

  let nightF = 0;

  function apply() {
    sample(t);
    if (skyMaterial) {
      skyMaterial.uniforms.uTopColor.value.copy(_top);
      skyMaterial.uniforms.uBottomColor.value.copy(_bot);
    }
    sun.color.copy(_sun);
    sun.intensity = out.sunI;
    hemi.intensity = out.hemi;
    fog.color.copy(_fog);

    // Sun arc (high at t=0.18, low/below at t=0.7)
    const ang = (t - 0.18) * Math.PI * 2;
    sun.position.set(Math.cos(ang) * 70, Math.sin(ang) * 70 + 8, 28);

    // Night factor: smooth ramp from sun intensity. 1 = full night.
    nightF = 1 - THREE.MathUtils.smoothstep(out.sunI, 0.05, 0.7);
    starMat.opacity = nightF;
  }

  apply();

  return {
    get t() { return t; },
    get nightFactor() { return nightF; },
    setT(v)     { t = ((v % 1) + 1) % 1; apply(); },
    setSpeed(v) { speed = v; },
    setPaused(v){ paused = v; },
    update(dt) {
      if (!paused) t = (t + dt * speed) % 1;
      apply();
    },
  };
}
