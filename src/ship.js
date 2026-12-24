import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod, canvasTexture } from './toon.js';

// One unit is about a metre. The ship points toward +X; the waterline is y = 0.
const STERN = -18;
const BOW = 17;
const AFT_WALL = -8.6; // where the raised stern deck ends
const FORE_WALL = 9; // where the raised bow deck starts
// Extra width, applied to the whole ship; round parts undo it.
const WIDEN = 1.25;
const Q_DECK = 9.9, MAIN_DECK = 5.9, F_DECK = 8.3;

const xAt = (u) => STERN + (BOW - STERN) * u;
const uAt = (x) => (x - STERN) / (BOW - STERN);
const smooth = THREE.MathUtils.smoothstep;
const halfBeam = (u) => {
  const t = u < 0.45 ? 0.3 * Math.pow((0.45 - u) / 0.45, 2) : Math.pow((u - 0.45) / 0.58, 2.6);
  return Math.max(0.2, 9 * (1 - t));
};
// Gunwale height: low in the middle, raised at both ends.
const sheer = (u) => 6.4 + 4 * (1 - smooth(u, 0.24, 0.31)) + 2.4 * smooth(u, 0.72, 0.8);
const keel = (u) => -2.4 + 5 * Math.pow(Math.max(0, u - 0.72) / 0.28, 2) + 2.4 * Math.pow(Math.max(0, 0.2 - u) / 0.2, 2);
const deckY = (x) => (x < AFT_WALL ? Q_DECK : x > FORE_WALL ? F_DECK : MAIN_DECK);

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

const tube = (points, radius, segments = 64) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)))), segments, radius, 8);

function planks(ctx, w, h, rows) {
  ctx.strokeStyle = 'rgba(70,30,10,.35)';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    const y = (r / rows) * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    for (let x = (r % 2) * 90 + 40; x < w; x += 170) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h / rows); ctx.stroke();
    }
  }
}

const hullTexture = canvasTexture(2048, 1024, (ctx, w, h) => {
  const band = (from, to, color) => { ctx.fillStyle = color; ctx.fillRect(0, from * h, w, (to - from) * h); };
  band(0, 0.07, '#8a4a24');
  band(0.07, 0.16, '#ffe9b8');
  band(0.16, 0.56, '#e8892f');
  band(0.56, 0.61, '#ffe9b8');
  band(0.61, 1, '#a8382f');
  planks(ctx, w, h, 32);
});

const plankTexture = (base, rows) => canvasTexture(1024, 512, (ctx, w, h) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  planks(ctx, w, h, rows);
});

function hull(ship) {
  const skin = toon(0xffffff, { map: hullTexture, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    // Mirroring flips the winding, so walk v backwards on one side to keep normals outward.
    const g = surface(160, 32, (u, v) => hullPoint(u, side > 0 ? v : 1 - v, side));
    if (side < 0) g.attributes.uv.array.forEach((value, i, arr) => { if (i % 2) arr[i] = 1 - value; });
    mesh(ship, g, skin);
    // Raised ledges that follow the hull.
    for (const [v, r, color] of [[0.13, 0.13, 0x7a3d1d], [0.42, 0.11, 0x7a3d1d], [0.62, 0.15, 0xffe9b8]]) {
      const line = [];
      for (let i = 0; i <= 80; i++) line.push(hullPoint(i / 80, v, side * 1.004));
      mesh(ship, tube(line, r, 200), toon(color), { outline: false });
    }
  }
  for (const u of [0, 1]) {
    const g = surface(1, 32, (s, v) => hullPoint(u, v, s ? -1 : 1));
    mesh(ship, g, toon(0xc96f28, { side: THREE.DoubleSide }), { outline: false });
  }
  const deckMat = toon(0xffffff, { map: plankTexture('#d9a15c', 22), side: THREE.DoubleSide });
  const wallMat = toon(0xffffff, { map: plankTexture('#b5662c', 10), side: THREE.DoubleSide });
  for (const [from, to, y] of [[STERN, AFT_WALL, Q_DECK], [AFT_WALL, FORE_WALL, MAIN_DECK], [FORE_WALL, BOW, F_DECK]]) {
    const g = surface(48, 6, (u, v) => {
      const x = from + (to - from) * u;
      return new THREE.Vector3(x, y, (v * 2 - 1) * halfBeam(uAt(x)) * 0.97);
    });
    mesh(ship, g, deckMat, { outline: false });
  }
  for (const [x, low, high] of [[AFT_WALL, MAIN_DECK, Q_DECK], [FORE_WALL, MAIN_DECK, F_DECK]]) {
    const w = halfBeam(uAt(x)) * 1.94;
    mesh(ship, box(0.24, high - low, w), wallMat, { at: [x, (low + high) / 2, 0] });
    mesh(ship, box(0.45, 0.2, w), toon(0x7a3d1d), { at: [x, high, 0] });
  }
}

function railing(ship) {
  const post = toon(0x7a3d1d);
  for (const side of [1, -1]) {
    const top = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const p = hullPoint(u, 0, side);
      top.push(p.clone().setY(p.y + 0.6));
      if (i % 2 === 0) rod(ship, [p.x, p.y - 0.1, p.z], [p.x, p.y + 0.6, p.z], 0.1, post, true);
    }
    mesh(ship, tube(top, 0.17, 240), toon(0xffe9b8));
  }
}

