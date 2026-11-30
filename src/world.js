import * as THREE from 'three';

export const GROUND_Y = 0.59;

const materials = new Map();
const random = (() => {
  let seed = 71239;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
})();

function material(color, options = {}) {
  const key = `${color}-${JSON.stringify(options)}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness: 0.86,
      metalness: 0,
      flatShading: true,
      ...options,
    }));
  }
  return materials.get(key);
}

function makeMesh(geometry, meshMaterial, parent, position = [0, 0, 0], scale = [1, 1, 1]) {
  const object = new THREE.Mesh(geometry, meshMaterial);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  if (parent) parent.add(object);
  return object;
}

function addInteractive(group, interaction, collection) {
  group.traverse((child) => {
    if (child.isMesh) child.userData.interaction = interaction;
  });
  collection.push(group);
}

function createPath(parent, points, width, color) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, GROUND_Y + 0.016, z)));
  const vertices = [];
  const indices = [];
  const segments = 90;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).multiplyScalar(width * (0.88 + Math.sin(t * 25) * 0.06));
    vertices.push(point.x + side.x, point.y, point.z + side.z, point.x - side.x, point.y, point.z - side.z);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const path = makeMesh(geometry, material(color, { side: THREE.DoubleSide }), parent);
  path.castShadow = false;
  return path;
}

function createTextPlane(text, width, height, colors = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = colors.background || '#f4e8c9';
  context.fillRect(0, 0, 512, 256);
  context.strokeStyle = colors.color || '#2c4937';
  context.lineWidth = 7;
  context.strokeRect(14, 14, 484, 228);
  context.fillStyle = colors.color || '#2c4937';
  context.font = 'bold 90px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 135);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }));
  plane.castShadow = true;
  return plane;
}

function createTree(parent, x, z, size = 1, color = '#769454', pine = false) {
  const group = new THREE.Group();
  group.position.set(x, GROUND_Y, z);
  group.rotation.y = random() * Math.PI;
  parent.add(group);
  makeMesh(new THREE.CylinderGeometry(0.14, 0.23, 1.9, 7), material('#8a6847'), group, [0, 0.9, 0]);
  if (pine) {
    makeMesh(new THREE.ConeGeometry(1.1, 2.6, 7), material(color), group, [0, 2.2, 0]);
    makeMesh(new THREE.ConeGeometry(0.85, 2.1, 7), material(color), group, [0, 3.25, 0]);
  } else {
    makeMesh(new THREE.IcosahedronGeometry(1.18, 1), material(color), group, [0, 2.4, 0], [1, 1.15, 1]);
    makeMesh(new THREE.IcosahedronGeometry(0.87, 1), material(color), group, [0.72, 2.28, 0.1]);
    makeMesh(new THREE.IcosahedronGeometry(0.8, 1), material(color), group, [-0.58, 2.45, 0.26]);
  }
  group.scale.setScalar(size);
  return group;
}

function createBush(parent, x, z, scale = 1, color = '#8da569') {
  const group = new THREE.Group();
  group.position.set(x, GROUND_Y + 0.3 * scale, z);
  parent.add(group);
  makeMesh(new THREE.IcosahedronGeometry(0.5, 1), material(color), group, [0, 0, 0], [1.3 * scale, 0.8 * scale, scale]);
  makeMesh(new THREE.IcosahedronGeometry(0.36, 1), material(color), group, [0.45 * scale, -0.03, 0.1], [scale, scale, scale]);
}

function createFence(parent, start, end, count = 6) {
  const wood = material('#e5d7ae');
  const from = new THREE.Vector3(start[0], GROUND_Y, start[1]);
  const to = new THREE.Vector3(end[0], GROUND_Y, end[1]);
  const delta = to.clone().sub(from);
  const length = delta.length();
  const yaw = Math.atan2(delta.x, delta.z);
  for (let i = 0; i <= count; i += 1) {
    const position = from.clone().lerp(to, i / count);
    const post = makeMesh(new THREE.BoxGeometry(0.15, 1.15, 0.15), wood, parent, [position.x, GROUND_Y + 0.52, position.z]);
    post.rotation.y = yaw;
    makeMesh(new THREE.ConeGeometry(0.13, 0.18, 4), wood, parent, [position.x, GROUND_Y + 1.16, position.z]).rotation.y = Math.PI / 4;
  }
  for (const height of [0.42, 0.83]) {
    const midpoint = from.clone().lerp(to, 0.5);
    const rail = makeMesh(new THREE.BoxGeometry(0.12, 0.12, length), wood, parent, [midpoint.x, GROUND_Y + height, midpoint.z]);
    rail.rotation.y = yaw;
  }
}

function createRoof(parent, width, depth, height, y, color) {
  const w = width / 2;
  const d = depth / 2;
  const vertices = new Float32Array([
    -w, 0, d, w, 0, d, 0, height, d,
    w, 0, -d, -w, 0, -d, 0, height, -d,
    -w, 0, -d, -w, 0, d, 0, height, d,
    -w, 0, -d, 0, height, d, 0, height, -d,
    w, 0, d, w, 0, -d, 0, height, -d,
    w, 0, d, 0, height, -d, 0, height, d,
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return makeMesh(geometry, material(color, { side: THREE.DoubleSide }), parent, [0, y, 0]);
}

function createCottage(parent, interactives) {
  const cottage = new THREE.Group();
  cottage.position.set(-4.5, GROUND_Y, -4.7);
  cottage.rotation.y = 0.13;
  parent.add(cottage);
  makeMesh(new THREE.BoxGeometry(3.15, 2.35, 2.75), material('#e8c981'), cottage, [0, 1.17, 0]);
  createRoof(cottage, 3.8, 3.25, 1.35, 2.32, '#52694c');
  makeMesh(new THREE.BoxGeometry(0.8, 1.48, 0.09), material('#51684c'), cottage, [0, 0.75, 1.42]);
  makeMesh(new THREE.SphereGeometry(0.055, 8, 6), material('#e7a452'), cottage, [0.25, 0.78, 1.49]);
  for (const x of [-1.02, 1.02]) {
    makeMesh(new THREE.BoxGeometry(0.66, 0.76, 0.08), material('#f6efd7'), cottage, [x, 1.35, 1.43]);
    makeMesh(new THREE.BoxGeometry(0.51, 0.61, 0.09), material('#8bb9b0', { roughness: 0.3 }), cottage, [x, 1.35, 1.48]);
    makeMesh(new THREE.BoxGeometry(0.05, 0.65, 0.04), material('#f6efd7'), cottage, [x, 1.35, 1.54]);
    makeMesh(new THREE.BoxGeometry(0.55, 0.05, 0.04), material('#f6efd7'), cottage, [x, 1.35, 1.54]);
  }
  makeMesh(new THREE.BoxGeometry(0.45, 1.05, 0.5), material('#b57b58'), cottage, [0.95, 3.04, -0.35]);
  const label = createTextPlane('HONK INN', 1.3, 0.48);
  label.position.set(0, 2.02, 1.49);
  cottage.add(label);
  addInteractive(cottage, { type: 'place', name: 'Honk Inn', message: 'Honk Inn. Checkout is whenever Gerald says so.' }, interactives);
}

function createPond(parent, interactives, animated) {
  const pond = new THREE.Group();
  pond.position.set(4.35, GROUND_Y + 0.026, -2.6);
  parent.add(pond);
  const shore = makeMesh(new THREE.CircleGeometry(1, 64), material('#d7c99e'), pond, [0, 0, 0], [3.5, 2.55, 1]);
  shore.rotation.x = -Math.PI / 2;
  shore.castShadow = false;
  const water = makeMesh(new THREE.CircleGeometry(1, 64), material('#70b8ae', { roughness: 0.27, metalness: 0.05 }), pond, [0, 0.025, 0], [3.18, 2.25, 1]);
  water.rotation.x = -Math.PI / 2;
  water.castShadow = false;
  water.userData.interaction = { type: 'pond', name: 'Wobbly Pond', message: 'The pond is 90% water, 10% goose opinions.' };
  interactives.push(water);

  for (let i = 0; i < 3; i += 1) {
    const ring = makeMesh(new THREE.RingGeometry(0.32, 0.35, 40), new THREE.MeshBasicMaterial({ color: '#d5ede0', transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false }), pond, [-0.7 + i * 0.8, 0.045 + i * 0.002, 0.2 - i * 0.3], [1, 0.65, 1]);
    ring.rotation.x = -Math.PI / 2;
    ring.castShadow = false;
    animated.ripples.push({ mesh: ring, phase: i * 2.1 });
  }

  const lilyPositions = [[-1.35, 0.6], [0.55, -0.8], [1.4, 0.35], [-0.2, 0.9]];
  lilyPositions.forEach(([x, z], index) => {
    const pad = makeMesh(new THREE.CircleGeometry(0.3 + index * 0.025, 16, 0.18, Math.PI * 1.84), material('#68945b', { side: THREE.DoubleSide }), pond, [x, 0.065, z]);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = index * 1.7;
    if (index === 1) {
      for (let p = 0; p < 6; p += 1) {
        const petal = makeMesh(new THREE.SphereGeometry(0.085, 6, 4), material('#f4c4b8'), pond, [x + Math.cos(p * Math.PI / 3) * 0.08, 0.13, z + Math.sin(p * Math.PI / 3) * 0.08], [1, 0.45, 1]);
        petal.castShadow = false;
      }
      makeMesh(new THREE.SphereGeometry(0.06, 7, 5), material('#e6af55'), pond, [x, 0.15, z]);
    }
  });

  const reedMaterial = material('#72844c');
  const cattailMaterial = material('#76573d');
  for (let i = 0; i < 20; i += 1) {
    const angle = (i / 20) * Math.PI * 2;
    if (angle > 3.4 && angle < 5.1) continue;
    const x = Math.cos(angle) * (3.15 + random() * 0.25);
    const z = Math.sin(angle) * (2.22 + random() * 0.18);
    const height = 0.55 + random() * 0.55;
    const reed = makeMesh(new THREE.CylinderGeometry(0.018, 0.027, height, 5), reedMaterial, pond, [x, height / 2, z]);
    reed.rotation.z = (random() - 0.5) * 0.16;
    if (i % 2 === 0) makeMesh(new THREE.CapsuleGeometry(0.055, 0.18, 3, 6), cattailMaterial, pond, [x, height + 0.05, z]);
  }

  const dock = new THREE.Group();
  dock.position.set(1.65, GROUND_Y + 0.13, -0.45);
  dock.rotation.y = -0.15;
  parent.add(dock);
  for (let i = 0; i < 6; i += 1) {
    makeMesh(new THREE.BoxGeometry(1.65, 0.13, 0.31), material(i % 2 ? '#b78c59' : '#c69c68'), dock, [0, 0, -i * 0.32]);
  }
  for (const x of [-0.64, 0.64]) {
    for (const z of [0, -1.6]) makeMesh(new THREE.CylinderGeometry(0.075, 0.09, 0.8, 7), material('#886745'), dock, [x, -0.2, z]);
  }
  addInteractive(dock, { type: 'place', name: 'The Diving Board', message: 'No diving. No running. Honking encouraged.' }, interactives);
}

function createPicnic(parent, interactives, chaosProps) {
  const picnic = new THREE.Group();
  picnic.position.set(-4.7, GROUND_Y + 0.025, 0.2);
  picnic.rotation.y = -0.18;
  parent.add(picnic);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < 8; x += 1) {
    for (let y = 0; y < 8; y += 1) {
      ctx.fillStyle = (x + y) % 2 ? '#f5e9ce' : '#cf7b61';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const blanketTexture = new THREE.CanvasTexture(canvas);
  blanketTexture.colorSpace = THREE.SRGBColorSpace;
  const blanket = makeMesh(new THREE.PlaneGeometry(2.8, 2.35), new THREE.MeshStandardMaterial({ map: blanketTexture, roughness: 1, side: THREE.DoubleSide }), picnic, [-0.8, 0.012, 0.5]);
  blanket.rotation.x = -Math.PI / 2;
  blanket.rotation.z = 0.18;
  blanket.castShadow = false;

  const wood = material('#a77649');
  for (let i = 0; i < 5; i += 1) {
    makeMesh(new THREE.BoxGeometry(0.32, 0.13, 2.1), wood, picnic, [-0.64 + i * 0.32, 1.02, -0.35]);
  }
  for (const x of [-0.9, 0.9]) {
    makeMesh(new THREE.BoxGeometry(0.38, 0.14, 2.15), wood, picnic, [x, 0.57, -0.35]);
  }
  for (const z of [-1.02, 0.32]) {
    for (const x of [-0.48, 0.48]) {
      const leg = makeMesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), wood, picnic, [x, 0.5, z]);
      leg.rotation.z = x * 0.48;
    }
  }
  addInteractive(picnic, { type: 'place', name: 'Picnic Point', message: 'The sandwiches were here a second ago. Suspicious.' }, interactives);

  const basket = new THREE.Group();
  basket.position.set(-5.9, GROUND_Y, 1.8);
  parent.add(basket);
  makeMesh(new THREE.BoxGeometry(0.78, 0.53, 0.58), material('#c49352'), basket, [0, 0.29, 0]);
  for (let i = 0; i < 4; i += 1) makeMesh(new THREE.BoxGeometry(0.82, 0.035, 0.6), material('#e0b875'), basket, [0, 0.12 + i * 0.12, 0]);
  const handle = makeMesh(new THREE.TorusGeometry(0.32, 0.035, 6, 16, Math.PI), material('#a87540'), basket, [0, 0.54, 0]);
  handle.rotation.x = 0;
  registerChaosProp(basket, 'Picnic basket', 'Gerald has confiscated the picnic basket.', chaosProps, interactives);

  const sandwich = new THREE.Group();
  sandwich.position.set(-4.6, GROUND_Y + 1.15, -0.2);
  parent.add(sandwich);
  makeMesh(new THREE.ConeGeometry(0.28, 0.16, 3), material('#f3df9f'), sandwich, [0, 0, 0]).rotation.x = Math.PI;
  makeMesh(new THREE.ConeGeometry(0.25, 0.06, 3), material('#789556'), sandwich, [0, -0.08, 0]).rotation.x = Math.PI;
  registerChaosProp(sandwich, 'Sandwich', 'A sandwich has mysteriously vanished.', chaosProps, interactives);
}

function registerChaosProp(group, name, message, chaosProps, interactives) {
  group.userData.initialPosition = group.position.clone();
  group.userData.initialRotation = group.rotation.clone();
  group.userData.name = name;
  group.userData.message = message;
  group.userData.toppled = false;
  group.userData.kickTime = 0;
  chaosProps.push(group);
  addInteractive(group, { type: 'prop', name, message, prop: group }, interactives);
}

function createCone(parent, x, z, rotation, chaosProps, interactives) {
  const cone = new THREE.Group();
  cone.position.set(x, GROUND_Y, z);
  cone.rotation.y = rotation;
  parent.add(cone);
  makeMesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), material('#bd6e39'), cone, [0, 0.04, 0]);
  makeMesh(new THREE.ConeGeometry(0.25, 0.85, 12), material('#e98d45'), cone, [0, 0.48, 0]);
  makeMesh(new THREE.CylinderGeometry(0.18, 0.21, 0.14, 12), material('#f8edd4'), cone, [0, 0.42, 0]);
  registerChaosProp(cone, 'Traffic cone', 'Gerald has dealt with the illegal traffic cone.', chaosProps, interactives);
}

function createHayBale(parent, x, z, chaosProps, interactives) {
  const bale = new THREE.Group();
  bale.position.set(x, GROUND_Y + 0.48, z);
  bale.rotation.z = Math.PI / 2;
  parent.add(bale);
  makeMesh(new THREE.CylinderGeometry(0.48, 0.48, 0.85, 14), material('#d5ad55'), bale);
  for (const y of [-0.25, 0.25]) makeMesh(new THREE.TorusGeometry(0.485, 0.022, 5, 20), material('#a88944'), bale, [0, y, 0]).rotation.x = Math.PI / 2;
  registerChaosProp(bale, 'Hay bale', 'The hay bale has been aggressively rearranged.', chaosProps, interactives);
}

function createBucket(parent, chaosProps, interactives) {
  const bucket = new THREE.Group();
  bucket.position.set(1.15, GROUND_Y, 1.75);
  parent.add(bucket);
  makeMesh(new THREE.CylinderGeometry(0.34, 0.27, 0.55, 14, 1, true), material('#86a8a0', { side: THREE.DoubleSide }), bucket, [0, 0.29, 0]);
  makeMesh(new THREE.CircleGeometry(0.27, 14), material('#6f928b', { side: THREE.DoubleSide }), bucket, [0, 0.025, 0]).rotation.x = -Math.PI / 2;
  const handle = makeMesh(new THREE.TorusGeometry(0.34, 0.025, 5, 20, Math.PI), material('#536e66'), bucket, [0, 0.55, 0]);
  handle.rotation.x = 0;
  registerChaosProp(bucket, 'Bucket', 'The bucket has been honked into next week.', chaosProps, interactives);
}

function createSign(parent, interactives, chaosProps) {
  const sign = new THREE.Group();
  sign.position.set(-0.9, GROUND_Y, 4.75);
  sign.rotation.y = -0.12;
  parent.add(sign);
  makeMesh(new THREE.BoxGeometry(0.16, 1.65, 0.16), material('#886b48'), sign, [0, 0.78, 0]);
  makeMesh(new THREE.BoxGeometry(1.95, 0.72, 0.13), material('#f0dfb4'), sign, [0, 1.45, 0]);
  const label = createTextPlane('HONK →', 1.78, 0.57);
  label.position.set(0, 1.45, 0.075);
  sign.add(label);
  registerChaosProp(sign, 'Honk sign', 'Gerald agrees with this sign. Violently.', chaosProps, interactives);
}

function createPinwheel(parent, x, z, animated) {
  const group = new THREE.Group();
  group.position.set(x, GROUND_Y, z);
  parent.add(group);
  makeMesh(new THREE.CylinderGeometry(0.025, 0.035, 1.5, 6), material('#e7dbc0'), group, [0, 0.75, 0]);
  const wheel = new THREE.Group();
  wheel.position.set(0, 1.48, 0.05);
  group.add(wheel);
  const colors = ['#e98d45', '#f1c45d', '#77a89b', '#f1e6c8'];
  for (let i = 0; i < 4; i += 1) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.5, 0.08);
    shape.lineTo(0.15, 0.48);
    shape.closePath();
    const blade = makeMesh(new THREE.ShapeGeometry(shape), material(colors[i], { side: THREE.DoubleSide }), wheel);
    blade.rotation.z = i * Math.PI / 2;
  }
  makeMesh(new THREE.SphereGeometry(0.075, 8, 6), material('#8a6745'), wheel, [0, 0, 0.04]);
  animated.pinwheels.push(wheel);
}

function createButterfly(parent, index, animated) {
  const butterfly = new THREE.Group();
  parent.add(butterfly);
  const wingGeometry = new THREE.CircleGeometry(0.13, 3);
  const wingMaterial = material(index % 2 ? '#e9a25f' : '#f0d278', { side: THREE.DoubleSide });
  const left = makeMesh(wingGeometry, wingMaterial, butterfly, [-0.09, 0, 0]);
  const right = makeMesh(wingGeometry, wingMaterial, butterfly, [0.09, 0, 0]);
  left.rotation.y = 0.4;
  right.rotation.y = -0.4;
  animated.butterflies.push({ group: butterfly, left, right, phase: index * 2.4, radius: 2.4 + index * 0.5 });
}

function createGrassAndFlowers(parent) {
  const grassGeometry = new THREE.ConeGeometry(0.055, 0.35, 3);
  const grass = new THREE.InstancedMesh(grassGeometry, material('#78975b'), 210);
  const dummy = new THREE.Object3D();
  let placed = 0;
  while (placed < 210) {
    const angle = random() * Math.PI * 2;
    const radius = 3 + Math.sqrt(random()) * 7;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const pondDistance = ((x - 4.35) / 3.7) ** 2 + ((z + 2.6) / 2.8) ** 2;
    if (pondDistance < 1 || (x < -2.7 && x > -6.4 && z < -3 && z > -6.4)) continue;
    dummy.position.set(x, GROUND_Y + 0.14, z);
    dummy.rotation.set((random() - 0.5) * 0.2, random() * Math.PI, (random() - 0.5) * 0.22);
    dummy.scale.setScalar(0.7 + random() * 0.75);
    dummy.updateMatrix();
    grass.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  grass.castShadow = true;
  grass.receiveShadow = true;
  parent.add(grass);

  const petalGeometry = new THREE.SphereGeometry(0.07, 5, 4);
  const flowerColors = ['#f4e7b0', '#f1eee0', '#dca18b', '#e8c365'];
  const patches = [[-7, 2.2], [-2.6, 5.5], [3.8, 5.5], [7.6, 1.2], [-1.5, -4.6]];
  patches.forEach(([cx, cz], patchIndex) => {
    for (let i = 0; i < 8; i += 1) {
      const x = cx + (random() - 0.5) * 1.5;
      const z = cz + (random() - 0.5) * 1.4;
      const height = 0.25 + random() * 0.23;
      makeMesh(new THREE.CylinderGeometry(0.012, 0.017, height, 4), material('#64804d'), parent, [x, GROUND_Y + height / 2, z]);
      const flower = new THREE.Group();
      flower.position.set(x, GROUND_Y + height, z);
      parent.add(flower);
      for (let p = 0; p < 5; p += 1) {
        makeMesh(petalGeometry, material(flowerColors[patchIndex % flowerColors.length]), flower, [Math.cos(p * Math.PI * 0.4) * 0.08, 0, Math.sin(p * Math.PI * 0.4) * 0.08], [1, 0.55, 1]);
      }
      makeMesh(new THREE.SphereGeometry(0.045, 6, 4), material('#d9a94b'), flower, [0, 0.025, 0]);
    }
  });
}

export function createWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const interactives = [];
  const chaosProps = [];
  const animated = { ripples: [], pinwheels: [], butterflies: [] };

  const shadow = makeMesh(new THREE.CircleGeometry(11.2, 64), new THREE.ShadowMaterial({ color: '#516044', opacity: 0.13 }), world, [0, -0.91, 0]);
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;

  makeMesh(new THREE.CylinderGeometry(10.35, 9.85, 0.9, 64), material('#b5a073'), world, [0, -0.42, 0]);
  makeMesh(new THREE.CylinderGeometry(10.52, 10.35, 0.28, 64), material('#d0c18f'), world, [0, -0.03, 0]);
  const ground = makeMesh(new THREE.CylinderGeometry(10.6, 10.48, 0.65, 64), material('#a8ba78'), world, [0, 0.265, 0]);
  ground.userData.interaction = { type: 'ground' };
  interactives.push(ground);

  const patches = [[-5.5, 3.8, 3.4, 2.1, '#9fb271'], [1.5, 5.9, 4.3, 2.4, '#b2c285'], [5.9, -5.6, 2.8, 1.7, '#9fb272'], [-1.6, -5.5, 3.5, 2.2, '#b0bf80']];
  patches.forEach(([x, z, sx, sz, color]) => {
    const patch = makeMesh(new THREE.CircleGeometry(1, 32), material(color), world, [x, GROUND_Y + 0.006, z], [sx, sz, 1]);
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = random() * Math.PI;
    patch.castShadow = false;
  });

  const mainPath = createPath(world, [[-10, 1.8], [-7.5, 1], [-5.4, 2.1], [-2.4, 1.5], [0.3, 2.9], [3.1, 3.3], [6.2, 4.5], [9.3, 4]], 0.65, '#dccba0');
  const cottagePath = createPath(world, [[-4.2, 1.7], [-3.6, -0.2], [-3.9, -2.2], [-4.5, -3.6]], 0.49, '#dccba0');
  const pondPath = createPath(world, [[0.2, 2.7], [0.9, 1.4], [1.45, 0.4], [1.7, -0.5]], 0.43, '#dccba0');
  interactives.push(mainPath, cottagePath, pondPath);
  [mainPath, cottagePath, pondPath].forEach((path) => { path.userData.interaction = { type: 'ground' }; });

  createPond(world, interactives, animated);
  createCottage(world, interactives);
  createPicnic(world, interactives, chaosProps);
  createSign(world, interactives, chaosProps);
  createBucket(world, chaosProps, interactives);
  createCone(world, 0.1, 3.6, 0.2, chaosProps, interactives);
  createCone(world, 0.9, 4.05, -0.25, chaosProps, interactives);
  createCone(world, 2, 4.15, 0.1, chaosProps, interactives);
  createHayBale(world, -7.1, 3.55, chaosProps, interactives);
  createHayBale(world, -6.5, 4.35, chaosProps, interactives);

  createFence(world, [-8.3, -4.2], [-6.8, -6.8], 3);
  createFence(world, [-6.8, -6.8], [-2.3, -7.6], 6);
  createFence(world, [-8.8, 4.7], [-5.9, 6.8], 4);
  createFence(world, [6.6, 5.7], [8.7, 3.5], 4);

  const treeData = [
    [-8.4, -3.4, 1.1, '#718b53', false], [-8.7, -0.5, 0.9, '#8da667', false],
    [-8.1, 5.1, 1.0, '#789357', false], [-6.3, 6.9, 1.15, '#88a262', true],
    [-3.9, 7.7, 0.92, '#7d9958', false], [-1.2, 8.1, 1.1, '#91a869', false],
    [1.6, 7.8, 1.05, '#7b9658', true], [4.1, 7.1, 0.86, '#90a768', false],
    [7.1, 5.3, 1.12, '#789456', false], [8.7, 2.1, 0.92, '#8fa668', true],
    [8.6, -1.4, 1.06, '#769153', false], [7.4, -5.1, 1.1, '#8da364', false],
    [4.8, -7.4, 0.96, '#6f8a50', true], [1.7, -8.3, 1.12, '#89a060', false],
    [-1, -7.8, 0.84, '#789355', true], [-7.3, -6.1, 0.8, '#91a668', false],
    [-1.9, 4.4, 0.75, '#829e5f', false], [-1.8, -3.6, 0.75, '#8da367', true],
    [5.9, 1.8, 0.78, '#91aa68', false],
  ];
  treeData.forEach((data) => createTree(world, ...data));

  [[-6.8, -2.4], [-6.6, 5.6], [-3.1, 7.6], [5.4, 6.2], [8.4, 0.2], [6.1, -6.4], [-1.7, -6.7], [-8.7, 2.8], [-2.8, -3.8], [5.8, 2.8]].forEach(([x, z], i) => createBush(world, x, z, 0.8 + random() * 0.5, i % 2 ? '#91a96c' : '#7e9a5e'));

  for (let i = 0; i < 25; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 8.5 + random() * 1.4;
    const rock = makeMesh(new THREE.DodecahedronGeometry(0.18 + random() * 0.22, 0), material(i % 2 ? '#b9b598' : '#c8c1a2'), world, [Math.cos(angle) * radius, GROUND_Y + 0.1, Math.sin(angle) * radius], [1.4, 0.75, 1]);
    rock.rotation.set(random(), random(), random());
  }

  createGrassAndFlowers(world);
  createPinwheel(world, -6.7, 1.8, animated);
  createPinwheel(world, 5.8, 4.4, animated);
  for (let i = 0; i < 4; i += 1) createButterfly(world, i, animated);

  const beachBall = new THREE.Group();
  beachBall.position.set(5.8, GROUND_Y + 0.38, 0.1);
  world.add(beachBall);
  makeMesh(new THREE.SphereGeometry(0.38, 12, 8), material('#f0d998'), beachBall);
  makeMesh(new THREE.TorusGeometry(0.29, 0.095, 6, 16), material('#d87d5e'), beachBall).rotation.x = Math.PI / 2;
  registerChaosProp(beachBall, 'Beach ball', 'The beach ball is seeking a less chaotic island.', chaosProps, interactives);

  const roamPoints = [
    { x: -0.3, z: 3.15, activity: 'Eyeing the traffic cones', message: 'Traffic laws are more like suggestions.' },
    { x: -4.1, z: 2.15, activity: 'Inspecting the picnic', message: 'Gerald is conducting a sandwich inspection.' },
    { x: -0.7, z: 3.65, activity: 'Reading the sign', message: 'The sign said HONK. Gerald obliged.' },
    { x: 1.1, z: 2.65, activity: 'Kicking the bucket', message: 'Gerald has literally kicked the bucket.' },
    { x: -6.1, z: 3.25, activity: 'Rearranging the hay', message: 'Interior design, but make it goose.' },
    { x: 0.75, z: -0.15, activity: 'Supervising the pond', message: 'Everything is pond under control.' },
    { x: -3.3, z: -2.5, activity: 'Checking on Honk Inn', message: 'The inn has received one star. Too quiet.' },
    { x: 3.7, z: 4.25, activity: 'Practicing his power walk', message: 'Big waddle energy detected.' },
    { x: 5.1, z: 0.8, activity: 'Chasing a beach ball', message: 'The beach ball started it. Probably.' },
  ];

  function knockProp(prop, force = 1) {
    if (!prop) return;
    prop.userData.toppled = true;
    prop.userData.kickTime = 0.65;
    prop.userData.kickDirection = random() > 0.5 ? 1 : -1;
    prop.userData.force = force;
  }

  function nearestProp(position, radius = 2.4) {
    let nearest = null;
    let distance = radius;
    chaosProps.forEach((prop) => {
      const current = prop.getWorldPosition(new THREE.Vector3()).distanceTo(position);
      if (current < distance) {
        distance = current;
        nearest = prop;
      }
    });
    return nearest;
  }

  function resetProps() {
    chaosProps.forEach((prop) => {
      prop.position.copy(prop.userData.initialPosition);
      prop.rotation.copy(prop.userData.initialRotation);
      prop.userData.toppled = false;
      prop.userData.kickTime = 0;
    });
  }

  function update(delta, elapsed) {
    animated.ripples.forEach(({ mesh, phase }) => {
      const cycle = (elapsed * 0.35 + phase) % 1;
      mesh.scale.setScalar(0.6 + cycle * 2.4);
      mesh.scale.y *= 0.65;
      mesh.material.opacity = (1 - cycle) * 0.42;
    });
    animated.pinwheels.forEach((wheel, index) => { wheel.rotation.z -= delta * (1.1 + index * 0.3); });
    animated.butterflies.forEach(({ group, left, right, phase, radius }, index) => {
      const time = elapsed * (0.35 + index * 0.025) + phase;
      group.position.set(Math.cos(time) * radius - 1, GROUND_Y + 1.2 + Math.sin(time * 2.3) * 0.45, Math.sin(time) * radius + 1.5);
      group.rotation.y = -time;
      left.rotation.y = Math.sin(elapsed * 13 + phase) * 0.8;
      right.rotation.y = -Math.sin(elapsed * 13 + phase) * 0.8;
    });
    chaosProps.forEach((prop) => {
      if (prop.userData.kickTime > 0) {
        prop.userData.kickTime = Math.max(0, prop.userData.kickTime - delta);
        const progress = 1 - prop.userData.kickTime / 0.65;
        prop.position.y = prop.userData.initialPosition.y + Math.sin(progress * Math.PI) * 0.35 * prop.userData.force;
      } else {
        prop.position.y = THREE.MathUtils.damp(prop.position.y, prop.userData.initialPosition.y, 8, delta);
      }
      const targetTilt = prop.userData.toppled ? prop.userData.kickDirection * 1.05 : prop.userData.initialRotation.z;
      prop.rotation.z = THREE.MathUtils.damp(prop.rotation.z, targetTilt, 5, delta);
    });
  }

  return { world, ground, interactives, chaosProps, roamPoints, knockProp, nearestProp, resetProps, update };
}
