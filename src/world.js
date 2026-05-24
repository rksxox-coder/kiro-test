import * as THREE from 'three';

// Builds the static world: sky, lights, islands, bridges, decorations, and
// returns colliders + an update fn for animated bits (particles, etc).
export function buildWorld(scene) {
  // --- Sky / fog --------------------------------------------------------
  scene.background = createGradientTexture('#1d2a4a', '#f6a679');
  scene.fog = new THREE.Fog(0xffb288, 70, 240);

  // --- Lights -----------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffd5b3, 0x303d6b, 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe4b8, 1.45);
  sun.position.set(40, 60, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // --- Colliders --------------------------------------------------------
  // type:'circle' = walkable disc; type:'box' = walkable rectangle.
  // top is the y-coord of the walkable surface.
  const colliders = [];

  // --- Plaza (center, spawn) -------------------------------------------
  scene.add(makeIsland({ cx: 0, cz: 0, r: 14, color: 0x6b8e6f }));
  colliders.push({ type: 'circle', cx: 0, cz: 0, r: 14, top: 0 });

  // --- Satellite islands ------------------------------------------------
  const satellites = [
    { cx:   0, cz: -42, color: 0x7da08a },  // North - About
    { cx:  42, cz:   0, color: 0x9c8f6b },  // East  - Projects
    { cx:   0, cz:  42, color: 0x8c6f8a },  // South - Skills
    { cx: -42, cz:   0, color: 0x6b88a8 },  // West  - Contact
  ];
  for (const s of satellites) {
    scene.add(makeIsland({ cx: s.cx, cz: s.cz, r: 11, color: s.color }));
    colliders.push({ type: 'circle', cx: s.cx, cz: s.cz, r: 11, top: 0 });
  }

  // --- Bridges (axial, plaza -> each satellite) -------------------------
  // Plaza edge sits at r=14, satellite edge at 42-11=31. Bridges run from
  // ~12 to ~32 with a slight overlap so you never fall in the seam.
  addBridge(scene, colliders,   0, -12,   0, -32);
  addBridge(scene, colliders,  12,   0,  32,   0);
  addBridge(scene, colliders,   0,  12,   0,  32);
  addBridge(scene, colliders, -12,   0, -32,   0);

  // --- Welcome arch at spawn -------------------------------------------
  const arch = makeArch();
  arch.position.set(0, 0, 0);
  scene.add(arch);

  // --- Decorations: trees & rocks --------------------------------------
  scatterDecor(scene, [
    { cx: 0,   cz:   0,  r: 14 },
    { cx: 0,   cz: -42,  r: 11 },
    { cx: 42,  cz:   0,  r: 11 },
    { cx: 0,   cz:  42,  r: 11 },
    { cx: -42, cz:   0,  r: 11 },
  ]);

  // --- Atmospheric particles -------------------------------------------
  const particles = makeParticles();
  scene.add(particles);

  return {
    colliders,
    update(dt) {
      particles.rotation.y += dt * 0.02;
      particles.material.uniforms.uTime.value += dt;
    },
  };
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------
function makeIsland({ cx, cz, r, color }) {
  const group = new THREE.Group();

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, 0.5, 32),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true })
  );
  top.position.set(cx, -0.25, cz);
  top.receiveShadow = true;
  top.castShadow = true;
  group.add(top);

  // Rocky underside (cone)
  const under = new THREE.Mesh(
    new THREE.ConeGeometry(r * 0.95, r * 1.6, 8, 1),
    new THREE.MeshStandardMaterial({ color: 0x52443a, roughness: 1, flatShading: true })
  );
  under.position.set(cx, -r * 0.85 - 0.5, cz);
  under.rotation.y = Math.random() * Math.PI;
  under.castShadow = true;
  group.add(under);

  return group;
}