// A straight run of balustrade between two points at deck level.
function balustrade(parent, a, b, count) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  for (let i = 0; i <= count; i++) {
    const p = start.clone().lerp(end, i / count);
    rod(parent, [p.x, p.y, p.z], [p.x, p.y + 0.9, p.z], 0.08, toon(0x7a3d1d), true);
  }
  rod(parent, [a[0], a[1] + 0.95, a[2]], [b[0], b[1] + 0.95, b[2]], 0.13, toon(0xffe9b8), true);
}

// An arched window facing +Z before rotation.
function window_(parent, glow, at, rotY, w = 1, h = 1.3) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = rotY;
  const arch = (width, height) => {
    const s = new THREE.Shape();
    s.moveTo(-width / 2, -height / 2);
    s.lineTo(width / 2, -height / 2);
    s.lineTo(width / 2, height / 2 - width / 2);
    s.absarc(0, height / 2 - width / 2, width / 2, 0, Math.PI, false);
    return s;
  };
  mesh(g, new THREE.ExtrudeGeometry(arch(w + 0.28, h + 0.28), { depth: 0.12, bevelEnabled: false }), toon(0x6b3218));
  mesh(g, new THREE.ShapeGeometry(arch(w, h)), glow, { at: [0, 0, 0.13], outline: false });
  mesh(g, box(0.08, h, 0.06), toon(0x6b3218), { at: [0, 0, 0.15], outline: false });
  mesh(g, box(w, 0.08, 0.06), toon(0x6b3218), { at: [0, 0, 0.15], outline: false });
  parent.add(g);
}

function portholes(ship, glow) {
  for (const side of [1, -1]) {
    for (const [v, us] of [[0.3, [0.1, 0.19, 0.38, 0.47, 0.56, 0.65]], [0.52, [0.15, 0.27, 0.43, 0.6]]]) {
      for (const u of us) {
        const p = hullPoint(u, v, side);
        const ahead = hullPoint(u + 0.01, v, side).sub(p);
        const down = hullPoint(u, v + 0.01, side).sub(p);
        const n = ahead.cross(down).normalize();
        if (n.z * side < 0) n.negate();
        const g = new THREE.Group();
        g.position.copy(p);
        g.scale.setScalar(1.3);
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        mesh(g, new THREE.TorusGeometry(0.46, 0.13, 10, 24), toon(0xf2c14e), { at: [0, 0, 0.09] });
        mesh(g, new THREE.CircleGeometry(0.42, 24), glow, { at: [0, 0, 0.08], outline: false });
        ship.add(g);
      }
    }
  }
}

function lantern(ship, x, y, z, glow, lights, size = 1) {
  mesh(ship, ball(0.32 * size, 16, 12), glow, { at: [x, y, z], scale: [1, 1.25, 1] });
  mesh(ship, cyl(0.12 * size, 0.38 * size, 0.24 * size, 8), toon(0x3b2a20), { at: [x, y + 0.45 * size, z] });
  mesh(ship, cyl(0.28 * size, 0.18 * size, 0.16 * size, 8), toon(0x3b2a20), { at: [x, y - 0.42 * size, z] });
  if (lights) {
    const light = new THREE.PointLight(0xffb347, 0, 14, 1.4);
    light.position.set(x, y, z);
    ship.add(light);
    lights.push(light);
  }
}

