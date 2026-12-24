import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod } from './toon.js';
import { mergeStatic } from './merge.js';
import { random } from './nature.js';
import { route, CHESTS } from './journey.js';

const gold = toon(0xffcf45, { emissive: 0x6a4300 });
const iron = 0x4a4656, brass = 0xf2c14e;

// Half a cylinder lying along X: the curved lid.
const arch = (r, width, open = false) => new THREE.CylinderGeometry(r, r, width, 24, 1, open, 0, Math.PI).rotateZ(Math.PI / 2);

function chest() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // Plank walls, open at the top.
  for (let i = 0; i < 3; i++) {
    const y = 0.7 + i * 1.3, color = i % 2 ? 0xa35a28 : 0xb4672f;
    for (const z of [-2.6, 2.6]) mesh(body, box(8, 1.27, 0.5, 0.15), toon(color), { at: [0, y, z] });
    for (const x of [-3.75, 3.75]) mesh(body, box(0.5, 1.27, 4.8, 0.15), toon(color), { at: [x, y, 0] });
  }
  mesh(body, box(8, 0.4, 5.6), toon(0x7a3d1d), { at: [0, 0.1, 0] });
  for (const x of [-2.8, 2.8]) {
    for (const z of [-2.9, 2.9]) {
      mesh(body, box(0.8, 4.2, 0.2), toon(iron), { at: [x, 2, z] });
      for (const y of [0.5, 2, 3.5]) mesh(body, ball(0.2, 8, 6), toon(brass), { at: [x, y, z + Math.sign(z) * 0.14], outline: false });
    }
  }
  for (const x of [-4, 4]) {
    for (const z of [-2.8, 2.8]) mesh(body, box(0.55, 4.3, 0.55), toon(brass), { at: [x, 2, z] });
    mesh(body, new THREE.TorusGeometry(0.9, 0.18, 8, 20), toon(brass), { at: [x * 1.04, 2.6, 0], rot: [0, Math.PI / 2, 0] });
  }
  for (const z of [-2.85, 2.85]) mesh(body, box(8.3, 0.4, 0.3), toon(brass), { at: [0, 4, z] });
  // Lock plate.
  mesh(body, box(1.7, 1.8, 0.35, 0.2), toon(brass), { at: [0, 3.1, 3] });
  mesh(body, cyl(0.28, 0.28, 0.2, 12), toon(0x2a1a10), { at: [0, 3.3, 3.2], rot: [Math.PI / 2, 0, 0], outline: false });
  mesh(body, box(0.22, 0.6, 0.15), toon(0x2a1a10), { at: [0, 2.85, 3.2], outline: false });
  // Treasure inside.
  mesh(body, box(7, 2.2, 4.6), gold, { at: [0, 1.6, 0] });
  for (let i = 0; i < 80; i++) {
    const x = (random() - 0.5) * 6.4, z = (random() - 0.5) * 4;
    mesh(body, cyl(0.52, 0.52, 0.18, 10), gold,
      { at: [x, 2.8 + (1 - Math.abs(x) / 3.4) * 0.9 * random(), z], rot: [(random() - 0.5) * 0.9, 0, (random() - 0.5) * 0.9], outline: false });
  }
  [[-1.8, 0x35d0c0], [0.4, 0xff4f6d], [2, 0x7b6bff]].forEach(([x, color], i) => {
    mesh(body, new THREE.OctahedronGeometry(0.75), toon(color, { emissive: new THREE.Color(color).multiplyScalar(0.3) }), { at: [x, 3.7, i - 1], scale: [1, 1.3, 1] });
  });
  mergeStatic(body);

  // The lid swings on its back edge.
  const lid = new THREE.Group();
  lid.position.set(0, 4.15, -2.85);
  const cap = new THREE.Group();
  cap.position.z = 2.85;
  mesh(cap, arch(2.85, 8), toon(0xb4672f, { side: THREE.DoubleSide }), { scale: [1, 0.85, 1] });
  for (const x of [-2.8, 2.8]) mesh(cap, arch(2.98, 0.8, true), toon(iron, { side: THREE.DoubleSide }), { at: [x, 0, 0], scale: [1, 0.85, 1], outline: false });
  for (const x of [-4, 4]) mesh(cap, new THREE.TorusGeometry(2.85, 0.24, 8, 24, Math.PI), toon(brass), { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], scale: [1, 0.85, 1] });
  for (const a of [0.55, 1.1, 2.05, 2.6]) rod(cap, [-3.9, Math.sin(a) * 2.44, Math.cos(a) * 2.87], [3.9, Math.sin(a) * 2.44, Math.cos(a) * 2.87], 0.07, toon(0x6b3218));
  mesh(cap, box(1.3, 1.2, 0.35, 0.2), toon(brass), { at: [0, 0.3, 2.9] });
  lid.add(cap);
  mergeStatic(cap);
  root.add(lid);
  return { root, lid };
}

