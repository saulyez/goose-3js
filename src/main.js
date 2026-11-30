import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld, GROUND_Y } from './world.js';
import { Gerald } from './goose.js';

const container = document.querySelector('#scene');
const activityElement = document.querySelector('#goose-activity');
const chaosValue = document.querySelector('#chaos-value');
const meterFill = document.querySelector('#meter-fill');
const followButton = document.querySelector('#follow-button');
const bubble = document.querySelector('#goose-bubble');
const toast = document.querySelector('#toast');
const locationName = document.querySelector('#location-name');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  document.querySelector('.loading-goose').textContent = 'OH, HONK.';
  document.querySelector('#loading-screen > span').textContent = 'THIS WORLD NEEDS A BROWSER WITH WEBGL ENABLED.';
  document.querySelector('.loading-track').style.display = 'none';
  throw new Error('WebGL is not available in this browser.');
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Goose Grounds interactive 3D world. Drag to orbit, scroll to zoom, and click Gerald to honk.');

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f4f3e8');
scene.fog = new THREE.Fog('#f4f3e8', 48, 90);

const camera = new THREE.OrthographicCamera(-15, 15, 12, -12, 0.1, 150);
camera.position.set(19, 17, 22);
camera.lookAt(0, 0.6, 0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.6, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.55;
controls.panSpeed = 0.75;
controls.zoomSpeed = 0.8;
controls.minZoom = 0.65;
controls.maxZoom = 2.8;
controls.minPolarAngle = 0.38;
controls.maxPolarAngle = Math.PI / 2.15;
controls.enablePan = true;
controls.update();

const hemisphere = new THREE.HemisphereLight('#fff9e8', '#758165', 2.35);
scene.add(hemisphere);
const sunlight = new THREE.DirectionalLight('#fff0d2', 3.2);
sunlight.position.set(-10, 20, 12);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -16;
sunlight.shadow.camera.right = 16;
sunlight.shadow.camera.top = 16;
sunlight.shadow.camera.bottom = -16;
sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 60;
sunlight.shadow.bias = -0.00035;
sunlight.shadow.normalBias = 0.025;
sunlight.shadow.radius = 4;
scene.add(sunlight);
const fillLight = new THREE.DirectionalLight('#d9eee2', 0.55);
fillLight.position.set(12, 8, -10);
scene.add(fillLight);

const world = createWorld(scene);
let following = false;
let desiredZoom = 1;
let navigationTarget = null;
let bubbleUntil = 0;
let toastTimeout;
let chaosLevel = 32;
let meterUpdate = 0;
let soundEnabled = false;
let audioContext;

function setActivity(text) {
  activityElement.textContent = text;
}

function showToast(message, duration = 2400) {
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimeout = setTimeout(() => toast.classList.remove('visible'), duration);
}

function showBubble(message, duration = 1350) {
  bubble.textContent = message;
  bubbleUntil = performance.now() + duration;
  bubble.classList.remove('visible');
  void bubble.offsetWidth;
  bubble.classList.add('visible');
}

function updateChaos(amount) {
  chaosLevel = THREE.MathUtils.clamp(amount, 0, 100);
  const rounded = Math.round(chaosLevel);
  chaosValue.textContent = `${rounded}%`;
  meterFill.style.width = `${rounded}%`;
  if (rounded >= 85) chaosValue.textContent = `${rounded}% !!`;
}

function initAudio() {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === 'suspended') audioContext.resume();
}

function playHonk() {
  if (!soundEnabled || !audioContext) return;
  const now = audioContext.currentTime;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1050, now);
  filter.frequency.exponentialRampToValueAtTime(520, now + 0.42);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.17, now + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.1, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
  filter.connect(gain);
  gain.connect(audioContext.destination);
  const oscillator = audioContext.createOscillator();
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(245, now);
  oscillator.frequency.exponentialRampToValueAtTime(155, now + 0.12);
  oscillator.frequency.exponentialRampToValueAtTime(210, now + 0.26);
  oscillator.frequency.exponentialRampToValueAtTime(120, now + 0.48);
  oscillator.connect(filter);
  oscillator.start(now);
  oscillator.stop(now + 0.5);
  const overtone = audioContext.createOscillator();
  const overtoneGain = audioContext.createGain();
  overtone.type = 'square';
  overtone.frequency.setValueAtTime(490, now);
  overtone.frequency.exponentialRampToValueAtTime(310, now + 0.4);
  overtoneGain.gain.setValueAtTime(0.035, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  overtone.connect(overtoneGain);
  overtoneGain.connect(filter);
  overtone.start(now);
  overtone.stop(now + 0.42);
}