// The stern is what the player sees most, so it carries the most detail.
function sternGallery(ship, glow, lights) {
  const back = STERN - 0.05;
  const face = -Math.PI / 2;
  for (const z of [-4.5, -3, -1.5, 0, 1.5, 3, 4.5]) window_(ship, glow, [back, 7.6, z], face, 1, 1.8);
  for (const z of [-3.6, -1.8, 1.8, 3.6]) window_(ship, glow, [back, 4.5, z], face, 0.9, 1.3);

  // Balcony under the windows.
  mesh(ship, box(1.5, 0.35, 12), toon(0x7a3d1d), { at: [back - 0.65, 6.2, 0] });
  balustrade(ship, [back - 1.3, 6.35, -5.9], [back - 1.3, 6.35, 5.9], 20);
  for (const z of [-5, -2.7, 2.7, 5]) rod(ship, [back, 5.1, z], [back - 1.2, 6.1, z], 0.18, toon(0x7a3d1d), true);

  // Trim above the windows and a name board.
  mesh(ship, box(0.4, 0.3, 12.4), toon(0xffe9b8), { at: [back - 0.1, 8.95, 0] });
  const name = canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#1d3f6e'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 58px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('VOYAGE', w / 2, h / 2 + 3);
  });
  mesh(ship, new THREE.PlaneGeometry(6, 1.1), toon(0xffffff, { map: name }), { at: [back - 0.3, 9.65, 0], rot: [0, face, 0], outline: false });

  // Paw medallion and rudder.
  const medal = new THREE.Group();
  medal.position.set(back - 0.1, 3.4, 0);
  medal.scale.set(1.35 / WIDEN, 1.35, 1.35); // local x runs across the ship
  medal.rotation.y = face;
  mesh(medal, new THREE.CircleGeometry(1.05, 40), toon(0x1d3f6e), { outline: false });
  mesh(medal, new THREE.TorusGeometry(1.08, 0.14, 10, 40), toon(0xf2c14e));
  mesh(medal, ball(0.42), toon(0xffc93c), { at: [0, -0.22, 0.05], scale: [1.2, 1, 0.35] });
  for (const [px, py] of [[-0.6, 0.2], [-0.22, 0.55], [0.22, 0.55], [0.6, 0.2]]) {
    mesh(medal, ball(0.2), toon(0xffc93c), { at: [px, py, 0.05], scale: [1, 1.2, 0.4] });
  }
  ship.add(medal);
  mesh(ship, box(1.5, 4.8, 0.45), toon(0x7a3d1d), { at: [STERN - 0.55, 0, 0] });

  // A striped tail curling up from one corner, clear of the windows.
  const curve = new THREE.CatmullRomCurve3([[-17.5, 2.4, 6], [-20.6, 2.7, 7.4], [-22.2, 5.6, 8.4], [-21.6, 9, 8.9], [-19.8, 10.2, 8.6]]
    .map((p) => new THREE.Vector3(...p)));
  const tail = new THREE.TubeGeometry(curve, 80, 1.25, 16);
  const thick = (s) => 1 - 0.55 * s;
  const tp = tail.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < tp.count; i++) {
    const s = Math.floor(i / 17) / 80, c = curve.getPointAt(s);
    v.fromBufferAttribute(tp, i).sub(c).multiplyScalar(thick(s)).add(c);
    tp.setXYZ(i, v.x, v.y, v.z);
  }
  mesh(ship, tail, toon(0xf59a3a));
  for (const s of [0.25, 0.45, 0.65, 0.85]) {
    const ring = mesh(ship, new THREE.TorusGeometry(1.25 * thick(s), 0.14, 8, 24), toon(0xc9601d), { at: curve.getPointAt(s).toArray(), outline: false });
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(s));
  }
  mesh(ship, ball(0.75), toon(0xfff1d0), { at: curve.getPointAt(1).toArray() });

  for (const z of [-6, 6]) {
    rod(ship, [STERN + 0.1, 10.4, z], [STERN - 0.2, 12, z], 0.16, toon(0x3b2a20), true);
    lantern(ship, STERN - 0.2, 12.6, z, glow, lights, 1.8);
  }
}

