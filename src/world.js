import * as THREE from 'three';

// Builds the static world: sky dome, lights, islands, bridges, decorations,
// water, wind grass, birds. Returns colliders + handles for the day/night
// cycle to drive (sun, hemi, fog, skyMaterial).
export function buildWorld(scene) {
  // --- Sky dome (replaced canvas gradient) -----------------------------
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor:    { value: new THREE.Color('#7fbeff') },
      uBottomColor: { value: new THREE.Color('#cce4ff') },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorld;
      void main() {
        float h = clamp(normalize(vWorld).y, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.0, 1.0, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), skyMaterial);
  scene.add(skyDome);

  // --- Fog -------------------------------------------------------------
  const fog = new THREE.Fog(0xcce4ff, 70, 240);
  scene.fog = fog;

  // --- Lights ----------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xffd5b3, 0x303d6b, 1.0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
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
  const colliders = [];

  // --- Islands ---------------------------------------------------------
  const ISLE_LIST = [
    { cx: 0,   cz: 0,    r: 14, color: 0x6b8e6f }, // plaza
    { cx: 0,   cz: -42,  r: 11, color: 0x7da08a },
    { cx: 42,  cz: 0,    r: 11, color: 0x9c8f6b },
    { cx: 0,   cz: 42,   r: 11, color: 0x8c6f8a },
    { cx: -42, cz: 0,    r: 11, color: 0x6b88a8 },
  ];
  for (const isle of ISLE_LIST) {
    scene.add(makeIsland(isle));
    colliders.push({ type: 'circle', cx: isle.cx, cz: isle.cz, r: isle.r, top: 0 });
  }

  // --- Bridges ---------------------------------------------------------
  addBridge(scene, colliders,   0, -12,   0, -32);
  addBridge(scene, colliders,  12,   0,  32,   0);
  addBridge(scene, colliders,   0,  12,   0,  32);
  addBridge(scene, colliders, -12,   0, -32,   0);

  // --- Welcome arch ---------------------------------------------------
  scene.add(makeArch());

  // --- Decor (trees + rocks) -------------------------------------------
  scatterDecor(scene, ISLE_LIST);

  // --- Wind grass ------------------------------------------------------
  const grass = makeGrass(ISLE_LIST);
  scene.add(grass.mesh);

  // --- Water -----------------------------------------------------------
  const water = makeWater();
  scene.add(water.mesh);

  // --- Birds -----------------------------------------------------------
  const birds = makeBirds();
  scene.add(birds.group);

  // --- Atmospheric particles ------------------------------------------
  const particles = makeParticles();
  scene.add(particles);

  return {
    colliders,
    sun, hemi, fog, skyMaterial,
    isleList: ISLE_LIST,
    update(dt, t) {
      particles.rotation.y += dt * 0.02;
      particles.material.uniforms.uTime.value += dt;
      grass.update(t);
      water.update(t);
      birds.update(dt, t);
    },
  };
}

// ---------------------------------------------------------------------------
// Islands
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

// ---------------------------------------------------------------------------
// Bridges
// ---------------------------------------------------------------------------
function addBridge(scene, colliders, x1, z1, x2, z2) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.4, len),
    new THREE.MeshStandardMaterial({ color: 0x9a7e54, roughness: 0.85 })
  );
  m.position.set((x1 + x2) / 2, -0.2, (z1 + z2) / 2);
  m.lookAt(x2, -0.2, z2);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);

  if (Math.abs(x1 - x2) < 0.001) {
    colliders.push({ type: 'box',
      minX: x1 - 1.6, maxX: x1 + 1.6,
      minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2), top: 0 });
  } else {
    colliders.push({ type: 'box',
      minX: Math.min(x1, x2), maxX: Math.max(x1, x2),
      minZ: z1 - 1.6, maxZ: z1 + 1.6, top: 0 });
  }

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

// ---------------------------------------------------------------------------
// Welcome arch
// ---------------------------------------------------------------------------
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

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.4, 1.0),
    new THREE.MeshStandardMaterial({ color: 0xff9a5a, roughness: 0.6, emissive: 0x4a1a08, emissiveIntensity: 0.4 })
  );
  cap.position.set(0, 5.85, 0);
  cap.castShadow = true;

  group.add(left, right, beam, cap);
  return group;
}

// ---------------------------------------------------------------------------
// Decorative scatter (trees + rocks)
// ---------------------------------------------------------------------------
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
      if (Math.hypot(x, z) < 5) continue;
      const distToCenter = Math.hypot(x - isle.cx, z - isle.cz);
      if (distToCenter < 4 && (isle.cx !== 0 || isle.cz !== 0)) continue;
      const tree = makeTree(trunkMat, leafMats[Math.floor(Math.random() * leafMats.length)]);
      tree.position.set(x, 0, z);
      tree.rotation.y = Math.random() * Math.PI;
      tree.scale.setScalar(0.85 + Math.random() * 0.55);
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