const featherGeometry = new THREE.SphereGeometry(0.09, 6, 4);
const featherMaterial = new THREE.MeshStandardMaterial({ color: '#fffdf2', roughness: 1, flatShading: true });
const feathers = [];
for (let i = 0; i < 18; i += 1) {
  const mesh = new THREE.Mesh(featherGeometry, featherMaterial);
  mesh.scale.set(0.65, 1.8, 0.25);
  mesh.visible = false;
  scene.add(mesh);
  feathers.push({ mesh, velocity: new THREE.Vector3(), life: 0, spin: 0 });
}

function spawnFeathers(count = 6) {
  if (reducedMotion) return;
  let spawned = 0;
  for (const feather of feathers) {
    if (feather.life > 0) continue;
    feather.life = 1.2 + Math.random() * 0.6;
    feather.mesh.visible = true;
    feather.mesh.position.copy(goose.group.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2 + Math.random(), (Math.random() - 0.5) * 0.7));
    feather.velocity.set((Math.random() - 0.5) * 2.4, 1.1 + Math.random() * 1.7, (Math.random() - 0.5) * 2.4);
    feather.spin = (Math.random() - 0.5) * 8;
    spawned += 1;
    if (spawned >= count) break;
  }
}

const goose = new Gerald(scene, world.roamPoints, {
  onActivity: setActivity,
  onArrive(point, isChaos) {
    const prop = world.nearestProp(goose.group.position, 2.5);
    if (prop) {
      world.knockProp(prop, isChaos ? 1.5 : 0.85);
      updateChaos(chaosLevel + (isChaos ? 12 : 5));
      if (isChaos || Math.random() < 0.38) showToast(prop.userData.message);
      if (isChaos) spawnFeathers(4);
    }
    setActivity(point.activity);
    if (Math.random() < 0.32 || isChaos) {
      showBubble(goose.honk());
      playHonk();
    }
  },
});
const clickTargets = [...world.interactives, goose.group];

function honkGoose(withFeathers = true) {
  showBubble(goose.honk());
  playHonk();
  if (withFeathers) spawnFeathers(5);
  updateChaos(chaosLevel + 1.5);
  setActivity(['Asserting his dominance', 'Saying something important', 'Practicing free speech', 'Demanding a snack'][Math.floor(Math.random() * 4)]);
}

function enterWorld() {
  document.body.classList.add('exploring');
}

function setFollowing(value) {
  following = value;
  followButton.setAttribute('aria-pressed', String(value));
  followButton.querySelector('span').textContent = value ? 'Following Gerald' : 'Follow Gerald';
  if (value) {
    enterWorld();
    navigationTarget = null;
    desiredZoom = 1.45;
    locationName.textContent = "GERALD'S PERSONAL SPACE";
    showToast('Goose cam engaged. Try to keep up.');
  } else {
    desiredZoom = 1;
  }
}

function causeChaos() {
  enterWorld();
  const candidates = world.roamPoints.filter((point) => {
    const prop = world.nearestProp(new THREE.Vector3(point.x, GROUND_Y, point.z), 2.5);
    return prop && !prop.userData.toppled;
  });
  const choices = candidates.length ? candidates : world.roamPoints;
  const target = choices[Math.floor(Math.random() * choices.length)];
  goose.startChaos(target);
  const nearby = world.nearestProp(goose.group.position, 2.2);
  if (nearby) world.knockProp(nearby, 1.5);
  showBubble('HONK HONK!');
  playHonk();
  spawnFeathers(10);
  updateChaos(chaosLevel + 22);
  setActivity('On a very important chaos mission');
  showToast(['Chaos mode activated. What could possibly go wrong?', 'Gerald has chosen violence. Silly, silly violence.', 'All cones are now in immediate danger.'][Math.floor(Math.random() * 3)]);
}

