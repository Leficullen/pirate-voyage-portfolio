import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod, canvasTexture } from './toon.js';
import { mergeStatic } from './merge.js';
import { terrain, heightAt, palm, rock, bush, random } from './nature.js';
import { ISLANDS } from './journey.js';

const WOOD = 0x8a5128, DARK = 0x5c3418, CREAM = 0xfff1d0, IRON = 0x45424d;

// A group that stays separate from the merged scenery so it can move.
function moving(parent, at = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.userData.dynamic = true;
  parent.add(g);
  return g;
}

function gable(width, height, depth) {
  const shape = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, height)]);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

// A timber-framed cottage with a tiled roof, chimney, windows, shutters and flower boxes.
function cottage(parent, glow, { at, turn = 0, w = 12, d = 10, h = 7, roof = 0xd9533f }) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = turn;
  parent.add(g);
  mesh(g, box(w + 1, 2.4, d + 1, 0.3), toon(0x9b95a5), { at: [0, 0.2, 0] });
  mesh(g, box(w, h, d, 0.15), toon(CREAM), { at: [0, 1.4 + h / 2, 0] });
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) mesh(g, box(0.6, h, 0.6), toon(DARK), { at: [x, 1.4 + h / 2, z] });
  mesh(g, box(w + 0.5, 0.45, d + 0.5), toon(DARK), { at: [0, 1.4 + h, 0] });
  const rise = w * 0.45, top = 1.6 + h;
  mesh(g, gable(w, rise, d), toon(CREAM), { at: [0, top, 0] });
  const slope = Math.hypot(w / 2 + 1, rise * (1 + 2 / w)), angle = Math.atan2(rise, w / 2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) { // overlapping rows of tiles
      const s = (i + 0.5) / 6;
      mesh(g, box(slope / 6 + 0.35, 0.4, d + 2.2, 0.08), toon(i % 2 ? roof : new THREE.Color(roof).multiplyScalar(0.85).getHex()),
        { at: [side * (w / 2 + 1) * (1 - s), top + rise * s + 0.15 - 0.35 * (1 - s), 0], rot: [0, 0, -side * angle] });
    }
  }
  mesh(g, box(0.9, 0.7, d + 2.4), toon(DARK), { at: [0, top + rise + 0.35, 0] });
  mesh(g, box(1.8, 5, 1.8), toon(0xb5624a), { at: [w * 0.25, top + rise * 0.7, -d * 0.22] });
  mesh(g, box(2.3, 0.6, 2.3), toon(IRON), { at: [w * 0.25, top + rise * 0.7 + 2.7, -d * 0.22] });
  // Door.
  mesh(g, box(3.2, 4.8, 0.4), toon(DARK), { at: [0, 3.7, d / 2] });
  mesh(g, box(2.6, 4.4, 0.5), toon(0x2f8f83), { at: [0, 3.6, d / 2 + 0.05] });
  mesh(g, ball(0.25, 8, 6), toon(0xf2c14e), { at: [0.8, 3.5, d / 2 + 0.4] });
  mesh(g, box(4, 0.5, 2), toon(0x9b95a5), { at: [0, 1.4, d / 2 + 1.2] });
  const window_ = (x, y, z, ry) => {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = ry;
    mesh(win, box(2.6, 2.6, 0.3), toon(DARK));
    mesh(win, box(2.1, 2.1, 0.35), glow, { at: [0, 0, 0.03], outline: false });
    mesh(win, box(0.18, 2.1, 0.45), toon(DARK), { outline: false });
    mesh(win, box(2.1, 0.18, 0.45), toon(DARK), { outline: false });
    for (const s of [-1, 1]) mesh(win, box(0.9, 2.5, 0.25), toon(0x2f8f83), { at: [s * 1.8, 0, 0.15] });
    mesh(win, box(3, 0.6, 0.8), toon(WOOD), { at: [0, -1.7, 0.4] });
    for (let i = -2; i <= 2; i++) mesh(win, ball(0.35, 8, 6), toon(i % 2 ? 0xff7a8a : 0xffd04a), { at: [i * 0.55, -1.25, 0.55], outline: false });
    g.add(win);
  };
  for (const x of [-w / 2 + 2.6, w / 2 - 2.6]) window_(x, 5, d / 2, 0);
  for (const s of [-1, 1]) window_(s * w / 2, 5, 0, s * Math.PI / 2);
  window_(0, 5, -d / 2, Math.PI);
}

function barrel(g, x, y, z) {
  mesh(g, cyl(1, 1, 2.3, 14), toon(0x9a5a2c), { at: [x, y + 1.15, z] });
  for (const dy of [0.45, 1.85]) mesh(g, cyl(1.08, 1.08, 0.25, 14), toon(IRON), { at: [x, y + dy, z] });
}