function cabin(ship, glow, lights) {
  const g = new THREE.Group();
  g.position.set(-13.8, Q_DECK, 0);
  mesh(g, box(4.6, 3.2, 5.8, 0.2), toon(0xfff1d0), { at: [0, 1.6, 0] });
  mesh(g, box(5.4, 0.4, 6.8, 0.15), toon(0xe0584a), { at: [0, 3.4, 0] });
  mesh(g, box(3.6, 0.5, 4.6, 0.2), toon(0xc94a40), { at: [0, 3.8, 0] });
  for (const x of [-2.3, 2.3]) {
    for (const z of [-2.9, 2.9]) mesh(g, box(0.26, 3.2, 0.26), toon(0x7a3d1d), { at: [x, 1.6, z] });
  }
  for (const x of [-1.2, 1.2]) {
    window_(g, glow, [x, 1.7, 2.9], 0);
    window_(g, glow, [x, 1.7, -2.9], Math.PI);
  }
  for (const z of [-1.7, 0, 1.7]) window_(g, glow, [-2.3, 1.7, z], -Math.PI / 2);
  for (const z of [-1.9, 1.9]) window_(g, glow, [2.3, 1.7, z], Math.PI / 2);
  mesh(g, box(0.2, 2.3, 1.3), toon(0x2f8f83), { at: [2.36, 1.15, 0] });
  mesh(g, ball(0.11, 10, 8), toon(0xf2c14e), { at: [2.52, 1.15, 0.4] });
  g.scale.set(1.1, 1, 1.45);
  ship.add(g);
  const upper = new THREE.Group();
  upper.position.set(-14.4, Q_DECK + 4, 0);
  mesh(upper, box(3.6, 2.6, 5.2, 0.2), toon(0xfff1d0), { at: [0, 1.3, 0] });
  mesh(upper, box(4.4, 0.4, 6.2, 0.15), toon(0xe0584a), { at: [0, 2.8, 0] });
  mesh(upper, box(2.6, 0.5, 4, 0.2), toon(0xc94a40), { at: [0, 3.2, 0] });
  for (const z of [-1.6, 0, 1.6]) window_(upper, glow, [-1.8, 1.4, z], -Math.PI / 2);
  for (const x of [-0.8, 0.8]) {
    window_(upper, glow, [x, 1.4, 2.6], 0);
    window_(upper, glow, [x, 1.4, -2.6], Math.PI);
  }
  window_(upper, glow, [1.8, 1.4, 0], Math.PI / 2);
  ship.add(upper);
  lantern(ship, -10.6, Q_DECK + 2.7, 2, glow, lights, 0.8);
}

function stairs(ship, fromX, toX, fromY, toY, z) {
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const x = fromX + (toX - fromX) * ((i + 0.5) / steps);
    const top = fromY + (toY - fromY) * ((i + 1) / steps);
    mesh(ship, box(Math.abs(toX - fromX) / steps + 0.04, top - fromY, 2.4), toon(i % 2 ? 0xb5722f : 0xc98a45), { at: [x, (fromY + top) / 2, z] });
  }
  for (const dz of [-1.25, 1.25]) rod(ship, [fromX, fromY + 1, z + dz], [toX, toY + 1, z + dz], 0.1, toon(0x7a3d1d), true);
}