function resetWorld() {
  world.resetProps();
  goose.reset();
  setFollowing(false);
  navigationTarget = new THREE.Vector3(0, 0.6, 0);
  desiredZoom = 1;
  updateChaos(32);
  setActivity('Pretending nothing happened');
  locationName.textContent = 'THE GOOSE GROUNDS';
  showToast('Everything is fine. For now.');
}

function showHome() {
  document.body.classList.remove('exploring');
  setFollowing(false);
  navigationTarget = new THREE.Vector3(0, 0.6, 0);
  desiredZoom = 1;
  locationName.textContent = 'THE GOOSE GROUNDS';
}

document.querySelector('#explore-button').addEventListener('click', () => {
  enterWorld();
  desiredZoom = 1.08;
  showToast('Drag to orbit, scroll to zoom, or click Gerald to honk.', 3400);
});
document.querySelector('#meet-button').addEventListener('click', () => {
  setFollowing(true);
  honkGoose();
});
document.querySelector('#brand-button').addEventListener('click', showHome);
document.querySelector('#world-nav').addEventListener('click', showHome);
followButton.addEventListener('click', () => setFollowing(!following));
document.querySelector('#chaos-button').addEventListener('click', causeChaos);
document.querySelector('#reset-button').addEventListener('click', resetWorld);

document.querySelector('#sound-toggle').addEventListener('click', () => {
  initAudio();
  soundEnabled = !soundEnabled;
  const button = document.querySelector('#sound-toggle');
  button.setAttribute('aria-pressed', String(soundEnabled));
  button.setAttribute('aria-label', soundEnabled ? 'Turn sound off' : 'Turn sound on');
  document.querySelector('#sound-label').textContent = soundEnabled ? 'on' : 'off';
  if (soundEnabled) {
    honkGoose(false);
    showToast('Sound on. Gerald has a lot to say.');
  }
});

const notesModal = document.querySelector('#notes-modal');
const helpModal = document.querySelector('#help-modal');
document.querySelector('#notes-button').addEventListener('click', () => notesModal.showModal());
document.querySelector('#help-button').addEventListener('click', () => helpModal.showModal());
document.querySelectorAll('.modal-close').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
document.querySelectorAll('.modal').forEach((modal) => {
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      const bounds = modal.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) modal.close();
    }
  });
});
document.querySelector('.modal-done').addEventListener('click', () => {
  helpModal.close();
  enterWorld();
});

controls.addEventListener('start', () => {
  navigationTarget = null;
  if (following) setFollowing(false);
  desiredZoom = camera.zoom;
});

const keys = new Set();
window.addEventListener('keydown', (event) => {
  if (notesModal.open || helpModal.open || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault();
    keys.add(key);
    enterWorld();
    setFollowing(false);
    navigationTarget = null;
  }
  if (event.repeat) return;
  if (key === 'f') setFollowing(!following);
  if (key === 'c') causeChaos();
  if (key === 'h') honkGoose();
  if (key === 'r') resetWorld();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerStart = null;
const marker = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 32), new THREE.MeshBasicMaterial({ color: '#e98d45', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
scene.add(marker);
let markerLife = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});
renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) return;
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const intersections = raycaster.intersectObjects(clickTargets, true);
  if (!intersections.length) return;
  let object = intersections[0].object;
  while (object && !object.userData.interaction) object = object.parent;
  if (!object) return;
  const interaction = object.userData.interaction;
  const point = intersections[0].point;
  if (interaction.type === 'goose') {
    honkGoose();
    return;
  }
  if (interaction.type === 'prop') {
    world.knockProp(interaction.prop, 1.25);
    updateChaos(chaosLevel + 8);
    showToast(interaction.message);
    spawnFeathers(3);
    setActivity(`Investigating the ${interaction.name.toLowerCase()}`);
    return;
  }
  if (interaction.type === 'place' || interaction.type === 'pond') {
    showToast(interaction.message);
    if (interaction.type === 'pond') {
      marker.position.copy(point);
      marker.position.y += 0.035;
      marker.visible = true;
      markerLife = 1.2;
    }
    return;
  }
  if (interaction.type === 'ground') {
    enterWorld();
    setFollowing(false);
    const destination = point.clone();
    destination.y = 0.6;
    const radius = Math.hypot(destination.x, destination.z);
    if (radius > 9.5) {
      destination.x *= 9.5 / radius;
      destination.z *= 9.5 / radius;
    }
    navigationTarget = destination;
    desiredZoom = Math.max(camera.zoom, 1.05);
    marker.position.set(point.x, GROUND_Y + 0.07, point.z);
    marker.scale.setScalar(1);
    marker.visible = true;
    markerLife = 1.2;
    if (point.x > 1.5 && point.z < 1.2) locationName.textContent = 'WOBBLY POND';
    else if (point.x < -2 && point.z < -2) locationName.textContent = 'HONK INN';
    else if (point.x < -2) locationName.textContent = 'PICNIC POINT';
    else locationName.textContent = 'THE WILD BIT';
  }
});

