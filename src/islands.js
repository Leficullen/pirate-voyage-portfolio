import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod, canvasTexture } from './toon.js';
import { mergeStatic } from './merge.js';

// Edit the text on these cards to make the portfolio yours.
export const ISLANDS = [
  { id: 'about', name: 'Home Port', x: 250, z: -70, radius: 45, build: lighthouse,
    title: 'Base identity', lines: ['Your name and role go here.', 'A short line about who you are.', 'Where you are based and how to reach you.'] },
  { id: 'projects', name: 'Workshop Isle', x: 470, z: 220, radius: 50, build: workshop,
    title: 'Projects', lines: ['Project one: what it does and your part in it.', 'Project two: what it does and your part in it.', 'Project three: what it does and your part in it.'] },
  { id: 'experience', name: 'Summit Rock', x: 110, z: 330, radius: 48, build: summit,
    title: 'Experience', lines: ['Latest role, place and years.', 'Earlier role, place and years.', 'Education or first steps.'] },
];

const TREASURES = [
  [110, 60, 'A bottle with a note: put a fun fact here.'],
  [330, 60, 'A chest: your favourite tool.'],
  [330, 340, 'A chest: something you are learning now.'],
  [-90, 190, 'A bottle: your favourite series or game.'],
  [180, -200, 'A chest: a secret only explorers find.'],
];

// Seeded, so the islands look the same on every visit.
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function blob(radiusTop, radiusBottom, height) {
  const g = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 40, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const wobble = 1 + Math.sin(a * 3) * 0.07 + Math.sin(a * 7 + 1) * 0.04;
    p.setX(i, p.getX(i) * wobble);
    p.setZ(i, p.getZ(i) * wobble);
  }
  g.computeVertexNormals();
  return g;
}

function palm(group, x, y, z) {
  const lean = random() * Math.PI * 2;
  const h = 10 + random() * 5;
  const top = new THREE.Vector3(x + Math.cos(lean) * 3, y + h, z + Math.sin(lean) * 3);
  const trunk = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + h * 0.6, z), top);
  mesh(group, new THREE.TubeGeometry(trunk, 10, 0.6, 7), toon(0x9a6a38));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + lean;
    mesh(group, ball(1, 12, 8), toon(i % 2 ? 0x3fa35a : 0x2f8a4c),
      { at: [top.x + Math.cos(a) * 2.6, top.y - 0.4, top.z + Math.sin(a) * 2.6], rot: [0, -a, -0.35], scale: [3.4, 0.25, 1.1] });
  }
  for (const d of [-0.5, 0.5]) mesh(group, ball(0.6, 10, 8), toon(0x7a4a22), { at: [top.x + d, top.y - 0.8, top.z] });
}

function sign(group, text, at, facing) {
  const map = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8a4a24'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 58px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 3);
  });
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = facing;
  for (const x of [-4.5, 4.5]) mesh(g, cyl(0.3, 0.3, 6, 8), toon(0x6b3218), { at: [x, 0, -0.3] });
  mesh(g, box(12, 3, 0.5), toon(0x8a4a24), { at: [0, 2.6, 0] });
  mesh(g, new THREE.PlaneGeometry(11.6, 2.8), toon(0xffffff, { map }), { at: [0, 2.6, 0.27], outline: false });
  group.add(g);
}

function lighthouse(group, glow) {
  for (let i = 0; i < 5; i++) {
    mesh(group, cyl(5.4 - i * 0.6 - 0.6, 5.4 - i * 0.6, 6, 24), toon(i % 2 ? 0xd8433b : 0xfff1d0), { at: [-6, 9 + i * 6, -4] });
  }
  mesh(group, cyl(3.8, 3.8, 0.8, 24), toon(0x45424d), { at: [-6, 36.4, -4] });
  mesh(group, cyl(2, 2, 3.4, 16), glow, { at: [-6, 38.4, -4] });
  mesh(group, new THREE.ConeGeometry(3.2, 3.4, 24), toon(0xd8433b), { at: [-6, 41.8, -4] });
  house(group, glow, 10, 6, 7, 0x2f8f83);
}

function house(group, glow, x, z, w, roof) {
  mesh(group, box(w, w * 0.7, w, 0.3), toon(0xfff1d0), { at: [x, 6 + w * 0.35, z] });
  mesh(group, new THREE.ConeGeometry(w * 0.85, w * 0.6, 4), toon(roof), { at: [x, 6 + w, z], rot: [0, Math.PI / 4, 0] });
  for (const s of [-1, 1]) {
    mesh(group, box(0.3, 1.6, 1.4), glow, { at: [x + s * w / 2, 6 + w * 0.42, z] });
    mesh(group, box(1.4, 1.6, 0.3), glow, { at: [x + w * 0.22, 6 + w * 0.42, z + s * w / 2] });
  }
  mesh(group, box(2, 3, 0.4), toon(0x7a3d1d), { at: [x - w * 0.22, 7.5, z + w / 2] });
}

