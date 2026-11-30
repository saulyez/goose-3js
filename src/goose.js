import * as THREE from 'three';
import { GROUND_Y } from './world.js';

function gooseMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true, ...options });
}

function part(parent, geometry, material, position, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export class Gerald {
  constructor(scene, roamPoints, callbacks = {}) {
    this.roamPoints = roamPoints;
    this.callbacks = callbacks;
    this.group = new THREE.Group();
    this.group.position.set(-0.3, GROUND_Y, 2.35);
    this.group.rotation.y = -0.65;
    this.group.scale.setScalar(0.9);
    scene.add(this.group);

    this.bodyRig = new THREE.Group();
    this.group.add(this.bodyRig);
    const white = gooseMaterial('#fffdf2');
    const wingWhite = gooseMaterial('#ececdf');
    const orange = gooseMaterial('#e99945');
    const dark = gooseMaterial('#263c31', { roughness: 0.5 });

    part(this.bodyRig, new THREE.SphereGeometry(1, 16, 12), white, [0, 1.02, 0], [0.72, 0.64, 0.98]);
    const tail = part(this.bodyRig, new THREE.ConeGeometry(0.34, 0.8, 5), white, [0, 1.14, -0.98], [1, 1, 0.8]);
    tail.rotation.x = -Math.PI / 2;

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.15, 0.55),
      new THREE.Vector3(0, 1.48, 0.77),
      new THREE.Vector3(0, 1.88, 0.67),
      new THREE.Vector3(0, 2.18, 0.87),
    ]);
    part(this.bodyRig, new THREE.TubeGeometry(neckCurve, 14, 0.225, 8, false), white, [0, 0, 0]);

    this.headRig = new THREE.Group();
    this.headRig.position.set(0, 2.25, 0.94);
    this.bodyRig.add(this.headRig);
    part(this.headRig, new THREE.SphereGeometry(1, 14, 10), white, [0, 0, 0], [0.37, 0.4, 0.43]);
    const beak = part(this.headRig, new THREE.ConeGeometry(0.17, 0.55, 4), orange, [0, -0.1, 0.58], [1.05, 1, 0.75]);
    beak.rotation.x = Math.PI / 2;
    beak.rotation.y = Math.PI / 4;
    this.lowerBeak = part(this.headRig, new THREE.BoxGeometry(0.25, 0.065, 0.36), gooseMaterial('#d78035'), [0, -0.17, 0.48]);
    for (const side of [-1, 1]) {
      part(this.headRig, new THREE.SphereGeometry(0.074, 9, 7), white, [side * 0.315, 0.09, 0.18], [0.6, 1, 1]);
      part(this.headRig, new THREE.SphereGeometry(0.052, 9, 7), dark, [side * 0.343, 0.095, 0.205]);
      part(this.headRig, new THREE.SphereGeometry(0.013, 6, 5), white, [side * 0.365, 0.12, 0.23]);
    }

    this.wings = [];
    for (const side of [-1, 1]) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.58, 1.3, -0.03);
      this.bodyRig.add(wingPivot);
      const wing = part(wingPivot, new THREE.SphereGeometry(1, 12, 9), wingWhite, [side * 0.08, -0.18, -0.08], [0.25, 0.48, 0.76]);
      wing.rotation.x = -0.18;
      this.wings.push(wingPivot);
    }

    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.3, 0.62, 0.1);
      this.group.add(leg);
      part(leg, new THREE.CylinderGeometry(0.055, 0.06, 0.47, 7), orange, [0, -0.22, 0]);
      part(leg, new THREE.SphereGeometry(1, 9, 6), orange, [0, -0.48, 0.16], [0.18, 0.055, 0.32]);
      for (const toeSide of [-1, 1]) {
        const toe = part(leg, new THREE.CylinderGeometry(0.022, 0.03, 0.32, 5), orange, [toeSide * 0.09, -0.48, 0.27]);
        toe.rotation.x = Math.PI / 2;
        toe.rotation.z = toeSide * 0.35;
      }
      this.legs.push(leg);
    }

    const contactShadow = part(this.group, new THREE.CircleGeometry(0.72, 24), new THREE.MeshBasicMaterial({ color: '#40543c', transparent: true, opacity: 0.13, depthWrite: false }), [0, 0.015, 0], [1, 0.7, 1]);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.castShadow = false;

    this.group.traverse((child) => {
      if (child.isMesh) child.userData.interaction = { type: 'goose', name: 'Gerald' };
    });

    this.target = null;
    this.targetData = null;
    this.waitTime = 0;
    this.honkTime = 0;
    this.chaosTime = 0;
    this.walkCycle = 0;
    this.isMoving = false;
    this.chooseDestination();
  }

  chooseDestination(preferredPoint) {
    let choices = this.roamPoints.filter((point) => point !== this.targetData);
    if (this.chaosTime > 0) choices = choices.sort(() => Math.random() - 0.5);
    const point = preferredPoint || choices[Math.floor(Math.random() * choices.length)];
    this.targetData = point;
    this.target = new THREE.Vector3(point.x, GROUND_Y, point.z);
    this.isMoving = true;
    this.callbacks.onActivity?.(point.activity);
  }

  honk() {
    this.honkTime = 1.05;
    return ['HONK!', 'HONK HONK!', 'HONK.', 'H O N K !', 'BREAD?'][Math.floor(Math.random() * 5)];
  }

  startChaos(point) {
    this.chaosTime = 6.5;
    this.waitTime = 0;
    this.honkTime = 1.1;
    this.chooseDestination(point);
  }

  reset() {
    this.group.position.set(-0.3, GROUND_Y, 2.35);
    this.group.rotation.set(0, -0.65, 0);
    this.chaosTime = 0;
    this.honkTime = 0;
    this.waitTime = 0;
    this.targetData = null;
    this.chooseDestination();
  }

  update(delta, elapsed) {
    const safeDelta = Math.min(delta, 0.05);
    this.honkTime = Math.max(0, this.honkTime - safeDelta);
    this.chaosTime = Math.max(0, this.chaosTime - safeDelta);
    const speed = this.chaosTime > 0 ? 3.15 : 0.72;
    let movementAmount = 0;

    if (this.waitTime > 0) {
      this.waitTime -= safeDelta;
      this.isMoving = false;
      if (this.waitTime <= 0) this.chooseDestination();
    } else if (this.target) {
      const direction = this.target.clone().sub(this.group.position);
      direction.y = 0;
      const distance = direction.length();
      if (distance < 0.22) {
        this.isMoving = false;
        this.waitTime = this.chaosTime > 0 ? 0.25 : 1.8 + Math.random() * 2.8;
        this.callbacks.onArrive?.(this.targetData, this.chaosTime > 0);
      } else {
        direction.normalize();
        this.group.position.addScaledVector(direction, Math.min(speed * safeDelta, distance));
        const targetAngle = Math.atan2(direction.x, direction.z);
        const angleDifference = Math.atan2(Math.sin(targetAngle - this.group.rotation.y), Math.cos(targetAngle - this.group.rotation.y));
        this.group.rotation.y += angleDifference * Math.min(1, safeDelta * 7);
        this.isMoving = true;
        movementAmount = this.chaosTime > 0 ? 1.8 : 1;
      }
    }

    const pondX = (this.group.position.x - 4.35) / 3.5;
    const pondZ = (this.group.position.z + 2.6) / 2.55;
    const pondDistance = pondX * pondX + pondZ * pondZ;
    if (pondDistance < 1.02) {
      const angle = Math.atan2(pondZ, pondX);
      this.group.position.x = 4.35 + Math.cos(angle) * 3.56;
      this.group.position.z = -2.6 + Math.sin(angle) * 2.61;
    }
    const radius = Math.hypot(this.group.position.x, this.group.position.z);
    if (radius > 9.4) {
      this.group.position.x *= 9.4 / radius;
      this.group.position.z *= 9.4 / radius;
    }

    this.walkCycle += safeDelta * (this.isMoving ? 9 * movementAmount : 1.6);
    const stride = this.isMoving ? Math.sin(this.walkCycle) : 0;
    const bob = this.isMoving ? Math.abs(Math.sin(this.walkCycle)) * 0.085 : Math.sin(elapsed * 2) * 0.025;
    this.bodyRig.position.y = bob;
    this.bodyRig.rotation.z = this.isMoving ? Math.sin(this.walkCycle * 0.5) * 0.055 : Math.sin(elapsed * 1.3) * 0.018;
    this.bodyRig.rotation.x = this.chaosTime > 0 && this.isMoving ? -0.12 : 0;
    this.legs[0].rotation.x = stride * 0.58;
    this.legs[1].rotation.x = -stride * 0.58;

    const flapping = this.honkTime > 0 || this.chaosTime > 0;
    const flap = flapping ? Math.sin(elapsed * 18) * 0.65 + 0.7 : Math.sin(elapsed * 1.8) * 0.035;
    this.wings[0].rotation.z = -flap;
    this.wings[1].rotation.z = flap;
    this.headRig.rotation.x = this.honkTime > 0 ? -0.22 + Math.sin(elapsed * 20) * 0.09 : Math.sin(elapsed * 1.5) * 0.025;
    this.headRig.rotation.z = !this.isMoving && this.honkTime <= 0 ? Math.sin(elapsed * 0.8) * 0.12 : 0;
    this.lowerBeak.rotation.x = this.honkTime > 0 ? 0.28 + Math.sin(elapsed * 22) * 0.12 : 0;
  }
}
