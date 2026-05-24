import { PROFILE } from './data.js';

// Wires up the HUD prompt, pause overlay, and modal. Call ui.update(camera.position)
// every frame so we can show the right "Press E" prompt and zone label.
export function setupUI(controls, stations) {
  const promptEl    = document.getElementById('prompt');
  const promptLabel = document.getElementById('prompt-label');
  const zoneEl      = document.getElementById('zone');
  const modal       = document.getElementById('modal');
  const modalBody   = document.getElementById('modal-body');
  const modalClose  = document.getElementById('modal-close');
  const pauseEl     = document.getElementById('pause');
  const resumeBtn   = document.getElementById('resume-btn');
  const titleEl     = document.querySelector('.title');

  // Personalize the loader title from data.js
  if (titleEl) titleEl.textContent = PROFILE.name;

  let activeStation = null;
  let modalOpen = false;

  function openModal(station) {
    modalBody.innerHTML = station.renderer();
    modal.classList.remove('hidden');
    modalOpen = true;
    if (controls.isLocked) controls.unlock();
  }

  function closeModal() {
    modal.classList.add('hidden');
    modalOpen = false;
    // Try to lock again so play resumes immediately
    try { controls.lock(); } catch (_) { /* requires user gesture in some browsers */ }
  }

  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  controls.addEventListener('lock', () => {
    pauseEl.classList.add('hidden');
  });
  controls.addEventListener('unlock', () => {
    if (!modalOpen) pauseEl.classList.remove('hidden');
  });

  pauseEl.addEventListener('click', () => controls.lock());
  resumeBtn.addEventListener('click', (e) => { e.stopPropagation(); controls.lock(); });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && modalOpen) {
      closeModal();
      return;
    }
    if ((e.code === 'KeyE' || e.code === 'Enter') && activeStation && controls.isLocked && !modalOpen) {
      openModal(activeStation);
    }
  });

  function update(playerPos) {
    // Find nearest in-radius station
    let nearest = null;
    let nearestDist = Infinity;
    for (const s of stations.list) {
      const d = playerPos.distanceTo(s.position);
      if (d < s.radius && d < nearestDist) {
        nearestDist = d;
        nearest = s;
      }
    }
    activeStation = nearest;

    if (nearest) {
      promptEl.classList.remove('hidden');
      promptLabel.textContent = nearest.name;
      zoneEl.textContent = nearest.name;
    } else {
      promptEl.classList.add('hidden');
      zoneEl.textContent = zoneFromPos(playerPos);
    }
  }

  return { update };
}

function zoneFromPos(p) {
  if (Math.hypot(p.x, p.z) < 14) return 'Plaza';
  if (p.z < -25) return 'About';
  if (p.x >  25) return 'Projects';
  if (p.z >  25) return 'Skills';
  if (p.x < -25) return 'Contact';
  return 'On the Path';
}
