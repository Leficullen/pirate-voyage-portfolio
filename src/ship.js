import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod, canvasTexture } from './toon.js';

// The ship points toward +X; the waterline is y = 0.
const STERN = -4.6;
const BOW = 4.4;
const xAt = (u) => STERN + (BOW - STERN) * u;
const uAt = (x) => (x - STERN) / (BOW - STERN);
const halfBeam = (u) => {
  const t = u < 0.45 ? Math.pow((0.45 - u) / 0.55, 3) : Math.pow((u - 0.45) / 0.58, 2.6);
  return Math.max(0.1, 1.95 * (1 - t));
};
const sheer = (u) => 1.35 + 1.0 * Math.pow(Math.max(0, 0.34 - u) / 0.34, 2) + 0.75 * Math.pow(Math.max(0, u - 0.68) / 0.32, 2);
const keel = (u) => -0.85 + 1.5 * Math.pow(Math.max(0, u - 0.72) / 0.28, 2) + 0.6 * Math.pow(Math.max(0, 0.2 - u) / 0.2, 2);

// A point on the hull: u runs stern to bow, v runs gunwale (0) to keel (1).
function hullPoint(u, v, side) {
  const a = v * Math.PI / 2;
  const z = halfBeam(u) * Math.pow(Math.max(0, Math.cos(a)), 0.45) * side;
  const y = sheer(u) - (sheer(u) - keel(u)) * Math.pow(Math.sin(a), 1.15);
  return new THREE.Vector3(xAt(u), y, z);
}

function surface(nu, nv, point) {
  const pos = [], uv = [], index = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const p = point(i / nu, j / nv);
      pos.push(p.x, p.y, p.z);
      uv.push(i / nu, 1 - j / nv);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function planks(ctx, w, h, rows) {
  ctx.strokeStyle = 'rgba(70,30,10,.35)';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    const y = (r / rows) * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    for (let x = (r % 2) * 90 + 40; x < w; x += 200) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h / rows); ctx.stroke();
    }
  }
}

const hullTexture = canvasTexture(1024, 512, (ctx, w, h) => {
  const band = (from, to, color) => { ctx.fillStyle = color; ctx.fillRect(0, from * h, w, (to - from) * h); };
  band(0, 0.08, '#8a4a24');
  band(0.08, 0.2, '#ffe9b8');
  band(0.2, 0.57, '#e8892f');
  band(0.57, 0.63, '#ffe9b8');
  band(0.63, 1, '#a8382f');
  planks(ctx, w, h, 18);
});

const deckTexture = canvasTexture(1024, 512, (ctx, w, h) => {
  ctx.fillStyle = '#d9a15c';
  ctx.fillRect(0, 0, w, h);
  planks(ctx, w, h, 14);
});

function hull(ship) {
  const skin = toon(0xffffff, { map: hullTexture, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    // Mirroring flips the winding, so walk v backwards on one side to keep normals outward.
    const g = surface(80, 24, (u, v) => hullPoint(u, side > 0 ? v : 1 - v, side));
    if (side < 0) g.attributes.uv.array.forEach((value, i, arr) => { if (i % 2) arr[i] = 1 - value; });
    mesh(ship, g, skin);
  }
  // Flat stern and narrow bow caps.
  for (const u of [0, 1]) {
    const g = surface(1, 24, (s, v) => hullPoint(u, v, s ? -1 : 1));
    mesh(ship, g, toon(0xc96f28, { side: THREE.DoubleSide }), { outline: false });
  }
  const deck = surface(60, 8, (u, v) =>
    new THREE.Vector3(xAt(u), sheer(u) - 0.18, (v * 2 - 1) * halfBeam(u) * 0.96));
  mesh(ship, deck, toon(0xffffff, { map: deckTexture, side: THREE.DoubleSide }), { outline: false });
}

function railing(ship) {
  const wood = toon(0x7a3d1d);
  for (const side of [1, -1]) {
    const top = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      const p = hullPoint(u, 0, side);
      top.push(p.clone().setY(p.y + 0.34));
      rod(ship, [p.x, p.y - 0.05, p.z], [p.x, p.y + 0.34, p.z], 0.04, wood, true);
    }
    mesh(ship, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(top), 100, 0.07, 8), toon(0xffe9b8));
  }
}

