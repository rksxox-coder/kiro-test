import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { buildWorld }                                from './world.js';
import { createStations }                            from './stations.js';
import { createPlayer, updatePlayer, getKeyboardInput } from './controls.js';
import { setupUI }                                   from './ui.js';
import { createPostFX }                              from './postfx.js';
import { createDayCycle }                            from './daycycle.js';
import { createAudio }                               from './audio.js';
import { createMinimap }                             from './hud.js';
import { createTouchControls }                       from './touch.js';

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
camera.position.set(0, 1.7, 7);
scene.add(camera);

// --- World, stations ---------------------------------------------------
const world    = buildWorld(scene);
const stations = createStations(scene);

// --- Day/night, postFX, audio, minimap ---------------------------------
const dayCycle = createDayCycle({
  scene,
  sun:         world.sun,
  hemi:        world.hemi,
  fog:         world.fog,
  skyMaterial: world.skyMaterial,
});
const postfx  = createPostFX(renderer, scene, camera);
const audio   = createAudio();
const minimap = createMinimap(stations.list, world.isleList);

// --- Input: pointer lock on desktop, virtual joystick on mobile -------
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const controls = isTouch ? null : new PointerLockControls(camera, document.body);
const touch    = createTouchControls(camera);

// --- Player + UI -------------------------------------------------------
const player = createPlayer(world.colliders);
const ui     = setupUI({ controls, isTouch, touch, stations, audio, dayCycle, player });

// --- Start button hook -------------------------------------------------
document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('loader').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  if (controls) controls.lock();
  if (touch.isActive) {
    touch.show();
    ui.markPlaying(); // mobile has no pointer-lock event to listen for
  }
  audio.setEnabled(true);   // first user gesture, safe to start audio context
}, { once: true });

// --- Render loop -------------------------------------------------------
const clock = new THREE.Clock();
let t = 0;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.1);
  t += dt;

  // Gather input
  const allowKeyboard = controls ? controls.isLocked : false;
  const kb = getKeyboardInput(allowKeyboard);
  const input = touch.isActive ? {
    f: touch.input.f,
    r: touch.input.r,
    sprint: touch.input.sprint,
    jump: touch.input.jump,
    descend: false,
  } : {
    f: kb.f, r: kb.r, sprint: kb.sprint, jump: kb.jump,
    // Photo mode descent: Shift while idle moves down
    descend: player.photoMode && kb.sprint && kb.f === 0 && kb.r === 0,
  };

  // Touch: handle on-screen E button
  if (touch.isActive && touch.consumeInteract()) ui.tryInteract();

  if (ui.isPlaying() || player.photoMode) {
    updatePlayer(player, camera, dt, input);
  }

  // Update systems
  world.update(dt, t);
  stations.update(dt, t);
  dayCycle.update(dt);
  postfx.setNight(dayCycle.nightFactor);
  audio.update(dt, player.moving, input.sprint);
  minimap.update(camera, ui.activeStationId());
  ui.update(camera.position);

  postfx.render();
  requestAnimationFrame(animate);
}
animate();

// --- Resize ------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