// A plank dock with posts and rope, pointing along +Z from the shore.
function dock(parent, radius, angle) {
  const g = new THREE.Group();
  g.rotation.y = angle;
  parent.add(g);
  const from = radius * 0.82, to = radius * 1.3;
  for (let z = from; z < to; z += 1.5) mesh(g, box(9, 0.5, 1.3), toon(random() > 0.5 ? 0xb5722f : 0xa4652a), { at: [0, 2.8, z] });
  for (const x of [-4.7, 4.7]) {
    const posts = [];
    for (let z = from + 1; z <= to; z += (to - from - 2) / 4) {
      mesh(g, cyl(0.55, 0.65, 10, 10), toon(DARK), { at: [x, 0, z] });
      mesh(g, cyl(0.7, 0.7, 0.4, 10), toon(0xffe9b8), { at: [x, 5.1, z] });
      posts.push(z);
    }
    posts.slice(1).forEach((z, i) => rod(g, [x, 4.6, posts[i]], [x, 4.6, z], 0.14, toon(0xd9b77a)));
  }
  barrel(g, -2.8, 3, from + 4);
  barrel(g, -3, 3, from + 7);
  mesh(g, box(2.4, 2.4, 2.4), toon(0xc08a4a), { at: [2.8, 4.2, from + 6], rot: [0, 0.4, 0] });
}

function signboard(parent, text, at, turn) {
  const map = canvasTexture(768, 192, (ctx, w, h) => {
    ctx.fillStyle = '#8a4a24'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 14; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 84px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = turn;
  parent.add(g);
  for (const x of [-6.5, 6.5]) mesh(g, cyl(0.5, 0.6, 9, 10), toon(DARK), { at: [x, 2, -0.5] });
  mesh(g, box(17, 4.6, 0.8), toon(WOOD), { at: [0, 6, 0] });
  mesh(g, new THREE.PlaneGeometry(16.4, 4.1), toon(0xffffff, { map }), { at: [0, 6, 0.45], outline: false });
}

function lighthouse(g, ground, glow, animate) {
  const x = -8, z = -10, base = ground(x, z) - 1;
  mesh(g, cyl(10, 11.5, 4, 12), toon(0x9b95a5), { at: [x, base + 2, z] });
  for (let i = 0; i < 6; i++) {
    const r = 7.2 - i * 0.6;
    mesh(g, cyl(r - 0.6, r, 7, 32), toon(i % 2 ? 0xd8433b : CREAM), { at: [x, base + 7.5 + i * 7, z] });
    if (i % 2 === 0) mesh(g, box(1.6, 2.6, 0.6), glow, { at: [x, base + 7.5 + i * 7, z + r - 0.35] });
  }
  const top = base + 46;
  mesh(g, cyl(6, 4.2, 1.6, 32), toon(IRON), { at: [x, top, z] });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    rod(g, [x + Math.cos(a) * 5.6, top, z + Math.sin(a) * 5.6], [x + Math.cos(a) * 5.6, top + 2.4, z + Math.sin(a) * 5.6], 0.18, toon(IRON));
  }
  mesh(g, new THREE.TorusGeometry(5.6, 0.25, 8, 48), toon(IRON), { at: [x, top + 2.4, z], rot: [Math.PI / 2, 0, 0] });
  mesh(g, cyl(3.4, 3.4, 5, 16), glow, { at: [x, top + 3.3, z] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rod(g, [x + Math.cos(a) * 3.5, top + 0.8, z + Math.sin(a) * 3.5], [x + Math.cos(a) * 3.5, top + 5.8, z + Math.sin(a) * 3.5], 0.22, toon(IRON));
  }
  mesh(g, cyl(4.4, 4.4, 0.7, 24), toon(IRON), { at: [x, top + 6.1, z] });
  mesh(g, new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xd8433b), { at: [x, top + 6.4, z] });
  mesh(g, ball(0.8, 12, 8), toon(0xf2c14e), { at: [x, top + 10.8, z] });

  const beam = moving(g, [x, top + 3.3, z]);
  const light = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 24, 1, true), light);
    cone.rotation.z = s * Math.PI / 2;
    cone.position.x = s * 45;
    beam.add(cone);
  }
  animate.push((t, night) => { beam.rotation.y = t * 0.5; light.opacity = night * 0.16; });

  cottage(g, glow, { at: [17, ground(17, 6), 6], turn: -0.5, w: 13, roof: 0x2f8f83 });
}