function portholes(ship, glow) {
  for (const side of [1, -1]) {
    for (const u of [0.22, 0.36, 0.5, 0.64]) {
      const p = hullPoint(u, 0.42, side);
      const g = new THREE.Group();
      g.position.copy(p);
      const ahead = hullPoint(u + 0.01, 0.42, side).sub(p);
      const down = hullPoint(u, 0.43, side).sub(p);
      const n = ahead.cross(down).normalize();
      if (n.z * side < 0) n.negate();
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      mesh(g, new THREE.TorusGeometry(0.19, 0.055, 10, 24), toon(0xf2c14e), { at: [0, 0, 0.04] });
      mesh(g, new THREE.CircleGeometry(0.17, 24), glow, { at: [0, 0, 0.035], outline: false });
      ship.add(g);
    }
  }
}

function whale(ship) {
  const g = new THREE.Group();
  g.position.set(BOW + 0.15, 1.55, 0);
  const skin = toon(0x3f8fd0);
  mesh(g, ball(1), skin, { scale: [1.15, 0.95, 1.02] });
  // Cream belly: the lower cap of a slightly larger sphere.
  mesh(g, new THREE.SphereGeometry(1.012, 32, 12, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), toon(0xfff1d0),
    { scale: [1.15, 0.95, 1.02], outline: false });
  for (const side of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(0.72, 0.18, 0.7 * side);
    eye.rotation.y = side > 0 ? Math.PI * 0.24 : Math.PI * 0.76;
    mesh(eye, ball(0.24, 24, 16), toon(0xffffff), { scale: [1, 1.15, 0.6] });
    mesh(eye, ball(0.14, 20, 14), toon(0x14101c), { at: [0, 0, 0.11], scale: [1, 1.15, 0.6], outline: false });
    mesh(eye, ball(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), { at: [0.05, 0.07, 0.19], outline: false });
    g.add(eye);
    mesh(g, ball(0.16, 16, 12), toon(0xff8f86), { at: [0.86, -0.16, 0.66 * side], scale: [0.7, 0.55, 0.45], outline: false });
    mesh(g, ball(0.5), skin, { at: [-0.15, -0.55, 0.98 * side], rot: [0.5 * side, 0.45 * side, -0.35], scale: [1, 0.22, 0.6] });
  }
  const smile = [];
  for (let i = 0; i <= 24; i++) {
    const a = -0.75 + (i / 24) * 1.5;
    const y = -0.42 + 0.22 * Math.pow(a / 0.75, 2);
    const r = Math.sqrt(1 - Math.pow(y / 0.95, 2)) * 1.02;
    smile.push(new THREE.Vector3(1.15 * r * Math.cos(a), y, 1.02 * r * Math.sin(a)));
  }
  mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smile), 48, 0.035, 8), toon(0x14101c), { outline: false });
  ship.add(g);

  // Matching tail at the stern.
  const tail = new THREE.Group();
  tail.position.set(STERN - 0.1, 0.9, 0);
  rod(tail, [0.2, 0, 0], [-0.7, 0.8, 0], 0.26, skin, true);
  for (const side of [1, -1]) {
    mesh(tail, ball(0.7), skin, { at: [-0.95, 1.1, 0.5 * side], rot: [-0.45 * side, 0.5 * side, -0.35], scale: [0.55, 0.2, 1] });
  }
  ship.add(tail);
}

function cabin(ship, glow) {
  const x = xAt(0.16);
  const floor = sheer(0.16) - 0.3;
  const g = new THREE.Group();
  g.position.set(x, floor, 0);
  mesh(g, box(1.9, 1.25, 2.1, 0.12), toon(0xfff1d0), { at: [0, 0.62, 0] });
  mesh(g, box(2.25, 0.2, 2.5, 0.08), toon(0x7a3d1d), { at: [0, 1.3, 0] });
  // Gabled roof running along the ship.
  const shape = new THREE.Shape([new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(0, 0.85)]);
  const roof = new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  mesh(g, roof, toon(0xe0584a), { at: [-1.1, 1.4, 0], rot: [0, Math.PI / 2, 0] });
  const frame = toon(0x7a3d1d);
  const window_ = (at, rotY) => {
    const w = new THREE.Group();
    w.position.set(...at);
    w.rotation.y = rotY;
    mesh(w, box(0.52, 0.56, 0.08), frame);
    mesh(w, new THREE.PlaneGeometry(0.4, 0.44), glow, { at: [0, 0, 0.05], outline: false });
    mesh(w, box(0.04, 0.44, 0.03), frame, { at: [0, 0, 0.06], outline: false });
    mesh(w, box(0.4, 0.04, 0.03), frame, { at: [0, 0, 0.06], outline: false });
    g.add(w);
  };
  for (const dx of [-0.45, 0.45]) { window_([dx, 0.72, 1.06], 0); window_([dx, 0.72, -1.06], Math.PI); }
  window_([0.96, 0.72, -0.55], Math.PI / 2);
  mesh(g, box(0.1, 0.9, 0.55), toon(0x2f8f83), { at: [0.96, 0.48, 0.4] });
  mesh(g, ball(0.05, 10, 8), toon(0xf2c14e), { at: [1.04, 0.48, 0.25] });
  ship.add(g);
}