function workshop(group, glow) {
  house(group, glow, -10, -6, 12, 0xe0584a);
  house(group, glow, 9, -10, 8, 0xf2a53c);
  house(group, glow, 6, 9, 7, 0x3f8fd0);
  // A crane holding a crate.
  const wood = toon(0x8a4a24);
  rod(group, [-4, 6, 12], [-4, 24, 12], 0.7, wood, true);
  rod(group, [-7, 23, 12], [9, 26, 12], 0.5, wood, true);
  rod(group, [8, 25.8, 12], [8, 16, 12], 0.1, toon(0x3b2a20));
  mesh(group, box(4, 4, 4), toon(0xc08a4a), { at: [8, 14, 12] });
}

function summit(group, glow) {
  const rock = toon(0x8d8a99);
  mesh(group, blob(13, 22, 14), rock, { at: [0, 12, -3] });
  mesh(group, blob(7, 13, 12), rock, { at: [-1, 25, -4] });
  mesh(group, blob(2.5, 7, 9), toon(0xf4f6fb), { at: [-1, 35, -4] });
  rod(group, [-1, 38, -4], [-1, 48, -4], 0.3, toon(0x6b3218), true);
  mesh(group, box(7, 4, 0.3), toon(0x2f8f83), { at: [2.6, 45.8, -4] });
  for (const [x, z, y] of [[13, 10, 6], [-14, 8, 6], [4, 14, 6]]) {
    mesh(group, cyl(1.8, 2.2, 8, 12), toon(0xfff1d0), { at: [x, y + 4, z] });
    mesh(group, new THREE.ConeGeometry(2.6, 3, 12), toon(0xe0584a), { at: [x, y + 9.5, z] });
    mesh(group, box(1, 1.4, 0.4), glow, { at: [x, y + 5, z + 2] });
  }
}

function island(spec, glow) {
  const g = new THREE.Group();
  g.position.set(spec.x, 0, spec.z);
  const r = spec.radius;
  mesh(g, blob(r * 0.86, r, 5), toon(0xf4d58d), { at: [0, 0.5, 0], outline: false });
  mesh(g, blob(r * 0.62, r * 0.72, 4), toon(0x6cbf5b), { at: [0, 4, 0] });
  for (let i = 0; i < 9; i++) {
    const a = random() * Math.PI * 2;
    palm(g, Math.cos(a) * r * 0.55, 5.5, Math.sin(a) * r * 0.55);
  }
  for (let i = 0; i < 8; i++) {
    const a = random() * Math.PI * 2, s = 1.5 + random() * 2.5;
    mesh(g, new THREE.IcosahedronGeometry(s, 0), toon(0x8d8a99), { at: [Math.cos(a) * r * 0.84, 2.5, Math.sin(a) * r * 0.84] });
  }
  spec.build(g, glow);

  // Dock and sign face the open sea where the ship first arrives from.
  const toStart = Math.atan2(-spec.x, -spec.z);
  const pier = new THREE.Group();
  pier.rotation.y = toStart;
  mesh(pier, box(7, 0.8, r * 0.55), toon(0xb5722f), { at: [0, 3, r * 0.95] });
  for (const z of [0.75, 0.95, 1.18]) for (const x of [-3.2, 3.2]) mesh(pier, cyl(0.5, 0.5, 6, 8), toon(0x6b3218), { at: [x, 1, r * z] });
  g.add(pier);
  sign(g, spec.name, [Math.sin(toStart) * r * 0.6, 8, Math.cos(toStart) * r * 0.6], toStart);
  return mergeStatic(g);
}

function chest() {
  const g = new THREE.Group();
  mesh(g, box(5, 3, 3.4, 0.3), toon(0xa85f2a), { at: [0, 1.2, 0] });
  mesh(g, cyl(1.7, 1.7, 5, 20), toon(0xc07433), { at: [0, 2.7, 0], rot: [0, 0, Math.PI / 2] });
  for (const x of [-1.6, 1.6]) mesh(g, box(0.5, 3.2, 3.6), toon(0xf2c14e), { at: [x, 1.3, 0] });
  mesh(g, box(0.9, 1.1, 0.4), toon(0xffe08a, { emissive: 0x806000 }), { at: [0, 2.3, 1.8] });
  return mergeStatic(g);
}

export function createIslands(scene) {
  const glow = toon(0xfff3c4, { emissive: 0xffa630, emissiveIntensity: 0 });
  for (const spec of ISLANDS) scene.add(island(spec, glow));

  const beam = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.35, depthWrite: false });
  const treasures = TREASURES.map(([x, z, note]) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const float = chest();
    const light = new THREE.Mesh(cyl(1, 1, 30, 12), beam);
    light.position.y = 18;
    g.add(float, light);
    scene.add(g);
    return { x, z, note, group: g, float, found: false };
  });

  return {
    treasures,
    update(t, night) {
      glow.emissiveIntensity = 0.1 + night * 1.6;
      treasures.forEach((item, i) => {
        item.float.position.y = Math.sin(t * 1.6 + i) * 0.5;
        item.float.rotation.y = t * 0.5 + i;
      });
    },
  };
}