function windmill(g, ground, glow, animate, x, z) {
  const base = ground(x, z) - 0.5;
  mesh(g, cyl(5, 8, 24, 8), toon(CREAM), { at: [x, base + 12, z] });
  mesh(g, cyl(8.4, 8.8, 2, 8), toon(0x9b95a5), { at: [x, base + 1, z] });
  mesh(g, new THREE.ConeGeometry(6.6, 8, 8), toon(0xd9533f), { at: [x, base + 28, z] });
  mesh(g, box(3, 4.5, 0.6), toon(0x2f8f83), { at: [x, base + 3, z + 7.6] });
  mesh(g, box(2, 2.4, 0.6), glow, { at: [x, base + 14, z + 6.5] });
  const rotor = moving(g, [x, base + 22, z + 7.6]);
  mesh(rotor, cyl(1.2, 1.2, 2.2, 12), toon(DARK), { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    mesh(arm, box(0.5, 17, 0.5), toon(DARK), { at: [0, 8.5, 0.9] });
    mesh(arm, box(3.6, 12, 0.2), toon(0xfff6df), { at: [1.9, 10.5, 0.9] });
    for (let k = 0; k < 5; k++) mesh(arm, box(3.8, 0.25, 0.3), toon(WOOD), { at: [1.9, 5 + k * 2.7, 1.05], outline: false });
    rotor.add(arm);
  }
  animate.push((t) => { rotor.rotation.z = -t * 0.45; });
}

function workshop(g, ground, glow, animate) {
  cottage(g, glow, { at: [-16, ground(-16, 2), 2], turn: 0.45, w: 16, d: 12, h: 8, roof: 0xd9533f });
  cottage(g, glow, { at: [19, ground(19, 14), 14], turn: -0.55, w: 11, roof: 0x3f7fc0 });
  windmill(g, ground, glow, animate, 10, -20);
  // A crane lifting a crate.
  const x = 6, z = 20, y = ground(x, z);
  mesh(g, box(6, 1.6, 6), toon(0x9b95a5), { at: [x, y + 0.4, z] });
  rod(g, [x, y, z], [x, y + 22, z], 0.9, toon(WOOD), true);
  rod(g, [x - 5, y + 20, z], [x + 12, y + 25, z], 0.6, toon(WOOD), true);
  rod(g, [x, y + 14, z], [x + 7, y + 23.4, z], 0.35, toon(DARK), true);
  const load = moving(g, [x + 11.5, y + 24.6, z]);
  rod(load, [0, 0, 0], [0, -10, 0], 0.18, toon(DARK));
  mesh(load, box(5, 5, 5, 0.3), toon(0xc08a4a), { at: [0, -12.5, 0] });
  for (const dy of [-10.4, -14.6]) mesh(load, box(5.4, 0.6, 5.4), toon(DARK), { at: [0, dy, 0] });
  animate.push((t) => { load.rotation.x = Math.sin(t * 1.1) * 0.08; load.rotation.z = Math.sin(t * 0.8) * 0.06; });
  barrel(g, -4, ground(-4, 16), 16);
  barrel(g, -1.5, ground(-1.5, 18), 18);
}

function banner(g, animate, x, y, z, color, phase) {
  rod(g, [x, y, z], [x, y + 9, z], 0.3, toon(DARK), true);
  mesh(g, ball(0.55, 10, 8), toon(0xf2c14e), { at: [x, y + 9.2, z] });
  const holder = moving(g, [x, y + 7.2, z]);
  const geometry = new THREE.PlaneGeometry(7, 3.4, 16, 4).translate(3.5, 0, 0);
  mesh(holder, geometry, toon(color, { side: THREE.DoubleSide }), { outline: false });
  const rest = geometry.attributes.position.array.slice();
  animate.push((t) => {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(rest[i * 3] * 1.3 - t * 6 + phase) * 0.12 * rest[i * 3]);
    p.needsUpdate = true;
    geometry.computeVertexNormals();
  });
}

