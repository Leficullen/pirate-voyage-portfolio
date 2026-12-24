import * as THREE from 'three';
import { ISLANDS } from './journey.js';
import { rim } from './toon.js';

// Hour, sky top, horizon, sea deep, sea shallow, sun light colour and strength, night amount.
const KEYS = [
  [0, '#050a24', '#1c2c56', '#06122e', '#123a5c', '#8fa8ff', 0.7, 1],
  [5, '#141f4d', '#4a4a7c', '#0c1c40', '#1f4a6e', '#9fb0ff', 0.6, 0.9],
  [6.5, '#5a78c4', '#ffb48a', '#1d4a78', '#4fa0b0', '#ffc39a', 1.7, 0.25],
  [9, '#3f9ae8', '#cdeeff', '#0f66a8', '#35c4c8', '#fff3dc', 2.4, 0],
  [15, '#3a8fe0', '#d8f1ff', '#0f62a4', '#32bec4', '#fff0d0', 2.4, 0],
  [17.8, '#4a5aa8', '#ff9a5c', '#23427a', '#d07a6a', '#ffa25a', 2.0, 0.2],
  [19.5, '#1b2158', '#8a4f7e', '#101f48', '#3a4a78', '#b79cff', 0.8, 0.85],
  [21, '#050a24', '#1c2c56', '#06122e', '#123a5c', '#8fa8ff', 0.7, 1],
  [24, '#050a24', '#1c2c56', '#06122e', '#123a5c', '#8fa8ff', 0.7, 1],
];