// A sail bellies forward (+X) and is widest across Z.
function sailGeometry(width, height, belly) {
  return surface(24, 24, (s, t) => {
    const across = s * 2 - 1;
    const bulge = belly * (1 - across * across) * Math.sin(Math.PI * (0.12 + t * 0.76));
    const taper = 0.86 + 0.14 * t;
    return new THREE.Vector3(bulge, -t * height, across * (width / 2) * taper);
  });
}

function emblem(ctx, cx, cy, r, color) {
  // Original mark: a whale tail rising in front of an eight-point compass sun.
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const d = i % 2 ? r * 0.62 : r;
    ctx.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.08, cy + r * 0.55);
  ctx.quadraticCurveTo(cx - r * 0.06, cy + r * 0.05, cx - r * 0.12, cy - r * 0.02);
  ctx.quadraticCurveTo(cx - r * 0.65, cy - r * 0.02, cx - r * 0.66, cy - r * 0.45);
  ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.42, cx, cy - r * 0.15);
  ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.42, cx + r * 0.66, cy - r * 0.45);
  ctx.quadraticCurveTo(cx + r * 0.65, cy - r * 0.02, cx + r * 0.12, cy - r * 0.02);
  ctx.quadraticCurveTo(cx + r * 0.06, cy + r * 0.05, cx + r * 0.08, cy + r * 0.55);
  ctx.fill();
}

function sailMaterial(withEmblem) {
  const map = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#fff6df';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f8f83';
    ctx.fillRect(0, 0, w, h * 0.13);
    ctx.fillRect(0, h * 0.87, w, h * 0.13);
    ctx.strokeStyle = 'rgba(120,90,50,.18)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    if (withEmblem) {
      // The canvas is rotated a quarter turn on the sail, so draw the mark turned back.
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 2);
      emblem(ctx, 0, 0, w * 0.27, '#1d3f6e');
    }
  });
  return toon(0xffffff, { map, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 });
}

function masts(ship) {
  const wood = toon(0x8a4a24);
  const mast = (x, height, sails) => {
    const base = sheer(uAt(x)) - 0.2;
    mesh(ship, cyl(0.11, 0.19, height), wood, { at: [x, base + height / 2, 0] });
    mesh(ship, ball(0.17, 16, 12), toon(0xf2c14e), { at: [x, base + height, 0] });
    for (const s of sails) {
      const y = base + s.top;
      rod(ship, [x + 0.2, y, -s.width / 2 - 0.15], [x + 0.2, y, s.width / 2 + 0.15], 0.08, wood, true);
      mesh(ship, sailGeometry(s.width, s.height, s.belly), sailMaterial(s.emblem), { at: [x + 0.24, y - 0.04, 0], outline: false });
    }
    return base + height;
  };
  const mainTop = mast(-0.5, 7.0, [
    { top: 4.7, width: 4.2, height: 2.8, belly: 0.9, emblem: true },
    { top: 6.3, width: 2.6, height: 1.25, belly: 0.45 },
  ]);
  const foreTop = mast(2.3, 5.2, [{ top: 4.5, width: 2.8, height: 2.3, belly: 0.65 }]);

  // Rigging.
  const rope = toon(0x3b2a20);
  rod(ship, [-0.5, mainTop - 0.2, 0], [2.3, foreTop - 0.2, 0], 0.015, rope);
  rod(ship, [2.3, foreTop - 0.1, 0], [5.6, 3.0, 0], 0.015, rope);
  rod(ship, [-0.5, mainTop - 0.1, 0], [STERN + 0.2, sheer(0) + 0.3, 0], 0.015, rope);
  for (const side of [1, -1]) {
    for (const [x, top] of [[-0.5, mainTop - 1.2], [2.3, foreTop - 0.8]]) {
      for (const dx of [-0.55, -1.05]) {
        const p = hullPoint(uAt(x + dx), 0, side);
        rod(ship, [p.x, p.y + 0.3, p.z], [x, top, 0], 0.015, rope);
      }
    }
  }

  const flagGeometry = new THREE.PlaneGeometry(1.5, 0.95, 20, 8);
  const flagMap = canvasTexture(384, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1d3f6e';
    ctx.fillRect(0, 0, w, h);
    emblem(ctx, w / 2, h / 2, h * 0.4, '#ffffff');
  });
  const flag = mesh(ship, flagGeometry, toon(0xffffff, { map: flagMap, side: THREE.DoubleSide }), { outline: false });
  flag.position.set(-1.3, mainTop + 0.55, 0);
  rod(ship, [-0.5, mainTop, 0], [-0.5, mainTop + 1.1, 0], 0.035, wood);
  const rest = flagGeometry.attributes.position.array.slice();
  return (t) => {
    const p = flagGeometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const free = (0.75 - rest[i * 3]) / 1.5; // 0 at the pole, 1 at the loose end
      p.setZ(i, Math.sin(free * 7 - t * 6) * 0.16 * free);
    }
    p.needsUpdate = true;
    flagGeometry.computeVertexNormals();
  };
}