// The chest rides on a small raft so it reads clearly against the sea.
function raft() {
  const g = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    mesh(g, cyl(1.1, 1.1, 14 + (i % 2) * 1.5, 12), toon(i % 2 ? 0x9a6a38 : 0x8a5a2c), { at: [i * 2.1, 0, 0], rot: [Math.PI / 2, 0, 0] });
  }
  for (const z of [-4.5, 4.5]) rod(g, [-7.3, 1.1, z], [7.3, 1.1, z], 0.28, toon(0xd9b77a), true);
  for (const x of [-6.3, 6.3]) {
    rod(g, [x, 0, -5.5], [x, 5, -5.5], 0.3, toon(0x5c3418), true);
    mesh(g, ball(0.7, 12, 8), toon(0xffe08a, { emissive: 0xaa6a00 }), { at: [x, 5.4, -5.5] });
  }
  return mergeStatic(g);
}

export function createChests(scene) {
  const sparkleGeometry = new THREE.OctahedronGeometry(0.45);
  const sparkle = new THREE.MeshBasicMaterial({ color: 0xfff0a8 });
  const items = CHESTS.map((spec, index) => {
    const on = route.getPointAt(spec.at), ahead = route.getTangentAt(spec.at);
    const g = new THREE.Group();
    // Set a little to one side of the route, turned to face the oncoming ship.
    g.position.set(on.x - ahead.z * spec.side * 30, 0, on.z + ahead.x * spec.side * 30);
    g.rotation.y = Math.atan2(-ahead.x, -ahead.z) + spec.side * 0.35;
    const float = new THREE.Group();
    const { root, lid } = chest();
    root.position.y = 1;
    float.add(raft(), root);
    g.add(float);
    const sparks = Array.from({ length: 14 }, () => {
      const s = new THREE.Mesh(sparkleGeometry, sparkle);
      g.add(s);
      return s;
    });
    scene.add(g);
    return { ...spec, index, group: g, float, lid, sparks, open: false, openness: 0 };
  });

  return {
    items,
    update(t, dt) {
      for (const item of items) {
        item.float.position.y = Math.sin(t * 1.5 + item.index) * 0.55 + 0.4;
        item.float.rotation.z = Math.sin(t * 1.1 + item.index) * 0.03;
        item.openness += ((item.open ? 1 : 0) - item.openness) * (1 - Math.exp(-5 * dt));
        item.lid.rotation.x = -item.openness * 1.9;
        item.sparks.forEach((s, i) => {
          // A few glints while closed, a fountain once opened.
          const life = (t * (item.open ? 0.8 : 0.35) + i / item.sparks.length) % 1;
          const a = i * 2.4, spread = 2 + life * (item.open ? 6 : 3);
          s.position.set(Math.cos(a) * spread, 5 + life * (item.open ? 12 : 5), Math.sin(a) * spread * 0.6);
          s.scale.setScalar(Math.sin(life * Math.PI) * (item.open || i < 6 ? 1 : 0));
          s.rotation.y = t * 3 + i;
        });
      }
    },
  };
}