function deckProps(ship, glow, lights) {
  for (const z of [-5.6, 5.6]) stairs(ship, -3.6, AFT_WALL, MAIN_DECK, Q_DECK, z);
  for (const z of [-4.4, 4.4]) stairs(ship, 5.6, FORE_WALL, MAIN_DECK, F_DECK, z);
  for (const side of [-1, 1]) balustrade(ship, [AFT_WALL, Q_DECK, side * 0.2], [AFT_WALL, Q_DECK, side * 4.2], 7);

  // Doors in the two bulkheads.
  for (const [x, dir, y] of [[AFT_WALL, 1, MAIN_DECK], [FORE_WALL, -1, MAIN_DECK]]) {
    mesh(ship, box(0.2, 1.4, 1.3), toon(0x2f8f83), { at: [x + dir * 0.16, y + 0.7, 0] });
    for (const z of [-1.7, 1.7]) window_(ship, glow, [x + dir * 0.1, y + 0.85, z], dir * Math.PI / 2, 0.55, 0.8);
  }

  const barrel = (x, z) => {
    const y = deckY(x);
    mesh(ship, cyl(0.5, 0.5, 1.15, 14), toon(0x9a5a2c), { at: [x, y + 0.58, z] });
    for (const dy of [0.25, 0.9]) mesh(ship, cyl(0.54, 0.54, 0.12, 14), toon(0x45424d), { at: [x, y + dy, z] });
  };
  [[0.8, 6.8], [1.9, 7], [-2, -7], [-9.6, 5.8], [-9.6, -5.8], [12, 3]].forEach(([x, z]) => barrel(x, z));
  for (const [x, z, s, r] of [[2.6, -6.4, 1.6, 0.4], [4.2, -6.2, 1.2, -0.2], [-2.4, 6.6, 1.4, 0.2]]) {
    mesh(ship, box(s, s, s), toon(0xc08a4a), { at: [x, deckY(x) + s / 2, z], rot: [0, r, 0] });
  }
  // Cargo hatch.
  mesh(ship, box(4, 0.4, 5), toon(0x7a3d1d), { at: [2.6, MAIN_DECK + 0.2, 0] });
  for (const z of [-1.6, -0.55, 0.55, 1.6]) mesh(ship, box(3.6, 0.12, 0.24), toon(0x3b2a20), { at: [2.6, MAIN_DECK + 0.45, z], outline: false });

  // Helm on the stern deck.
  const helmX = -9.8;
  rod(ship, [helmX, Q_DECK, 0], [helmX, Q_DECK + 1, 0], 0.22, toon(0x7a3d1d), true);
  const wheel = new THREE.Group();
  wheel.position.set(helmX, Q_DECK + 1.3, 0);
  wheel.rotation.y = Math.PI / 2;
  mesh(wheel, new THREE.TorusGeometry(0.75, 0.11, 8, 32), toon(0xb5722f));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    rod(wheel, [Math.cos(a) * -1, Math.sin(a) * -1, 0], [Math.cos(a), Math.sin(a), 0], 0.07, toon(0xb5722f), true);
  }
  ship.add(wheel);

  // Anchors on both bows.
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.copy(hullPoint(0.83, 0.3, side)).add(new THREE.Vector3(0, 0, side * 0.35));
    const iron = toon(0x45424d);
    rod(g, [0, -1.1, 0], [0, 0.9, 0], 0.15, iron, true);
    rod(g, [-0.6, 0.55, 0], [0.6, 0.55, 0], 0.12, iron, true);
    mesh(g, new THREE.TorusGeometry(0.75, 0.16, 8, 24, Math.PI), iron, { at: [0, -0.4, 0], rot: [0, 0, Math.PI] });
    mesh(g, new THREE.TorusGeometry(0.28, 0.08, 8, 20), iron, { at: [0, 1.15, 0] });
    g.scale.setScalar(1.5);
    ship.add(g);
  }
  for (const side of [-1, 1]) {
    for (const u of [0.33, 0.69]) {
      const p = hullPoint(u, 0, side);
      lantern(ship, p.x, p.y + 1.15, p.z, glow, null, 0.8);
    }
  }
}