function lantern(ship, x, y, z, glow, lights) {
  mesh(ship, ball(0.13, 16, 12), glow, { at: [x, y, z], scale: [1, 1.2, 1] });
  mesh(ship, cyl(0.05, 0.14, 0.09, 8), toon(0x3b2a20), { at: [x, y + 0.18, z] });
  const light = new THREE.PointLight(0xffb347, 0, 6, 1.6);
  light.position.set(x, y, z);
  ship.add(light);
  lights.push(light);
}

function deckProps(ship, glow, lights) {
  const floor = (x) => sheer(uAt(x)) - 0.18;
  const barrel = (x, z) => {
    mesh(ship, cyl(0.24, 0.24, 0.55, 14), toon(0x9a5a2c), { at: [x, floor(x) + 0.28, z] });
    for (const dy of [0.12, 0.44]) mesh(ship, cyl(0.26, 0.26, 0.06, 14), toon(0x45424d), { at: [x, floor(x) + dy, z] });
  };
  barrel(0.7, 1.15); barrel(1.2, 1.2); barrel(-1.5, -1.25);
  mesh(ship, box(0.55, 0.55, 0.55), toon(0xc08a4a), { at: [0.8, floor(0.8) + 0.28, -1.15], rot: [0, 0.4, 0] });

  // Helm.
  const x = -1.9;
  rod(ship, [x, floor(x), 0], [x, floor(x) + 0.6, 0], 0.09, toon(0x7a3d1d), true);
  const wheel = new THREE.Group();
  wheel.position.set(x, floor(x) + 0.75, 0);
  wheel.rotation.y = Math.PI / 2;
  mesh(wheel, new THREE.TorusGeometry(0.34, 0.05, 8, 28), toon(0xb5722f));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    rod(wheel, [Math.cos(a) * -0.45, Math.sin(a) * -0.45, 0], [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0], 0.03, toon(0xb5722f));
  }
  ship.add(wheel);

  for (const side of [1, -1]) {
    for (const u of [0.08, 0.72]) {
      const p = hullPoint(u, 0, side);
      lantern(ship, p.x, p.y + 0.58, p.z, glow, lights);
    }
  }
  rod(ship, [BOW - 0.2, 2.1, 0], [5.9, 3.1, 0], 0.08, toon(0x8a4a24), true);
}

export function createShip() {
  const ship = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({ color: 0x8fd3e8, emissive: 0xffa630, emissiveIntensity: 0, roughness: 0.4 });
  const lights = [];
  hull(ship);
  railing(ship);
  portholes(ship, glow);
  whale(ship);
  cabin(ship, glow);
  const waveFlag = masts(ship);
  deckProps(ship, glow, lights);
  return {
    group: ship,
    update(t, night) {
      waveFlag(t);
      glow.emissiveIntensity = night * 2.2;
      for (const light of lights) light.intensity = night * 3;
    },
  };
}
