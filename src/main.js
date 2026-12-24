import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createShip } from './ship.js';
import { createWorld } from './world.js';
import { createIslands } from './islands.js';
import { createChests } from './chests.js';
import { createFireworks } from './fireworks.js';
import { mergeStatic } from './merge.js';
import { createHud } from './hud.js';
import { createWorkshopPlay } from './workshopPlay.js';
import { createAshore } from './ashore.js';
import { route, LENGTH, ISLANDS } from './journey.js';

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
const vessel = new THREE.Group(); // place on the route; ship.group only bobs
vessel.add(ship.group);
scene.add(vessel);
const islands = createIslands(scene);
const chests = createChests(scene);
const fireworks = createFireworks(scene);

// The journey: `goal` is where the visitor has scrolled to, `progress` glides after it.
const params = new URLSearchParams(location.search);
let goal = THREE.MathUtils.clamp(Number(params.get('p') ?? 0), 0, 1);
let progress = goal;
const travel = (amount) => { goal = THREE.MathUtils.clamp(goal + amount, 0, 1); };

const play = createWorkshopPlay(scene);
const ashore = createAshore(play, camera);
const hud = createHud(chests.items, (value) => { ashore.leave(); goal = value; });

addEventListener('wheel', (e) => {
  const px = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
  if (Math.abs(px) > 4) ashore.leave(); // scrolling always carries on the voyage
  travel(THREE.MathUtils.clamp(px, -160, 160) * 0.00016);
}, { passive: true });
let touch = null;
addEventListener('touchstart', (e) => { touch = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (Math.abs(touch - e.touches[0].clientY) > 4) ashore.leave();
  travel((touch - e.touches[0].clientY) * 0.0005);
  touch = e.touches[0].clientY;
}, { passive: true });
addEventListener('keydown', (e) => {
  const step = { ArrowDown: 0.015, ArrowRight: 0.015, PageDown: 0.08, ArrowUp: -0.015, ArrowLeft: -0.015, PageUp: -0.08 }[e.code];
  if (step) { e.preventDefault(); ashore.leave(); travel(step); }
  if (e.code === 'Escape') { hud.closeNote(); ashore.leave(); }
});

// The mouse nudges the camera and opens chests.
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
const chestUnder = (e) => {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  return chests.items.find((item) => ray.intersectObject(item.float, true).length);
};
addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  renderer.domElement.style.cursor = ashore.under(e) >= 0 || chestUnder(e) ? 'pointer' : '';
});
renderer.domElement.addEventListener('click', (e) => {
  const crate = ashore.under(e);
  if (crate >= 0) return ashore.pick(crate);
  const item = chestUnder(e);
  if (item) hud.openChest(item);
});

const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// Final grade: a touch more colour and softly darkened corners.
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.12);
      c *= 1.0 - 0.28 * pow(length(vUv - 0.5) * 1.35, 3.0);
      gl_FragColor = vec4(c, 1.0);
    }`,
}));

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

const ease = (edge0, edge1, x) => THREE.MathUtils.smoothstep(x, edge0, edge1);
const look = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
let yaw = 0, speed = 0, landing = 0;
const shoreEye = new THREE.Vector3(), shoreLook = new THREE.Vector3();
const timer = new THREE.Timer();
let frames = 0, since = 0;

renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();

  const before = progress;
  progress += (goal - progress) * (1 - Math.exp(-2.6 * dt));
  speed += (Math.min(1, Math.abs(progress - before) * LENGTH / Math.max(dt, 0.001) / 45) - speed) * (1 - Math.exp(-4 * dt));

  const on = route.getPointAt(progress), ahead = route.getTangentAt(progress);
  const heading = Math.atan2(-ahead.z, ahead.x);
  vessel.position.copy(on);
  vessel.rotation.y = heading;
  ship.group.position.y = Math.sin(t * 1.1) * 0.35;
  ship.group.rotation.z = Math.sin(t * 0.8) * 0.01 + speed * 0.012;
  ship.group.rotation.x = Math.sin(t * 0.9) * 0.015;

  // How much each island holds the camera's attention right now.
  let focus = 0, isle = null;
  for (const spec of ISLANDS) {
    const w = 1 - ease(45, 170, Math.abs(progress - spec.stop) * LENGTH);
    if (w > focus) { focus = w; isle = spec; }
  }
  const narrow = Math.max(0, 1.25 - camera.aspect); // pull back on tall screens
  const finale = ease(0.93, 1, progress);
  const wantedYaw = (isle ? -isle.side * 0.62 * focus : 0) - pointer.x * 0.07 + finale * 0.7;
  yaw += (wantedYaw - yaw) * (1 - Math.exp(-3 * dt));
  const pitch = 0.33 + focus * 0.04 + pointer.y * 0.04 - finale * 0.14;
  const distance = 128 + focus * 24 + narrow * 90;
  look.set(on.x, 23, on.z);
  if (isle) {
    look.lerp(aim.set(isle.x, 20, isle.z), focus * 0.3);
    // Shift the view so the island and ship stay clear of the text card.
    const right = aim.set(Math.sin(heading + yaw), 0, Math.cos(heading + yaw));
    look.addScaledVector(right, isle.side * -40 * focus * Math.min(1, camera.aspect / 1.6));
  }
  // At the start and the end, move the ship right to make room for the title.
  const title = Math.max(finale, 1 - ease(0, 0.04, progress)) * Math.min(1, camera.aspect / 1.6);
  look.addScaledVector(aim.set(Math.sin(heading + yaw), 0, Math.cos(heading + yaw)), -24 * title);
  const a = heading + yaw, flat = Math.cos(pitch) * distance;
  eye.set(on.x - Math.cos(a) * flat, 23 + Math.sin(pitch) * distance, on.z + Math.sin(a) * flat);
  // Fly between the ship and the island.
  landing += ((ashore.isActive() ? 1 : 0) - landing) * (1 - Math.exp(-2.8 * dt));
  play.view(shoreEye, shoreLook, pointer, camera.aspect);
  eye.lerp(shoreEye, landing);
  eye.y += Math.sin(landing * Math.PI) * 22; // arc over the rigging on the way
  look.lerp(shoreLook, landing);
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.updateMatrixWorld();

  // The day follows the journey: morning at the start, night at the finish.
  const hour = params.has('t') ? Number(params.get('t')) : 7.4 + progress * 13.4;
  const night = world.update(t, hour, on, camera);
  world.setMotion(heading, speed);
  ship.update(t, night);
  islands.update(t, night);
  chests.update(t, dt);
  play.update(dt);
  fireworks.update(dt, finale > 0.6, camera);
  hud.update(progress, hour, camera, isle, ashore.isActive() ? 0 : focus);
  ashore.update(isle?.id === 'projects' && focus > 0.75 && Math.abs(goal - progress) < 0.02);
  bloom.strength = 0.14 + night * 0.4;
  composer.render();

  frames++;
  since += dt;
  if (since > 1) {
    if (params.has('fps')) hud.debug(`${Math.round(frames / since)} fps`);
    frames = 0;
    since = 0;
  }
});

// Lets tests jump along the route; not part of the built site.
if (import.meta.env.DEV) window.voyage = { jump: (p) => { goal = progress = p; }, renderer, play, ashore };
