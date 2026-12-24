import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';
import { createIslands, ISLANDS } from './islands.js';
import { mergeStatic } from './merge.js';
import { createHud } from './hud.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 1, 2000);
const world = createWorld(scene);
const ship = createShip();
mergeStatic(ship.group);
const vessel = new THREE.Group(); // position and heading; ship.group only bobs
vessel.add(ship.group);
scene.add(vessel);
const islands = createIslands(scene);
const hud = createHud(islands.treasures.length);

const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 1.1);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

// Sailing. Heading 0 points toward +X; positive turns to port.
const MAX_SPEED = 30;
const boat = { x: 0, z: 0, heading: 0, speed: 0 };

// Third-person camera: angle around the ship, height angle and distance.
const HOME = { yaw: 0, pitch: 0.34, distance: 125 };
const orbit = { ...HOME };
let dragging = null;
renderer.domElement.addEventListener('pointerdown', (e) => { dragging = e; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointerup', () => { dragging = null; });
renderer.domElement.addEventListener('pointercancel', () => { dragging = null; });
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  orbit.yaw -= (e.clientX - dragging.clientX) * 0.005;
  orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + (e.clientY - dragging.clientY) * 0.004, 0.06, 1.2);
  dragging = e;
});
renderer.domElement.addEventListener('wheel', (e) => {
  orbit.distance = THREE.MathUtils.clamp(orbit.distance * Math.exp(e.deltaY * 0.001), 60, 240);
}, { passive: true });

const keys = new Set();
let nearby = null;
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input, button') && e.code.startsWith('Arrow')) return;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyE' && nearby) hud.open(nearby);
  if (e.code === 'Escape') hud.close();
  if (e.code === 'KeyV') Object.assign(orbit, HOME);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const held = (...codes) => codes.some((c) => keys.has(c));

function sail(dt) {
  const throttle = hud.isOpen() ? 0 : held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
  const rudder = hud.isOpen() ? 0 : held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight');
  boat.speed += throttle * 12 * dt;
  if (!throttle) boat.speed *= Math.exp(-0.35 * dt);
  if (hud.isOpen()) boat.speed *= Math.exp(-3 * dt);
  boat.speed = THREE.MathUtils.clamp(boat.speed, -8, MAX_SPEED);
  // A big ship turns slowly, but can still pivot when nearly stopped.
  boat.heading += rudder * dt * (0.25 + 0.3 * Math.min(1, Math.abs(boat.speed) / 12));
  boat.x += Math.cos(boat.heading) * boat.speed * dt;
  boat.z -= Math.sin(boat.heading) * boat.speed * dt;

  nearby = null;
  for (const spec of ISLANDS) {
    const dx = boat.x - spec.x, dz = boat.z - spec.z;
    const d = Math.hypot(dx, dz), solid = spec.radius + 22;
    if (d < solid) { // run aground: stop at the shore
      boat.x = spec.x + (dx / d) * solid;
      boat.z = spec.z + (dz / d) * solid;
      boat.speed *= Math.exp(-4 * dt);
    }
    if (d < spec.radius + 55) nearby = spec;
  }
  for (const item of islands.treasures) {
    if (!item.found && Math.hypot(boat.x - item.x, boat.z - item.z) < 24) {
      item.found = true;
      item.group.visible = false;
      hud.found(item.note, islands.treasures.filter((i) => i.found).length);
    }
  }
}

const params = new URLSearchParams(location.search);
const slider = document.querySelector('#time');
const clockLabel = document.querySelector('#clock');
const play = document.querySelector('#play');
let hour = Number(params.get('t') ?? 9);
let cycling = !params.has('t');
const label = () => { play.textContent = cycling ? 'Pause cycle' : 'Play cycle'; };
label();
slider.addEventListener('input', () => { hour = Number(slider.value); cycling = false; label(); });
play.addEventListener('click', () => { cycling = !cycling; label(); play.blur(); });

const look = new THREE.Vector3();
const timer = new THREE.Timer();
let frames = 0, since = 0;
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  if (cycling) hour = (hour + dt * 0.1) % 24; // one full day every four minutes
  slider.value = hour;
  clockLabel.textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;

  sail(dt);
  vessel.position.set(boat.x, 0, boat.z);
  vessel.rotation.y = boat.heading;
  ship.group.position.y = Math.sin(t * 1.1) * 0.15;
  ship.group.rotation.z = Math.sin(t * 0.8) * 0.008;
  ship.group.rotation.x = Math.sin(t * 0.9) * 0.012;

  const a = boat.heading + orbit.yaw;
  const flat = Math.cos(orbit.pitch) * orbit.distance;
  look.set(boat.x, 23, boat.z);
  camera.position.set(boat.x - Math.cos(a) * flat, 23 + Math.sin(orbit.pitch) * orbit.distance, boat.z + Math.sin(a) * flat);
  camera.lookAt(look);
  camera.updateMatrixWorld();

  const night = world.update(t, hour, vessel.position, camera);
  world.setMotion(boat.heading, Math.min(1, Math.abs(boat.speed) / 14));
  ship.update(t, night);
  islands.update(t, night);
  hud.update(boat, camera, nearby, ISLANDS);
  bloom.strength = 0.12 + night * 0.45;
  composer.render();

  frames++;
  since += dt;
  if (since > 1) { if (params.has('fps')) document.getElementById('help').textContent = `${Math.round(frames / since)} fps`; frames = 0; since = 0; }
});

// Lets tests jump around the map; not part of the built site.
if (import.meta.env.DEV) window.voyage = { boat, orbit, renderer };
