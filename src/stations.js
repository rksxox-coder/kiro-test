import * as THREE from 'three';
import { PROFILE } from './data.js';

// Builds the four interactive stations + floating sprite labels. Returns
// the list of stations (with renderers used by the modal) and an update fn.
export function createStations(scene) {
  const stations = [];

  // --- About: monolith on the north island -----------------------------
  const monolith = makeMonolith();
  monolith.position.set(0, 0, -42);
  scene.add(monolith);
  scene.add(makeLabel('ABOUT', 0, 7, -42));
  stations.push({
    id: 'about',
    name: 'About',
    position: new THREE.Vector3(0, 0, -42),
    radius: 5.5,
    renderer: renderAbout,
  });

  // --- Projects: ring of crystals on the east island -------------------
  const projGroup = new THREE.Group();
  PROFILE.projects.slice(0, 4).forEach((_, i) => {
    const a = (i / 4) * Math.PI * 2;
    const px = 42 + Math.cos(a) * 4;
    const pz = Math.sin(a) * 4;
    const portal = makePortalStone();
    portal.position.set(px, 0, pz);
    portal.userData.baseY = 1.5;
    portal.userData.phase = i * 1.4;
    projGroup.add(portal);
  });
  scene.add(projGroup);
  scene.add(makeLabel('PROJECTS', 42, 7, 0));
  stations.push({
    id: 'projects',
    name: 'Projects',
    position: new THREE.Vector3(42, 0, 0),
    radius: 6.5,
    renderer: renderProjects,
    _group: projGroup,
  });

  // --- Skills: ring of glowing pillars on the south island -------------
  const skillsGroup = new THREE.Group();
  const ringCount = 8;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2;
    const px = Math.cos(a) * 4;
    const pz = 42 + Math.sin(a) * 4;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 2.6, 6),
      new THREE.MeshStandardMaterial({
        color: 0xb27acb,
        roughness: 0.55,
        emissive: 0x4a2270,
        emissiveIntensity: 0.35,
      })
    );
    pillar.position.set(px, 1.3, pz);
    pillar.castShadow = true;
    skillsGroup.add(pillar);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd9ff, emissive: 0xb27acb, emissiveIntensity: 1.2 })
    );
    cap.position.set(px, 2.7, pz);
    skillsGroup.add(cap);
  }
  scene.add(skillsGroup);
  scene.add(makeLabel('SKILLS', 0, 7, 42));
  stations.push({
    id: 'skills',
    name: 'Skills',
    position: new THREE.Vector3(0, 0, 42),
    radius: 6.5,
    renderer: renderSkills,
    _group: skillsGroup,
  });

  // --- Contact: glowing beacon on the west island ----------------------
  const beacon = makeBeacon();
  beacon.position.set(-42, 0, 0);
  scene.add(beacon);
  scene.add(makeLabel('CONTACT', -42, 7, 0));
  stations.push({
    id: 'contact',
    name: 'Contact',
    position: new THREE.Vector3(-42, 0, 0),
    radius: 5.5,
    renderer: renderContact,
    _beacon: beacon,
  });

  return {
    list: stations,
    update(dt, t) {
      // Crystals bob & spin
      for (const c of projGroup.children) {
        c.rotation.y += dt * 0.6;
        c.children[1].position.y = 1.5 + Math.sin(t * 1.5 + c.userData.phase) * 0.25;
      }
      // Skills ring slowly rotates
      skillsGroup.rotation.y += dt * 0.08;
      // Beacon pulses
      beacon.userData.tick(t);
    },
  };
}

// ---------------------------------------------------------------------------
// Station meshes
// ---------------------------------------------------------------------------
function makeMonolith() {
  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.5, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x6b6055, roughness: 1 })
  );
  base.position.y = 0.25;
  base.receiveShadow = true;
  g.add(base);

  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 4.8, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.85, flatShading: true })
  );
  stone.position.y = 2.9;
  stone.castShadow = true;
  stone.receiveShadow = true;
  g.add(stone);

  // Glowing inset
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 3.0),
    new THREE.MeshStandardMaterial({
      color: 0xff9a5a,
      emissive: 0xff7a3a,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    })
  );
  glow.position.set(0, 2.9, 0.46);
  g.add(glow);

  return g;
}

function makePortalStone() {
  const g = new THREE.Group();

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.85, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b6055, roughness: 1 })
  );
  pedestal.position.y = 0.45;
  pedestal.receiveShadow = true;
  pedestal.castShadow = true;
  g.add(pedestal);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7ad7ff,
      emissive: 0x3aa9ff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    })
  );
  crystal.position.y = 1.5;
  crystal.castShadow = true;
  g.add(crystal);

  return g;
}

function makeBeacon() {
  const g = new THREE.Group();

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.95, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.85, flatShading: true })
  );
  tower.position.y = 2.6;
  tower.castShadow = true;
  g.add(tower);

  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xff9a5a, emissive: 0xff7a3a, emissiveIntensity: 1.4 })
  );
  top.position.y = 5.7;
  g.add(top);

  const light = new THREE.PointLight(0xffa860, 2.2, 32, 1.5);
  light.position.y = 5.7;
  g.add(light);

  g.userData.tick = (t) => {
    const p = 0.85 + Math.sin(t * 2.5) * 0.35;
    light.intensity = 1.6 * p;
    top.material.emissiveIntensity = 0.9 + p * 0.7;
  };

  return g;
}

// ---------------------------------------------------------------------------
// Floating sprite labels
// ---------------------------------------------------------------------------
function makeLabel(text, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 64px ui-sans-serif, system-ui, -apple-system, "Segoe UI"';
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 24;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(7, 1.75, 1);
  s.position.set(x, y, z);
  s.renderOrder = 999;
  return s;
}

// ---------------------------------------------------------------------------
// Modal renderers (HTML strings dropped into #modal-body)
// ---------------------------------------------------------------------------
function renderAbout() {
  return `
    <p class="eyebrow">About</p>
    <h2>${escapeHtml(PROFILE.name)}</h2>
    <p class="accent">${escapeHtml(PROFILE.title)}</p>
    <p>${escapeHtml(PROFILE.about).replace(/\n/g, '<br>')}</p>
  `;
}

function renderProjects() {
  const cards = PROFILE.projects.map(p => `
    <a class="project-card" href="${escapeAttr(p.link)}" target="_blank" rel="noopener">
      <h3>${escapeHtml(p.name)}</h3>
      <p>${escapeHtml(p.summary)}</p>
    </a>
  `).join('');
  return `
    <p class="eyebrow">Projects</p>
    <h2>Selected Work</h2>
    <p>A few things I've built. Click any card to learn more.</p>
    <div class="project-grid">${cards}</div>
  `;
}

function renderSkills() {
  const chips = PROFILE.skills.map(s => `<span class="skill-chip">${escapeHtml(s)}</span>`).join('');
  return `
    <p class="eyebrow">Skills</p>
    <h2>Tools &amp; Techniques</h2>
    <p>The languages, frameworks, and disciplines I work with.</p>
    <div class="skill-grid">${chips}</div>
  `;
}

function renderContact() {
  const rows = PROFILE.contact.map(c => `
    <a href="${escapeAttr(c.href)}" target="_blank" rel="noopener">
      <span>${escapeHtml(c.label)}</span><span>${escapeHtml(c.value)}</span>
    </a>
  `).join('');
  return `
    <p class="eyebrow">Contact</p>
    <h2>Let's talk.</h2>
    <p>Reach out - I'm open to interesting work and conversations.</p>
    <div class="contact-grid">${rows}</div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}