function sample(hour) {
  let i = 0;
  while (hour > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const k = (hour - a[0]) / (b[0] - a[0]);
  const color = (n) => new THREE.Color(a[n]).lerp(new THREE.Color(b[n]), k);
  const num = (n) => a[n] + (b[n] - a[n]) * k;
  return { top: color(1), horizon: color(2), deep: color(3), shallow: color(4), light: color(5), strength: num(6), night: num(7) };
}

export function createWorld(scene) {
  const shared = {
    time: { value: 0 }, night: { value: 0 },
    top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() },
    deep: { value: new THREE.Color() }, shallow: { value: new THREE.Color() },
    light: { value: new THREE.Color() },
    boat: { value: new THREE.Vector2() }, heading: { value: 0 }, speed: { value: 0 },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
  };

  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: shared,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top, horizon, light, sunDir; uniform float night, time; varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(vec3(i, 0.0)), hash(vec3(i + vec2(1,0), 0.0)), f.x),
                   mix(hash(vec3(i + vec2(0,1), 0.0)), hash(vec3(i + vec2(1,1), 0.0)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(horizon, top, pow(clamp(d.y, 0.0, 1.0), 0.55));
        float s = max(dot(d, sunDir), 0.0);
        col += light * (smoothstep(0.9993, 0.9996, s) * 1.4 + pow(s, 24.0) * 0.25) * (1.0 - night * 0.5);
        // Puffy two-tone clouds.
        vec2 p = d.xz / (d.y + 0.18) * 2.2 + vec2(time * 0.012, 0.0);
        float n = noise(p) * 0.55 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.15;
        float cloud = smoothstep(0.56, 0.6, n) * smoothstep(0.02, 0.14, d.y);
        vec3 cloudCol = mix(horizon, vec3(1.0), 0.75 - night * 0.65);
        cloudCol = mix(cloudCol * 0.86, cloudCol, smoothstep(0.62, 0.66, n));
        vec3 cell = floor(d * 220.0);
        float star = step(0.9975, hash(cell)) * (0.6 + 0.4 * sin(time * 2.0 + hash(cell + 1.0) * 30.0));
        col += star * night * smoothstep(0.03, 0.25, d.y) * (1.0 - cloud);
        col = mix(col, cloudCol, cloud * 0.92);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  const seaGeometry = new THREE.PlaneGeometry(1600, 1600, 320, 320);
  seaGeometry.rotateX(-Math.PI / 2);
  shared.isles = { value: ISLANDS.map((i) => new THREE.Vector3(i.x, i.z, i.radius)) };
  const sea = new THREE.Mesh(seaGeometry, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `
      uniform float time; varying vec3 vPos; varying vec2 vSlope; varying float vHeight;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        float near = smoothstep(420.0, 60.0, length(position.xz));
        vec4 waves[3] = vec4[3](vec4(0.11, 0.035, 0.55, 1.1), vec4(-0.05, 0.13, 0.32, 1.4), vec4(0.21, 0.17, 0.16, 1.9));
        float h = 0.0; vec2 slope = vec2(0.0);
        for (int i = 0; i < 3; i++) {
          float phase = dot(p.xz, waves[i].xy) + time * waves[i].w;
          h += sin(phase) * waves[i].z;
          slope += cos(phase) * waves[i].z * waves[i].xy;
        }
        p.y += h * near; vHeight = h * near; vSlope = slope * near;
        vPos = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec2 boat; uniform float heading, speed; uniform vec3 isles[3];
      uniform vec3 deep, shallow, horizon, top, light, sunDir; uniform float time, night;
      varying vec3 vPos; varying vec2 vSlope; varying float vHeight;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
      }
      // Bright web of light, as on clear shallow water.
      float web(vec2 p) {
        float a = noise(p + time * 0.35), b = noise(p * 1.3 - time * 0.3 + 17.0);
        return smoothstep(0.09, 0.0, abs(a - b));
      }
      void main() {
        vec3 view = normalize(cameraPosition - vPos);
        float far = length(vPos - cameraPosition);
        float detail = smoothstep(420.0, 60.0, far);
        vec2 q = vPos.xz * 0.22;
        vec2 ripple = vec2(noise(q + time * 0.5) - 0.5, noise(q * 1.4 - time * 0.45 + 9.0) - 0.5) * 0.55 * detail;
        vec3 normal = normalize(vec3(-vSlope.x + ripple.x, 1.0, -vSlope.y + ripple.y));
        float fresnel = pow(1.0 - max(dot(view, normal), 0.0), 4.0);

        vec3 col = mix(deep, shallow, 0.2 + 0.3 * noise(vPos.xz * 0.018 + time * 0.03) + vHeight * 0.16);
        vec3 sky = mix(horizon, top, clamp(reflect(-view, normal).y, 0.0, 1.0));
        col = mix(col, sky, clamp(fresnel * 0.85 + 0.06, 0.0, 1.0));
        // Sunlight through the wave crests.
        col += shallow * smoothstep(0.25, 1.0, vHeight) * 0.18 * detail;
        float spec = max(dot(reflect(-sunDir, normal), view), 0.0);
        col += light * (pow(spec, 260.0) * 1.3 + step(0.55, pow(spec, 90.0)) * 0.35) * (1.0 - night * 0.45);

        float surf = 0.0;
        for (int i = 0; i < 3; i++) {
          vec2 d = vPos.xz - isles[i].xy;
          float a = atan(d.y, d.x);
          float edge = isles[i].z * (1.0 + 0.08 * sin(a * 3.0) + 0.05 * sin(a * 7.0 + 1.0));
          float out_ = length(d) - edge;
          float shelf = smoothstep(46.0, 0.0, out_);
          vec3 lagoon = mix(shallow, vec3(0.45, 0.95, 0.85), 0.55) * (1.0 - night * 0.7);
          col = mix(col, lagoon, shelf * shelf * 0.9);
          col += web(vPos.xz * 0.2) * shelf * 0.22 * (1.0 - night * 0.8);
          float ragged = noise(vPos.xz * 0.3 + time * 0.4) * 3.0;
          surf += smoothstep(3.2, 0.6, abs(out_ - ragged));
          surf += smoothstep(1.3, 0.0, abs(out_ - 7.0 - 4.0 * fract(time * 0.16) - ragged)) * (1.0 - fract(time * 0.16));
        }

        // Foam ring and wake around the ship, measured from the ship itself.
        vec2 rel = vPos.xz - boat;
        vec2 local = vec2(rel.x * cos(heading) - rel.y * sin(heading), rel.x * sin(heading) + rel.y * cos(heading));
        float hull = length(vec2((local.x + 0.3) / 18.7, local.y / 11.25));
        float churn = noise((local + vec2(time * 9.0, 0.0)) * 0.45);
        surf += smoothstep(0.14, 0.0, abs(hull - 1.0 - churn * 0.12));
        float behind = -local.x - 15.0;
        float spread = 6.0 + behind * 0.2;
        float trail = step(0.0, behind) * smoothstep(90.0, 0.0, behind);
        surf += trail * smoothstep(2.4, 0.0, abs(abs(local.y) - spread)) * smoothstep(0.3, 0.6, churn) * speed;
        surf += trail * smoothstep(spread, 0.0, abs(local.y)) * smoothstep(0.55, 0.75, churn) * speed * 0.6;

        col = mix(col, mix(vec3(1.0), horizon, night * 0.65), clamp(surf, 0.0, 1.0) * 0.9);
        col = mix(col, horizon, smoothstep(250.0, 720.0, length(vPos.xz - cameraPosition.xz)));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sea);

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 420 });
  const fill = new THREE.HemisphereLight(0xffffff, 0x224466, 1);
  scene.add(sun, sun.target, fill);
  scene.fog = new THREE.Fog(0xffffff, 250, 720);

  return {
    update(t, hour, ship, camera) {
      const s = sample(hour);
      shared.time.value = t;
      shared.night.value = s.night;
      for (const key of ['top', 'horizon', 'deep', 'shallow', 'light']) shared[key].value.copy(s[key]);
      // The sun rises at 6 and sets at 18; the moon takes over on the opposite arc.
      const a = ((hour - 6) / 12) * Math.PI;
      const up = Math.sin(a) >= -0.05 ? 1 : -1;
      shared.sunDir.value.set(Math.cos(a) * up, Math.max(0.08, Math.sin(a) * up * 0.85), -0.45 * up).normalize();
      // Keep the key light on the near side so the ship never turns into a silhouette.
      sun.position.set(ship.x + shared.sunDir.value.x * 90, shared.sunDir.value.y * 100 + 40, ship.z + 70);
      sun.target.position.copy(ship);
      sky.position.copy(camera.position);
      // The sea travels with the ship in whole grid steps so its waves don't swim.
      const step = 1600 / 320;
      rim.value.copy(s.horizon).multiplyScalar(0.55);
      sea.position.set(Math.round(ship.x / step) * step, 0, Math.round(ship.z / step) * step);
      shared.boat.value.set(ship.x, ship.z);
      scene.fog.color.copy(s.horizon);
      sun.color.copy(s.light);
      sun.intensity = s.strength;
      fill.color.copy(s.horizon).lerp(new THREE.Color(0xffffff), 0.3);
      fill.groundColor.copy(s.deep);
      fill.intensity = 1.1 - s.night * 0.35;
      return s.night;
    },
    setMotion(heading, speed) { shared.heading.value = heading; shared.speed.value = speed; },
  };
}
