import * as THREE from 'three';

// Decoupled input pipeline: keyboard (and key-edge detection) live here, but
// movement is applied in updatePlayer() against an abstract input { f, r,
// sprint, jump }. Touch can supply the same shape; that's how mobile works
// without touching this file.

const keys = Object.create(null);
const edges = Object.create(null);

window.addEventListener('keydown', (e) => {
  if (!keys[e.code]) edges[e.code] = true;
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

/** Returns true once per key-press. Useful for toggles (P, Esc, etc). */
export function consumeKeyEdge(code) {
  if (edges[code]) { edges[code] = false; return true; }
  return false;
}

export function isKeyDown(code) { return !!keys[code]; }

export function getKeyboardInput(allow) {
  if (!allow) return { f: 0, r: 0, sprint: false, jump: false };
  let f = 0, r = 0;
  if (keys['KeyW'] || keys['ArrowUp'])    f += 1;
  if (keys['KeyS'] || keys['ArrowDown'])  f -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) r += 1;
  if (keys['KeyA'] || keys['ArrowLeft'])  r -= 1;
  const len = Math.hypot(f, r);
  if (len > 0) { f /= len; r /= len; }
  return {
    f, r,
    sprint: !!(keys['ShiftLeft'] || keys['ShiftRight']),
    jump:   !!keys['Space'],
  };
}

export function createPlayer(colliders) {
  return {
    vF: 0, vR: 0, vy: 0,
    onGround: false,
    eyeHeight: 1.7,
    photoMode: false,
    moving: false,         // for footstep audio
    distanceWalked: 0,     // accumulator for footstep cadence
    colliders,
  };
}

const _forward = new THREE.Vector3();
const _right   = new THREE.Vector3();
const _UP      = new THREE.Vector3(0, 1, 0);

export function updatePlayer(player, camera, dt, input) {
  // ----- Photo mode (free-fly) ----------------------------------------
  if (player.photoMode) {
    const speed = (input.sprint ? 28 : 14) * dt;
    camera.getWorldDirection(_forward);
    _right.crossVectors(_forward, _UP).normalize();
    camera.position.addScaledVector(_forward, input.f * speed);
    camera.position.addScaledVector(_right,   input.r * speed);
    if (input.jump) camera.position.y += speed;
    if (input.descend) camera.position.y -= speed;
    player.moving = (Math.abs(input.f) + Math.abs(input.r)) > 0.05;
    return;
  }

  // ----- Standard FPS movement ----------------------------------------
  const targetSpeed = input.sprint ? 14 : 7;
  player.vF = damp(player.vF, input.f * targetSpeed, 12, dt);
  player.vR = damp(player.vR, input.r * targetSpeed, 12, dt);

  camera.getWorldDirection(_forward);
  _forward.y = 0; _forward.normalize();
  _right.crossVectors(_forward, _UP).normalize();

  const px = camera.position.x, pz = camera.position.z;
  camera.position.addScaledVector(_forward, player.vF * dt);
  camera.position.addScaledVector(_right,   player.vR * dt);

  const stepDist = Math.hypot(camera.position.x - px, camera.position.z - pz);
  player.distanceWalked += stepDist;
  player.moving = stepDist > 0.005;

  // ----- Vertical / gravity -------------------------------------------
  if (input.jump && player.onGround) {
    player.vy = 9.5;
    player.onGround = false;
  }
  player.vy -= 26 * dt;
  camera.position.y += player.vy * dt;

  // ----- Ground snap --------------------------------------------------
  const top = topAt(camera.position.x, camera.position.z, player.colliders);
  player.onGround = false;
  if (top !== null) {
    const surfaceY = top + player.eyeHeight;
    if (camera.position.y <= surfaceY) {
      camera.position.y = surfaceY;
      if (player.vy < 0) player.vy = 0;
      player.onGround = true;
    }
  }

  // ----- Respawn if fallen too far ------------------------------------
  if (camera.position.y < -60) {
    camera.position.set(0, 8, 7);
    player.vy = 0; player.vF = 0; player.vR = 0;
  }
}

function topAt(x, z, colliders) {
  let top = null;
  for (const c of colliders) {
    let inside = false;
    if (c.type === 'circle') {
      const dx = x - c.cx, dz = z - c.cz;
      inside = (dx * dx + dz * dz) <= c.r * c.r;
    } else if (c.type === 'box') {
      inside = x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ;
    }
    if (inside && (top === null || c.top > top)) top = c.top;
  }
  return top;
}

function damp(a, b, lambda, dt) {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}