function summit(g, ground, glow, animate, radius) {
  // A temple on the peak.
  const top = ground(0, 0) - 5;
  mesh(g, cyl(11, 13, 6, 8), toon(0xb7b0c2), { at: [0, top + 2, 0] });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    mesh(g, cyl(0.9, 1.1, 10, 10), toon(0xd8433b), { at: [Math.cos(a) * 7.5, top + 10, Math.sin(a) * 7.5] });
  }
  mesh(g, cyl(4, 4, 8, 6), glow, { at: [0, top + 9, 0] });
  mesh(g, cyl(5, 12.5, 4.5, 6), toon(0x2f8f83), { at: [0, top + 17, 0] });
  mesh(g, cyl(4.5, 4.5, 4, 6), toon(CREAM), { at: [0, top + 21, 0] });
  mesh(g, new THREE.ConeGeometry(9, 7, 6), toon(0x2f8f83), { at: [0, top + 26.5, 0] });
  mesh(g, ball(1.4, 12, 8), toon(0xf2c14e), { at: [0, top + 30.5, 0] });
  // Stepping stones spiralling up from the shore, with lanterns.
  for (let i = 0; i < 90; i++) {
    const s = i / 89;
    const a = 1.6 + s * 6.6, r = radius * (0.76 - s * 0.6);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = ground(x, z);
    mesh(g, box(3.6, 1.1, 2.2, 0.25), toon(0xe6d8b8), { at: [x, y + 0.2, z], rot: [0, -a, 0] });
    if (i % 11 === 5) {
      rod(g, [x * 1.08, y - 2, z * 1.08], [x * 1.08, y + 4, z * 1.08], 0.3, toon(DARK), true);
      mesh(g, box(1.4, 1.6, 1.4, 0.4), glow, { at: [x * 1.08, y + 4.8, z * 1.08] });
    }
  }
  [[0.5, 0xd8433b], [2.4, 0xffc93c], [4.4, 0x3f8fd0]].forEach(([a, color], i) => {
    const x = Math.cos(a) * radius * 0.6, z = Math.sin(a) * radius * 0.6;
    banner(g, animate, x, ground(x, z), z, color, i * 2);
  });
}

const BUILD = { about: [lighthouse, 0], projects: [workshop, 0], experience: [summit, 46] };

function island(spec, glow, animate) {
  const [build, peak] = BUILD[spec.id];
  const g = new THREE.Group();
  g.position.set(spec.x, 0, spec.z);
  const r = spec.radius;
  const ground = (x, z) => heightAt(x, z, r, peak);
  g.add(terrain(r, peak));
  build(g, ground, glow, animate, r);

  // The dock and name board face the passing ship.
  const seen = new THREE.Vector3(-120, 0, -spec.side * 150);
  const turn = Math.atan2(seen.x, seen.z);
  dock(g, r, turn);
  const sx = Math.sin(turn + 0.32) * r * 0.72, sz = Math.cos(turn + 0.32) * r * 0.72;
  signboard(g, spec.name, [sx, ground(sx, sz), sz], turn);

  for (let i = 0; i < 70; i++) {
    const a = random() * Math.PI * 2;
    const d = r * (0.42 + random() * 0.44);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = ground(x, z);
    const facesShip = Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - turn), Math.cos(Math.atan2(x, z) - turn))) < 0.75;
    if (facesShip && i % 4) continue; // keep the view of the landmark open
    if (i < 18 && d > r * 0.55) palm(g, x, y, z, peak ? 0.8 : 1);
    else if (y > 2) bush(g, x, y - 0.4, z, 0.9 + random() * 0.6);
  }
  for (let i = 0; i < 16; i++) {
    const a = random() * Math.PI * 2, d = r * (0.93 + random() * 0.14);
    rock(g, Math.cos(a) * d, 0.6, Math.sin(a) * d, 1.6 + random() * 3);
  }
  return mergeStatic(g);
}

function gulls(scene, centre) {
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0, 0, 0.7, 3.4, 0, 0.2], 3));
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  return Array.from({ length: 6 }, (_, i) => {
    const bird = new THREE.Group();
    const wings = [1, -1].map((s) => {
      const w = new THREE.Mesh(wing, white);
      w.scale.x = s;
      bird.add(w);
      return w;
    });
    scene.add(bird);
    return (t, night) => {
      const a = t * 0.22 + i * 1.05, r = 45 + i * 6;
      bird.visible = night < 0.6;
      bird.position.set(centre.x + Math.cos(a) * r, 52 + i * 3 + Math.sin(t + i) * 2, centre.z + Math.sin(a) * r);
      bird.rotation.y = -a;
      wings.forEach((w, k) => { w.rotation.z = Math.sin(t * 5 + i) * 0.45 * (k ? -1 : 1); });
    };
  });
}

export function createIslands(scene) {
  const glow = toon(0xfff3c4, { emissive: 0xffa630, emissiveIntensity: 0 });
  const animate = [];
  for (const spec of ISLANDS) {
    scene.add(island(spec, glow, animate));
    animate.push(...gulls(scene, spec));
  }
  return {
    update(t, night) {
      glow.emissiveIntensity = 0.08 + night * 1.5;
      for (const step of animate) step(t, night);
    },
  };
}
