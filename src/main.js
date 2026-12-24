import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
// Camera presets; the player mostly sees the ship from behind.
const VIEWS = { behind: [-102, 44, 0], quarter: [-80, 44, 66], side: [2, 30, 122], front: [108, 34, 42] };
const params = new URLSearchParams(location.search);
camera.position.set(...(VIEWS[params.get('view')] ?? VIEWS.behind));
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 23.5, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 35;
controls.maxDistance = 220;
controls.maxPolarAngle = Math.PI * 0.49;

const world = createWorld(scene);
const ship = createShip();
scene.add(ship.group);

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

const slider = document.querySelector('#time');
const clockLabel = document.querySelector('#clock');
const play = document.querySelector('#play');
let hour = Number(params.get('t') ?? 10);
let cycling = !params.has('t');
const label = () => { play.textContent = cycling ? 'Pause cycle' : 'Play cycle'; };
label();
slider.addEventListener('input', () => { hour = Number(slider.value); cycling = false; label(); });
play.addEventListener('click', () => { cycling = !cycling; label(); });

for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => camera.position.set(...VIEWS[button.dataset.view]));
}

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  if (cycling) hour = (hour + dt * 0.2) % 24; // one full day every two minutes
  slider.value = hour;
  clockLabel.textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;

  const night = world.update(t, hour);
  ship.update(t, night);
  ship.group.position.y = Math.sin(t * 1.1) * 0.15;
  ship.group.rotation.z = Math.sin(t * 0.8) * 0.008;
  ship.group.rotation.x = Math.sin(t * 0.9) * 0.012;
  bloom.strength = 0.12 + night * 0.45;
  controls.update();
  composer.render();
});