// The figurehead: a cat laughing until it cries.
function cat(ship) {
  const R = 3.5;
  const g = new THREE.Group();
  g.position.set(BOW + 3.4, 9.8, 0);
  g.scale.set(1.5, 1.5, 1.5 / WIDEN);
  g.rotation.z = 0.24;
  const fur = toon(0xf9a53c, { emissive: 0x2a1400 }), stripe = toon(0xd06a1c), cream = toon(0xfff3da), dark = toon(0x2a1218), pink = toon(0xf27f8d);
  const water = toon(0x55c8f5, { emissive: 0x0d4f75 });
  const scale = [1, 0.94, 1.08];
  // A point on the head: yaw turns around from the nose, pitch goes up.
  const on = (yaw, pitch, lift = 1) => new THREE.Vector3(
    Math.cos(pitch) * Math.cos(yaw) * R * scale[0] * lift,
    Math.sin(pitch) * R * scale[1] * lift,
    Math.cos(pitch) * Math.sin(yaw) * R * scale[2] * lift);
  const curve = (points, radius, material, lift = 1.012, outline = false) =>
    mesh(g, tube(points.map(([y, p]) => on(y, p, lift)), radius, 40), material, { outline });
  const patch = (point, material, lift) => mesh(g, surface(32, 12, (s, t) => on(...point(s * 2 - 1, t), lift)),
    Object.assign(material.clone(), { side: THREE.DoubleSide }), { outline: false });

  mesh(g, ball(R, 64, 48), fur, { scale });

  for (const side of [1, -1]) {
    // Ears.
    const ear = new THREE.Group();
    ear.position.copy(on(side * 1.15, 0.92, 0.9));
    ear.rotation.x = side * 0.55;
    mesh(ear, new THREE.ConeGeometry(1.35, 2.5, 24), fur, { at: [0, 1, 0], scale: [0.6, 1, 1] });
    mesh(ear, new THREE.ConeGeometry(0.8, 1.6, 24), pink, { at: [0.42, 0.85, 0], scale: [0.45, 1, 1], outline: false });
    g.add(ear);

    // Eyes squeezed shut, brows raised.
    curve([[side * 0.62, 0.17], [side * 0.45, 0.33], [side * 0.3, 0.36], [side * 0.15, 0.2]], 0.15, dark, 1.02);
    curve([[side * 0.58, 0.47], [side * 0.38, 0.58], [side * 0.18, 0.52]], 0.09, stripe, 1.015);

    // Big tears bursting from the outer corners.
    const tear = new THREE.LatheGeometry(
      [[0, -0.75], [0.3, -0.68], [0.52, -0.42], [0.55, -0.15], [0.4, 0.2], [0.2, 0.55], [0, 0.95]].map((p) => new THREE.Vector2(...p)), 24);
    const drop = mesh(g, tear, water, { at: on(side * 0.78, 0.02, 1.08).toArray(), rot: [side * -0.75, 0, 0] });
    mesh(drop, ball(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), { at: [0.45, -0.3, side * 0.12], outline: false });
    mesh(g, ball(0.27), water, { at: on(side * 1.02, -0.14, 1.12).toArray() });
    curve([[side * 0.64, 0.14], [side * 0.72, 0.05], [side * 0.76, -0.02]], 0.17, water, 1.02);

    // Muzzle and whiskers.
    mesh(g, ball(0.82), cream, { at: on(side * 0.17, -0.11, 0.93).toArray(), scale: [0.7, 0.7, 1] });
    for (const lift of [-0.05, -0.2, -0.35]) {
      mesh(g, tube([on(side * 0.42, -0.14 + lift * 0.4, 1.03), on(side * 0.95, -0.2 + lift, 1.34)], 0.045, 8), cream, { outline: false });
    }
    // Stripes on the sides and back, visible from behind.
    for (const pitch of [0.05, -0.2, -0.45]) curve([[side * 1.45, pitch], [side * 1.8, pitch + 0.05], [side * 2.2, pitch]], 0.14, stripe, 1.0);
  }
  for (const yaw of [-0.3, 0, 0.3]) {
    curve([[yaw * 0.7, 0.72], [yaw, 1.0], [yaw * 1.4, 1.25]], 0.13, stripe, 1.0);
    curve([[Math.PI + yaw, 1.15], [Math.PI + yaw * 1.3, 0.75], [Math.PI + yaw, 0.35]], 0.18, stripe, 1.0);
  }

  // Wide open laughing mouth: flat on top, round below.
  const half = 0.66, top = -0.33, depth = 0.7;
  const lip = (s) => top - depth * Math.sqrt(Math.max(0, 1 - s * s));
  patch((s, t) => [s * half, top + (lip(s) - top) * t], dark, 1.012);
  patch((s, t) => [s * half * 0.9, top - 0.015 - 0.09 * t * Math.sqrt(1 - s * s)], cream, 1.022);
  patch((s, t) => [s * half * 0.55, lip(s * 0.55) + 0.03 + 0.2 * (1 - t) * (1 - s * s)], pink, 1.024);
  curve(Array.from({ length: 17 }, (_, i) => [(i / 8 - 1) * half, lip(i / 8 - 1)]), 0.08, stripe, 1.015);
  curve(Array.from({ length: 9 }, (_, i) => [(i / 4 - 1) * half, top]), 0.07, stripe, 1.015);
  mesh(g, ball(0.3), pink, { at: on(0, -0.04, 1.09).toArray(), scale: [0.8, 0.7, 1.25] });
  ship.add(g);

  // Neck, collar with a bell, and paws gripping the bow.
  const neck = mesh(ship, cyl(3.3, 1.7, 5.4, 24), fur, { at: [BOW + 0.5, 6.4, 0], rot: [0, 0, -0.6] });
  mesh(neck, new THREE.TorusGeometry(2.92, 0.45, 12, 40), toon(0xd8433b), { at: [0, 1, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(ship, ball(1), toon(0xf2c14e), { at: [BOW + 4.6, 4.3, 0] });
  for (const side of [1, -1]) {
    const paw = hullPoint(0.93, 0.08, side);
    mesh(ship, ball(1.5), fur, { at: [paw.x, paw.y, paw.z + side * 0.3], scale: [1.1, 0.8, 0.8] });
    for (const dx of [-0.8, 0, 0.8]) mesh(ship, ball(0.5), cream, { at: [paw.x + dx, paw.y - 0.8, paw.z + side * 1.2] });
  }
}

// Draws your picture inside a ring, over crossed bones.
const logoImage = new Image();
logoImage.src = '/jolly.png';
function jollyTexture(width, height, background, mirrored, decorate) {
  const texture = canvasTexture(width, height, () => {});
  const draw = () => {
    const ctx = texture.image.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (mirrored) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    decorate?.(ctx, width, height);
    const cx = width / 2, cy = height / 2, r = Math.min(width, height) * 0.33;
    // Dark bones on the pale sail, pale bones on the black flag.
    ctx.strokeStyle = ctx.fillStyle = background === '#15131d' ? '#f7f1e1' : '#2a2230';
    ctx.lineCap = 'round';
    for (const dir of [1, -1]) {
      const dx = r * 1.35, dy = r * 1.05 * dir;
      ctx.lineWidth = r * 0.24;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      for (const end of [1, -1]) {
        for (const off of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(cx + end * dx + off * r * 0.1, cy + end * dy - off * end * dir * r * 0.13, r * 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (logoImage.complete && logoImage.naturalWidth) {
      ctx.drawImage(logoImage, 60, 40, 656, 616, cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.lineWidth = r * 0.09;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    texture.needsUpdate = true;
  };
  draw();
  logoImage.addEventListener('load', draw);
  return texture;
}

// A sail bellies forward (+X) and is widest across Z.
function sailGeometry(width, height, belly) {
  return surface(32, 24, (s, t) => {
    const across = s * 2 - 1;
    const bulge = belly * (1 - across * across) * Math.sin(Math.PI * (0.12 + t * 0.76));
    return new THREE.Vector3(bulge, -t * height, across * (width / 2) * (0.86 + 0.14 * t));
  });
}

function stripes(ctx, w, h) {
  ctx.fillStyle = '#2f8f83';
  ctx.fillRect(0, 0, w, h * 0.1);
  ctx.fillRect(0, h * 0.9, w, h * 0.1);
  ctx.strokeStyle = 'rgba(120,90,50,.2)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= w; x += w / 8) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
}

// One mesh per face, so the picture reads the right way from front and back.
function twoFaced(parent, geometry, textureFor, at) {
  for (const [side, mirrored] of [[THREE.FrontSide, false], [THREE.BackSide, true]]) {
    const map = textureFor(mirrored);
    const material = toon(0xffffff, { map, side, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 });
    mesh(parent, geometry, material, { at, outline: false }).receiveShadow = false;
  }
}

function masts(ship) {
  const wood = toon(0x8a4a24);
  const plain = canvasTexture(512, 512, (ctx, w, h) => { ctx.fillStyle = '#fff6df'; ctx.fillRect(0, 0, w, h); stripes(ctx, w, h); });
  const mast = (x, base, top, sails) => {
    mesh(ship, cyl(0.45, 0.8, top - base), wood, { at: [x, (base + top) / 2, 0] });
    mesh(ship, ball(0.45, 16, 12), toon(0xf2c14e), { at: [x, top, 0] });
    for (const s of sails) {
      const yard = x + (s.logo ? -3 : 0.55);
      rod(ship, [yard, s.top, -s.width / 2 - 0.5], [yard, s.top, s.width / 2 + 0.5], 0.23, wood, true);
      if (s.logo) rod(ship, [x, s.top, 0], [yard, s.top, 0], 0.18, wood, true);
      const at = [yard + 0.1, s.top - 0.1, 0];
      const geometry = sailGeometry(s.width, s.height, s.belly);
      if (s.logo) twoFaced(ship, geometry, (mirrored) => jollyTexture(1024, Math.round(1024 * s.height / (s.width * WIDEN)), '#fff6df', mirrored, stripes), at);
      else mesh(ship, geometry, toon(0xffffff, { map: plain, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: plain, emissiveIntensity: 0.07 }), { at, outline: false }).receiveShadow = false;
    }
  };
  mast(-1, MAIN_DECK, 48, [
    { top: 35, width: 20, height: 14, belly: 1.6, logo: true },
    { top: 44.5, width: 12.5, height: 7, belly: 2 },
  ]);
  mast(11, F_DECK, 39, [
    { top: 30, width: 14, height: 11, belly: 2.8 },
    { top: 37, width: 9, height: 5, belly: 1.4 },
  ]);

  // Crow's nest.
  mesh(ship, cyl(2, 1.5, 1.6, 20), toon(0xb5662c), { at: [-1, 36.4, 0] });
  mesh(ship, new THREE.TorusGeometry(2, 0.18, 8, 32), toon(0xffe9b8), { at: [-1, 37.3, 0], rot: [Math.PI / 2, 0, 0] });

  const rope = toon(0x3b2a20);
  rod(ship, [-1, 47.5, 0], [11, 38.7, 0], 0.05, rope);
  rod(ship, [11, 38.5, 0], [BOW, 11, 0], 0.05, rope);
  for (const z of [-6, 6]) rod(ship, [-1, 47.5, 0], [STERN + 0.6, 10.4, z], 0.05, rope);
  // Rope ladders.
  for (const side of [1, -1]) {
    for (const [x, top] of [[-1, 36], [11, 28]]) {
      const feet = [x - 1.6, x - 3.2].map((fx) => hullPoint(uAt(fx), 0, side).add(new THREE.Vector3(0, 0.6, 0)));
      const head = new THREE.Vector3(x, top, side * 0.3);
      for (const foot of feet) rod(ship, foot.toArray(), head.toArray(), 0.055, rope);
      for (let k = 0.08; k < 0.9; k += 0.07) {
        rod(ship, feet[0].clone().lerp(head, k).toArray(), feet[1].clone().lerp(head, k).toArray(), 0.035, rope);
      }
    }
  }

  // Jolly roger.
  rod(ship, [-1, 48, 0], [-1, 55, 0], 0.18, wood);
  const flag = new THREE.PlaneGeometry(5.4, 3.7, 32, 12);
  const flagPivot = new THREE.Group();
  flagPivot.userData.dynamic = true;
  flagPivot.position.set(-1, 52.2, 0);
  flagPivot.scale.setScalar(1.55);
  flagPivot.rotation.y = 1.1;
  ship.add(flagPivot);
  twoFaced(flagPivot, flag, (mirrored) => jollyTexture(768, 526, '#15131d', mirrored), [-2.8, 0, 0]);
  const rest = flag.attributes.position.array.slice();
  return (t) => {
    const p = flag.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const free = (2.7 - rest[i * 3]) / 5.4; // 0 at the pole, 1 at the loose end
      p.setZ(i, Math.sin(free * 7 - t * 5) * 0.5 * free);
    }
    p.needsUpdate = true;
    flag.computeVertexNormals();
  };
}

export function createShip() {
  const ship = new THREE.Group();
  const glow = new THREE.MeshStandardMaterial({ color: 0x8fd3e8, emissive: 0xffa630, emissiveIntensity: 0, roughness: 0.4 });
  const lights = [];
  hull(ship);
  railing(ship);
  portholes(ship, glow);
  sternGallery(ship, glow, lights);
  cabin(ship, glow, lights);
  deckProps(ship, glow, lights);
  cat(ship);
  const waveFlag = masts(ship);
  ship.scale.z = WIDEN;
  return {
    group: ship,
    update(t, night) {
      waveFlag(t);
      glow.emissiveIntensity = night * 1.6;
      for (const light of lights) light.intensity = night * 10;
    },
  };
}
