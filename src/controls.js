// First-person movement: WASD + sprint + jump + gravity, with simple ground
// snapping against the colliders defined in world.js.

const keys = Object.create(null);
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup',   (e) => { keys[e.code] = false; });

export function createPlayer(colliders) {
  return {
    vF: 0,        // forward velocity (along camera forward)
    vR: 0,        // right velocity (along camera right)
    vy: 0,        // vertical velocity
    onGround: false,
    eyeHeight: 1.7,
    colliders,
  };
}

export function updatePlayer(player, camera, controls, dt) {
  const locked = controls.isLocked;

  // --- Input direction --------------------------------------------------
  let f = 0, r = 0;
  if (locked) {
    if (keys['KeyW'] || keys['ArrowUp'])    f += 1;
    if (keys['KeyS'] || keys['ArrowDown'])  f -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) r += 1;
    if (keys['KeyA'] || keys['ArrowLeft'])  r -= 1;
    const len = Math.hypot(f, r);
    if (len > 0) { f /= len; r /= len; }
  }

  const sprinting = keys['ShiftLeft'] || keys['ShiftRight'];
  const speed = sprinting ? 14 : 7;

  player.vF = damp(player.vF, f * speed, 12, dt);
  player.vR = damp(player.vR, r * speed, 12, dt);

  controls.moveForward(player.vF * dt);
  controls.moveRight(player.vR * dt);

  // --- Vertical / gravity ----------------------------------------------
  if (locked && keys['Space'] && player.onGround) {
    player.vy = 9.5;
    player.onGround = false;
  }
  player.vy -= 26 * dt;
  camera.position.y += player.vy * dt;

  // --- Ground snap ------------------------------------------------------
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

  // --- Respawn if fallen too far ---------------------------------------
  if (camera.position.y < -60) {
    camera.position.set(0, 8, 7);
    player.vy = 0;
    player.vF = 0;
    player.vR = 0;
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