function addBridge(scene, colliders, x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const geo = new THREE.BoxGeometry(3.2, 0.4, len);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a7e54, roughness: 0.85 });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x1 + x2) / 2, -0.2, (z1 + z2) / 2);
  m.lookAt(x2, -0.2, z2);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);

  // Axial collider (only axial bridges are used)
  if (Math.abs(x1 - x2) < 0.001) {
    colliders.push({
      type: 'box',
      minX: x1 - 1.6, maxX: x1 + 1.6,
      minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2),
      top: 0,
    });
  } else {
    colliders.push({
      type: 'box',
      minX: Math.min(x1, x2), maxX: Math.max(x1, x2),
      minZ: z1 - 1.6, maxZ: z1 + 1.6,
      top: 0,
    });
  }

  // Side rails for visual depth
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b5436, roughness: 1 });
  const railGeo = new THREE.BoxGeometry(0.18, 0.6, len);
  for (const dx of [-1.55, 1.55]) {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.copy(m.position);
    r.position.y = 0.2;
    r.quaternion.copy(m.quaternion);
    r.translateX(dx);
    r.castShadow = true;
    scene.add(r);
  }
}

function makeArch() {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xeae0c8, roughness: 0.7, flatShading: true });

  const left = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 0.8), stoneMat);
  left.position.set(-2.5, 2.5, 0);
  left.castShadow = true;
  left.receiveShadow = true;

  const right = left.clone();
  right.position.x = 2.5;

  const beam = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 0.8), stoneMat);
  beam.position.set(0, 5.35, 0);
  beam.castShadow = true;

  // Tiny accent capstone
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.4, 1.0),
    new THREE.MeshStandardMaterial({ color: 0xff9a5a, roughness: 0.6, emissive: 0x4a1a08, emissiveIntensity: 0.2 })
  );
  cap.position.set(0, 5.85, 0);
  cap.castShadow = true;

  group.add(left, right, beam, cap);
  return group;
}

function scatterDecor(scene, islands) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 1 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x4a7a3b, roughness: 1, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x6c8a44, roughness: 1, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xb27a3a, roughness: 1, flatShading: true }),
  ];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e6358, roughness: 1, flatShading: true });

  for (const isle of islands) {
    const treeCount = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < treeCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = isle.r * (0.55 + Math.random() * 0.38);
      const x = isle.cx + Math.cos(angle) * rad;
      const z = isle.cz + Math.sin(angle) * rad;
      // Avoid the spawn arch
      if (Math.hypot(x, z) < 5) continue;
      // Avoid station centers (each satellite has stuff at its center)
      const distToCenter = Math.hypot(x - isle.cx, z - isle.cz);
      if (distToCenter < 4 && (isle.cx !== 0 || isle.cz !== 0)) continue;
      const tree = makeTree(trunkMat, leafMats[Math.floor(Math.random() * leafMats.length)]);
      tree.position.set(x, 0, z);
      tree.rotation.y = Math.random() * Math.PI;
      const s = 0.85 + Math.random() * 0.55;
      tree.scale.setScalar(s);
      scene.add(tree);
    }

    const rockCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < rockCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = isle.r * (0.5 + Math.random() * 0.4);
      const x = isle.cx + Math.cos(angle) * rad;
      const z = isle.cz + Math.sin(angle) * rad;
      if (Math.hypot(x, z) < 5) continue;
      const rock = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.3 + Math.random() * 0.4, 0),
        rockMat
      );
      rock.position.set(x, 0.2, z);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
    }
  }
}

function makeTree(trunkMat, leafMat) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.6, 6), trunkMat);
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.4, 7), leafMat);
  leaves.position.y = 2.4;
  leaves.castShadow = true;
  g.add(trunk, leaves);
  return g;
}

function makeParticles() {
  const count = 450;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 28 + Math.random() * 70;
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3]     = Math.cos(theta) * r;
    positions[i * 3 + 1] = 3 + Math.random() * 35;
    positions[i * 3 + 2] = Math.sin(theta) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.5 + position.x * 0.1) * 0.7;
        p.x += cos(uTime * 0.3 + position.z * 0.07) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 70.0 / -mv.z;
        vAlpha = 0.55;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float a = (1.0 - smoothstep(0.0, 0.5, d)) * vAlpha;
        gl_FragColor = vec4(1.0, 0.85, 0.65, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  return new THREE.Points(geo, mat);
}

function createGradientTexture(topHex, bottomHex) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex);
  g.addColorStop(1, bottomHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