// ---------------------------------------------------------------------------
// Wind-swayed instanced grass
// ---------------------------------------------------------------------------
function makeGrass(islands) {
  // Skip the plaza center (too cluttered with arch + spawn area)
  const positions = [];
  for (const isle of islands) {
    const count = isle.cx === 0 && isle.cz === 0 ? 220 : 180;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * isle.r * 0.92;
      const x = isle.cx + Math.cos(a) * r;
      const z = isle.cz + Math.sin(a) * r;
      // avoid the spawn arch
      if (Math.hypot(x, z) < 4) continue;
      positions.push([x, z]);
    }
  }
  const total = positions.length;

  // Tall, narrow blade with 3 segments for a believable bend
  const blade = new THREE.PlaneGeometry(0.14, 0.65, 1, 3);
  blade.translate(0, 0.325, 0);

  const mat = new THREE.MeshLambertMaterial({
    color: 0x4f7236,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  // onBeforeCompile injects time uniform + vertex sway
  let shaderRef = null;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        uniform float uTime;
      `)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        // height-based bend factor: tip moves, base doesn't
        float k = clamp(position.y / 0.65, 0.0, 1.0);
        k = k * k;
        // Use the instance world position to vary phase across blades
        vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float phase = instWorld.x * 0.3 + instWorld.z * 0.2;
        float sway = sin(uTime * 1.6 + phase) * 0.18
                   + sin(uTime * 0.7 + phase * 1.7) * 0.07;
        transformed.x += sway * k;
        transformed.z += cos(uTime * 1.1 + phase) * 0.05 * k;
      `);
    shaderRef = shader;
  };

  const inst = new THREE.InstancedMesh(blade, mat, total);
  inst.castShadow = false;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < total; i++) {
    dummy.position.set(positions[i][0], 0, positions[i][1]);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.scale.setScalar(0.85 + Math.random() * 0.5);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;

  return {
    mesh: inst,
    update(t) { if (shaderRef) shaderRef.uniforms.uTime.value = t; },
  };
}

// ---------------------------------------------------------------------------
// Animated water (shader plane below the islands)
// ---------------------------------------------------------------------------
function makeWater() {
  const geo = new THREE.PlaneGeometry(700, 700, 100, 100);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:      { value: 0 },
      uColor:     { value: new THREE.Color(0x3a7aa8) },
      uColorDeep: { value: new THREE.Color(0x0a2540) },
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w =
            sin(p.x * 0.06 + uTime * 0.7) * 0.45
          + sin(p.y * 0.05 + uTime * 0.6) * 0.35
          + sin((p.x + p.y) * 0.04 + uTime * 0.4) * 0.55;
        p.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform vec3 uColorDeep;
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      // Cheap hash for sparkle
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        float k = vWave * 0.5 + 0.5;
        vec3 col = mix(uColorDeep, uColor, k);
        // Sparkle
        float s = step(0.985, hash(floor(vUv * 220.0) + floor(uTime * 1.6)));
        col += s * 0.55;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -22;
  return {
    mesh,
    update(t) { mat.uniforms.uTime.value = t; },
  };
}

// ---------------------------------------------------------------------------
// Birds (group of stylized V's circling overhead)
// ---------------------------------------------------------------------------
function makeBirds() {
  const group = new THREE.Group();
  const COUNT = 6;
  const birds = [];

  const wingMat = new THREE.MeshBasicMaterial({ color: 0x202238, side: THREE.DoubleSide });
  // Single wing geo: a triangle
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    0, 0, 0,
    1, 0, 0.3,
    0.5, 0, 0.7,
  ]), 3));
  wingGeo.setIndex([0, 1, 2]);
  wingGeo.computeVertexNormals();

  for (let i = 0; i < COUNT; i++) {
    const b = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, wingMat);
    const right = new THREE.Mesh(wingGeo, wingMat);
    right.scale.x = -1;
    b.add(left, right);
    b.scale.setScalar(2.4);
    b.userData = {
      radius: 32 + i * 6,
      speed: 0.15 + i * 0.025,
      phase: Math.random() * Math.PI * 2,
      flapPhase: Math.random() * Math.PI * 2,
      height: 26 + Math.random() * 10,
      left, right,
    };
    group.add(b);
    birds.push(b);
  }

  return {
    group,
    update(dt, t) {
      for (const b of birds) {
        const u = b.userData;
        const a = u.phase + t * u.speed;
        const x = Math.cos(a) * u.radius;
        const z = Math.sin(a) * u.radius;
        b.position.set(x, u.height, z);
        // face flight direction (tangent of circle)
        b.rotation.y = -a + Math.PI / 2;
        // Wing flap
        const flap = Math.sin(t * 8 + u.flapPhase) * 0.6;
        u.left.rotation.z = flap;
        u.right.rotation.z = -flap;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Atmospheric particles (warm dust drifting around)
// ---------------------------------------------------------------------------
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
        vAlpha = 0.5;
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
