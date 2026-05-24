import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { buildWorld }                from './world.js';
import { createStations }            from './stations.js';
import { createPlayer, updatePlayer } from './controls.js';
import { setupUI }                   from './ui.js';

// --- Renderer -----------------------------------------------------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// --- Scene & camera -----------------------------------------------------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 400);
// Spawn just south of the arch, looking north toward the About monolith.
camera.position.set(0, 1.7, 7);
scene.add(camera);

// --- World, stations, player, controls, UI -----------------------------
const world    = buildWorld(scene);
const stations = createStations(scene);
const controls = new PointerLockControls(camera, document.body);
const player   = createPlayer(world.colliders);
const ui       = setupUI(controls, stations);

// --- Start button hook --------------------------------------------------
document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('loader').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  controls.lock();
});

// --- Render loop --------------------------------------------------------
const clock = new THREE.Clock();
let t = 0;
function animate() {
  const dt = Math.min(clock.getDelta(), 0.1);
  t += dt;

  updatePlayer(player, camera, controls, dt);
  world.update(dt);
  stations.update(dt, t);
  ui.update(camera.position);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

// --- Resize -------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