function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (!width || !height) return;
  const aspect = width / height;
  const frustum = window.innerWidth < 540 ? 22.5 : 24.5;
  camera.left = -frustum * aspect / 2;
  camera.right = frustum * aspect / 2;
  camera.top = frustum / 2;
  camera.bottom = -frustum / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resize).observe(container);
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const movement = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const projectedGoose = new THREE.Vector3();
let firstFrame = true;

function updateKeyboard(delta) {
  const front = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
  const side = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  if (!front && !side) return;
  forward.copy(controls.target).sub(camera.position);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, camera.up).normalize();
  movement.set(0, 0, 0).addScaledVector(forward, front).addScaledVector(right, side).normalize().multiplyScalar(delta * 5.5 / camera.zoom);
  const nextTarget = controls.target.clone().add(movement);
  if (Math.hypot(nextTarget.x, nextTarget.z) < 13) {
    controls.target.add(movement);
    camera.position.add(movement);
  }
}

function updateBubble(now) {
  if (now >= bubbleUntil) {
    bubble.classList.remove('visible');
    return;
  }
  projectedGoose.copy(goose.group.position).add(new THREE.Vector3(0, 3.1, 0)).project(camera);
  const bounds = renderer.domElement.getBoundingClientRect();
  bubble.style.left = `${bounds.left + (projectedGoose.x * 0.5 + 0.5) * bounds.width}px`;
  bubble.style.top = `${bounds.top + (-projectedGoose.y * 0.5 + 0.5) * bounds.height}px`;
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const now = performance.now();
  updateKeyboard(delta);
  world.update(delta, elapsed);
  goose.update(delta, elapsed);

  if (following) {
    const target = goose.group.position.clone().add(new THREE.Vector3(0, 0.9, 0));
    const previous = controls.target.clone();
    controls.target.lerp(target, 1 - Math.exp(-delta * 3.5));
    camera.position.add(controls.target.clone().sub(previous));
  } else if (navigationTarget) {
    const previous = controls.target.clone();
    controls.target.lerp(navigationTarget, 1 - Math.exp(-delta * 4));
    camera.position.add(controls.target.clone().sub(previous));
    if (controls.target.distanceTo(navigationTarget) < 0.02) navigationTarget = null;
  }

  if (Math.abs(camera.zoom - desiredZoom) > 0.001) {
    camera.zoom = THREE.MathUtils.damp(camera.zoom, desiredZoom, 4, delta);
    camera.updateProjectionMatrix();
  }
  controls.update();
  updateBubble(now);

  feathers.forEach((feather) => {
    if (feather.life <= 0) return;
    feather.life -= delta;
    feather.velocity.y -= delta * 2.8;
    feather.mesh.position.addScaledVector(feather.velocity, delta);
    feather.mesh.rotation.z += feather.spin * delta;
    feather.mesh.rotation.x += delta * 2;
    if (feather.life <= 0 || feather.mesh.position.y < GROUND_Y) feather.mesh.visible = false;
  });
  if (markerLife > 0) {
    markerLife -= delta;
    const progress = 1 - Math.max(0, markerLife) / 1.2;
    marker.scale.setScalar(0.6 + progress * 2.2);
    marker.material.opacity = (1 - progress) * 0.8;
    if (markerLife <= 0) marker.visible = false;
  }

  meterUpdate += delta;
  if (meterUpdate > 0.5) {
    if (chaosLevel > 12 && goose.chaosTime <= 0) updateChaos(chaosLevel - 0.18);
    meterUpdate = 0;
  }

  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    requestAnimationFrame(() => document.querySelector('#loading-screen').classList.add('loaded'));
  }
}

renderer.setAnimationLoop(animate);
