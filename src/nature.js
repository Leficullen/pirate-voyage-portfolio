// Terrain, plants and rocks.
import * as THREE from 'three';
import { toon, mesh, ball, cyl } from './toon.js';

let seed = 11;
export const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// The coastline wobble. The sea shader uses the same formula to draw surf along the shore.
export const coast = (a) => 1 + 0.08 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1);

const bumps = (x, z) => Math.sin(x * 0.11) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.27 + z * 0.21) + 0.25 * Math.sin(x * 0.6 - z * 0.53);

// Height of the ground at a point, given the island's radius and optional mountain.
export function heightAt(x, z, radius, peak = 0) {
  const a = Math.atan2(z, x);
  const t = Math.hypot(x, z) / (radius * coast(a));
  if (t >= 1) return Math.max(-7, -(t - 1) * 45);
  const beach = THREE.MathUtils.smoothstep(1 - t, 0, 0.16) * 2.6;
  const inland = THREE.MathUtils.smoothstep(1 - t, 0.18, 0.34) * (3.4 + bumps(x, z) * 0.9);
  const rise = Math.pow(Math.max(0, 1 - t / 0.68), 1.25) * peak;
  return beach + inland + rise * (1 + 0.16 * Math.sin(a * 5 + t * 9) + 0.09 * Math.sin(a * 11 - t * 23));
}

const groundMaterial = toon(0xffffff, { vertexColors: true });

// A faceted landscape painted by height and steepness.
export function terrain(radius, peak = 0) {
  const rings = 46, around = 128;
  const point = (i, j) => {
    const t = (i / rings) * 1.22, a = (j / around) * Math.PI * 2;
    const jitter = i && i < rings ? (Math.sin(i * 12.9 + (j % around) * 78.2) * 0.5) * (radius / rings) * 0.5 : 0;
    const d = t * radius * coast(a) + jitter;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    return new THREE.Vector3(x, heightAt(x, z, radius, peak), z);
  };
  const positions = [], colors = [];
  const color = new THREE.Color();
  const triangle = (a, b, c) => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const y = (a.y + b.y + c.y) / 3;
    const steep = 1 - Math.abs(normal.y);
    if (y < 0.3) color.set('#d9bd80');
    else if (y < 3) color.set('#f6dc98');
    else if (peak && y > peak * 0.74) color.set('#f4f8ff');
    else if (steep > 0.3) color.set(y > peak * 0.45 && peak ? '#8d8798' : '#a8876c');
    else color.set(y > 6.6 ? '#4fa548' : '#74c355');
    color.offsetHSL(0, 0, (random() - 0.5) * 0.045);
    for (const p of [a, b, c]) { positions.push(p.x, p.y, p.z); colors.push(color.r, color.g, color.b); }
  };
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < around; j++) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      if (i) triangle(a, d, b);
      triangle(d, c, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial);
  m.receiveShadow = m.castShadow = true;
  return m;
}

// A palm frond: a long blade that arches up and droops, with a ragged edge.
function frondGeometry(length) {
  const positions = [], uvs = [], index = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const x = s * length, y = Math.sin(s * Math.PI * 0.85) * length * 0.22 - s * s * length * 0.3;
    const w = Math.sin(Math.PI * Math.min(0.98, s * 0.9 + 0.08)) * length * 0.16 * (i % 2 ? 1 : 0.6);
    positions.push(x, y - w * 0.45, -w, x, y, 0, x, y - w * 0.45, w);
    uvs.push(s, 0, s, 0.5, s, 1);
    if (i < n) {
      const a = i * 3, b = a + 3;
      index.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function palm(group, x, y, z, size = 1) {
  const lean = random() * Math.PI * 2;
  const h = (13 + random() * 6) * size;
  const top = new THREE.Vector3(x + Math.cos(lean) * 4 * size, y + h, z + Math.sin(lean) * 4 * size);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y - 0.5, z), new THREE.Vector3(x, y + h * 0.65, z), top);
  for (let i = 0; i < 11; i++) { // stacked segments give a ringed trunk
    const a = curve.getPoint(i / 11), b = curve.getPoint((i + 1) / 11);
    const r = (0.85 - i * 0.042) * size;
    const piece = mesh(group, cyl(r * 0.82, r, a.distanceTo(b) * 1.08, 9), toon(i % 2 ? 0xa9743f : 0x96632f), { at: a.clone().lerp(b, 0.5).toArray() });
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
  for (let i = 0; i < 9; i++) {
    const frond = mesh(group, frondGeometry((7.5 + random() * 2.5) * size),
      toon(i % 2 ? 0x45b35c : 0x2f9450, { side: THREE.DoubleSide }), { at: top.toArray(), outline: false });
    frond.rotation.set(0, (i / 9) * Math.PI * 2 + random() * 0.4, (i % 3) * 0.22 - 0.05, 'YZX');
  }
  for (let i = 0; i < 3; i++) {
    mesh(group, ball(0.75 * size, 12, 8), toon(0x7a4a22), { at: [top.x + Math.cos(i * 2.1) * 0.8 * size, top.y - 0.9 * size, top.z + Math.sin(i * 2.1) * 0.8 * size] });
  }
}

export function rock(group, x, y, z, size, color = 0x928d9e) {
  const g = new THREE.IcosahedronGeometry(size, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.28 * Math.sin(p.getX(i) * 4.1 / size + p.getY(i) * 5.3 / size + p.getZ(i) * 3.7 / size + size);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  mesh(group, g, toon(color), { at: [x, y, z], rot: [0, random() * 6, 0] });
}

export function bush(group, x, y, z, size = 1) {
  const greens = [0x3f9f4a, 0x56b84f, 0x2f8648];
  for (let i = 0; i < 5; i++) {
    mesh(group, new THREE.IcosahedronGeometry((0.9 + random() * 0.8) * size, 1), toon(greens[i % 3]),
      { at: [x + (random() - 0.5) * 2.8 * size, y + (0.5 + random() * 0.7) * size, z + (random() - 0.5) * 2.8 * size] });
  }
  for (let i = 0; i < 4; i++) {
    mesh(group, ball(0.3 * size, 8, 6), toon(i % 2 ? 0xff7a8a : 0xffd04a),
      { at: [x + (random() - 0.5) * 3 * size, y + (1.6 + random() * 0.6) * size, z + (random() - 0.5) * 3 * size], outline: false });
  }
}
