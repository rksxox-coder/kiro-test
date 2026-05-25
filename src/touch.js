import * as THREE from 'three';

// Mobile touch controls:
//   - Left half: virtual joystick for movement (sprint when pushed all the way).
//   - Right half: drag-to-look (rotates the camera).
//   - On-screen E and Jump buttons.
// On desktop this returns a no-op so the keyboard path is used.
export function createTouchControls(camera) {
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  const noop = {
    isActive: false,
    input: { f: 0, r: 0, sprint: false, jump: false },
    update() {},
    consumeInteract() { return false; },
    show() {}, hide() {},
  };
  if (!isTouch) return noop;

  const root  = document.getElementById('touch');
  const stick = document.getElementById('touch-stick');
  const knob  = document.getElementById('touch-knob');
  const eBtn  = document.getElementById('touch-e');
  const jBtn  = document.getElementById('touch-jump');
  if (!root || !stick || !knob || !eBtn || !jBtn) return noop;

  // ---- State -------------------------------------------------------
  const input = { f: 0, r: 0, sprint: false, jump: false };
  let interactPressed = false;

  let stickId = null, stickCx = 0, stickCy = 0;
  let lookId  = null, lookLastX = 0, lookLastY = 0;

  // Camera euler in YXZ: yaw around Y, pitch around X.
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  // Seed from current camera orientation
  euler.setFromQuaternion(camera.quaternion);

  function applyLook() {
    euler.x = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, euler.x));
    camera.quaternion.setFromEuler(euler);
  }

  function startStick(x, y) {
    const r = stick.getBoundingClientRect();
    stickCx = r.left + r.width / 2;
    stickCy = r.top + r.height / 2;
    moveStick(x, y);
  }
  function moveStick(x, y) {
    const dx = x - stickCx, dy = y - stickCy;
    const max = 50;
    const d = Math.hypot(dx, dy);
    const cx = d > max ? dx * max / d : dx;
    const cy = d > max ? dy * max / d : dy;
    knob.style.transform = `translate(${cx}px, ${cy}px)`;
    input.r =  cx / max;
    input.f = -cy / max;
    input.sprint = d > max * 0.85;
  }
  function endStick() {
    stickId = null;
    knob.style.transform = 'translate(0,0)';
    input.f = 0; input.r = 0; input.sprint = false;
  }

  function onStart(e) {
    for (const t of e.changedTouches) {
      const tgt = t.target;
      if (tgt === eBtn) { interactPressed = true; e.preventDefault(); continue; }
      if (tgt === jBtn) { input.jump = true; e.preventDefault(); continue; }

      if (t.clientX < window.innerWidth / 2) {
        if (stickId === null) {
          stickId = t.identifier;
          startStick(t.clientX, t.clientY);
          e.preventDefault();
        }
      } else if (lookId === null) {
        lookId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        e.preventDefault();
      }
    }
  }

  function onMove(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        moveStick(t.clientX, t.clientY);
        e.preventDefault();
      } else if (t.identifier === lookId) {
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        euler.y -= dx * 0.005;
        euler.x -= dy * 0.005;
        applyLook();
        e.preventDefault();
      }
    }
  }

  function onEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) endStick();
      else if (t.identifier === lookId) lookId = null;
      if (t.target === jBtn) input.jump = false;
    }
  }

  document.addEventListener('touchstart',  onStart, { passive: false });
  document.addEventListener('touchmove',   onMove,  { passive: false });
  document.addEventListener('touchend',    onEnd,   { passive: false });
  document.addEventListener('touchcancel', onEnd,   { passive: false });

  return {
    isActive: true,
    input,
    update() { /* nothing per-frame; input is always live */ },
    consumeInteract() {
      const v = interactPressed;
      interactPressed = false;
      return v;
    },
    show() { root.classList.remove('hidden'); },
    hide() { root.classList.add('hidden'); },
  };
}
