// The whole adventure in one place: the route, the stops and every piece of text.
import * as THREE from 'three';

export const route = new THREE.CatmullRomCurve3(
  [[0, 0], [170, 0], [340, -35], [520, 0], [710, 45], [900, 0], [1080, -45], [1270, 0], [1430, 25], [1600, 0]]
    .map(([x, z]) => new THREE.Vector3(x, 0, z)),
);
export const LENGTH = route.getLength();

// How far along the route (0..1) the ship is level with a given x.
export function progressAt(x) {
  let best = 0, gap = Infinity;
  for (let i = 0; i <= 600; i++) {
    const d = Math.abs(route.getPointAt(i / 600).x - x);
    if (d < gap) { gap = d; best = i / 600; }
  }
  return best;
}

// side: -1 is to port (left), 1 is to starboard (right).
export const ISLANDS = [
  { id: 'about', name: 'Home Port', x: 385, z: -150, radius: 62, side: -1, stop: progressAt(300),
    title: 'Base identity', lines: ['Your name and role go here.', 'A short line about who you are.', 'Where you are based and how to reach you.'] },
  { id: 'projects', name: 'Workshop Isle', x: 765, z: 170, radius: 66, side: 1, stop: progressAt(680),
    title: 'Projects', lines: ['Three crates of work are waiting on the dock.', 'Go ashore and let the crane unpack them.'] },
  { id: 'experience', name: 'Summit Rock', x: 1135, z: -170, radius: 68, side: -1, stop: progressAt(1050),
    title: 'Experience', lines: ['Latest role, place and years.', 'Earlier role, place and years.', 'Education or first steps.'] },
];

export const CHESTS = [
  { at: progressAt(185), side: 1, note: 'Put a fun fact about yourself here.' },
  { at: progressAt(525), side: -1, note: 'Your favourite tool, and why.' },
  { at: progressAt(900), side: 1, note: 'Something you are learning right now.' },
  { at: progressAt(1310), side: -1, note: 'A secret only explorers find.' },
];

// One crate per project. `image` is a file in public/ (for example '/shot-1.png'), `link` a web address.
export const PROJECTS = [
  { name: 'Project one', summary: 'What it does and who it is for.', role: 'Your part in it.', link: '', image: '' },
  { name: 'Project two', summary: 'What it does and who it is for.', role: 'Your part in it.', link: '', image: '' },
  { name: 'Project three', summary: 'What it does and who it is for.', role: 'Your part in it.', link: '', image: '' },
];

// Where the workshop stage sits on its island, facing the passing ship.
export function stageSpot(spec) {
  const turn = Math.atan2(-120, -spec.side * 150);
  return { turn, x: Math.sin(turn) * 38, z: Math.cos(turn) * 38 };
}
