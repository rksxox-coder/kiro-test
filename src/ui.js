import { PROFILE } from './data.js';

// Wires up: the loader title, the in-game HUD prompt, the pause overlay
// (with audio toggle + time-of-day slider), the modal, and photo mode.
// Exposes a small API used by main.js to drive things from the loop.
export function setupUI({ controls, isTouch, touch, stations, audio, dayCycle, player }) {
  // ---- Element refs ------------------------------------------------
  const promptEl    = document.getElementById('prompt');
  const promptLabel = document.getElementById('prompt-label');
  const zoneEl      = document.getElementById('zone');
  const modal       = document.getElementById('modal');
  const modalBody   = document.getElementById('modal-body');
  const modalClose  = document.getElementById('modal-close');
  const pauseEl     = document.getElementById('pause');
  const resumeBtn   = document.getElementById('resume-btn');
  const titleEl     = document.querySelector('.title');
  const audioBtn    = document.getElementById('audio-toggle');
  const audioState  = document.getElementById('audio-state');
  const timeSlider  = document.getElementById('time-slider');
  const timeLabel   = document.getElementById('time-label');
  const photoBanner = document.getElementById('photo-banner');
  const hudEl       = document.getElementById('hud');

  // Personalize loader title
  if (titleEl) titleEl.textContent = PROFILE.name;

  // ---- State -------------------------------------------------------
  let activeStation = null;
  let modalOpen     = false;
  let mobilePlaying = false; // mobile has no pointer-lock to mirror

  function isPlaying() {
    if (modalOpen) return false;
    if (player.photoMode) return false;
    if (controls) return controls.isLocked;
    return mobilePlaying;
  }
  function markPlaying() { mobilePlaying = true; }

  // ---- Modal -------------------------------------------------------
  function openModal(station) {
    modalBody.innerHTML = station.renderer();
    modal.classList.remove('hidden');
    modalOpen = true;
    if (controls && controls.isLocked) controls.unlock();
  }
  function closeModal() {
    modal.classList.add('hidden');
    modalOpen = false;
    if (controls) {
      try { controls.lock(); } catch (_) { /* needs gesture in some browsers */ }
    }
  }
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  // ---- Pause overlay (desktop) ------------------------------------
  if (controls) {
    controls.addEventListener('lock',   () => pauseEl.classList.add('hidden'));
    controls.addEventListener('unlock', () => {
      if (!modalOpen && !player.photoMode) pauseEl.classList.remove('hidden');
    });
    pauseEl.addEventListener('click',  () => controls.lock());
    resumeBtn.addEventListener('click', (e) => { e.stopPropagation(); controls.lock(); });
  } else {
    // On mobile, we don't show the pause overlay automatically. Tap the
    // E button next to a station, or use the (☰) button to open it.
  }

  // ---- Audio toggle (in pause overlay) ----------------------------
  function syncAudioBtn() {
    audioState.textContent = audio.isEnabled() ? 'on' : 'off';
    audioBtn.classList.toggle('on', audio.isEnabled());
  }
  audioBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.toggle();
    syncAudioBtn();
  });
  syncAudioBtn();

  // ---- Time-of-day slider -----------------------------------------
  function syncTimeLabel() {
    const t = dayCycle.t;
    let label = 'Day';
    if (t < 0.05 || t > 0.95) label = 'Dawn';
    else if (t < 0.4)         label = 'Day';
    else if (t < 0.55)        label = 'Dusk';
    else                      label = 'Night';
    timeLabel.textContent = label;
    timeSlider.value = String(Math.round(dayCycle.t * 1000));
  }
  syncTimeLabel();
  timeSlider.addEventListener('input', (e) => {
    dayCycle.setT(parseFloat(e.target.value) / 1000);
    syncTimeLabel();
  });

  // ---- Interact (E / Enter) ---------------------------------------
  function tryInteract() {
    if (modalOpen) return;
    if (!activeStation) return;
    if (!isPlaying() && !player.photoMode) return;
    openModal(activeStation);
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (modalOpen) { closeModal(); return; }
      if (player.photoMode) { setPhotoMode(false); /* unlock will follow */ return; }
    }
    if ((e.code === 'KeyE' || e.code === 'Enter') && !modalOpen) tryInteract();
    if (e.code === 'KeyP' && !modalOpen) {
      const allowed = player.photoMode || (controls ? controls.isLocked : mobilePlaying);
      if (allowed) togglePhotoMode();
    }
  });

  // ---- Photo mode --------------------------------------------------
  function setPhotoMode(on) {
    player.photoMode = on;
    if (on) {
      hudEl.classList.add('photo');
      photoBanner.classList.remove('hidden');
      if (controls && !controls.isLocked) {
        try { controls.lock(); } catch (_) { /* user gesture needed */ }
      }
    } else {
      hudEl.classList.remove('photo');
      photoBanner.classList.add('hidden');
    }
  }
  function togglePhotoMode() { setPhotoMode(!player.photoMode); }

  // ---- Per-frame update -------------------------------------------
  function update(playerPos) {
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

    // Live-sync the time slider so it updates as the cycle advances
    timeSlider.value = String(Math.round(dayCycle.t * 1000));
    if ((performance.now() | 0) % 8 === 0) syncTimeLabel();
  }

  return {
    update,
    isPlaying,
    markPlaying,
    activeStationId: () => activeStation ? activeStation.id : null,
    tryInteract,
    togglePhotoMode,
  };
}

function zoneFromPos(p) {
  if (Math.hypot(p.x, p.z) < 14) return 'Plaza';
  if (p.z < -25) return 'About';
  if (p.x >  25) return 'Projects';
  if (p.z >  25) return 'Skills';
  if (p.x < -25) return 'Contact';
  return 'On the Path';
}
