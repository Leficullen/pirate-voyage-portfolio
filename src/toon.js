import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Four flat light bands give the cel-shaded look.
const ramp = new THREE.DataTexture(new Uint8Array([105, 165, 225, 255]), 4, 1, THREE.RedFormat);
ramp.needsUpdate = true;

export const rim = { value: new THREE.Color(0x000000) };

function make(params) {
  const material = new THREE.MeshToonMaterial({ gradientMap: ramp, ...params });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = rim;
    shader.fragmentShader = 'uniform vec3 rimColor;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      `float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight += rimColor * diffuseColor.rgb * smoothstep(0.55, 0.85, edge);
      #include <opaque_fragment>`);
  };
  return material;
}

const cache = new Map();
export function toon(color, extra) {
  if (extra) return make({ color, ...extra });
  if (!cache.has(color)) cache.set(color, make({ color }));
  return cache.get(color);
}

// Outline: the back faces of a copy, pushed out along the normals.
const outlineMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { width: { value: 0.06 } }]),
  vertexShader: `
    uniform float width;
    #include <fog_pars_vertex>
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      mv.xyz += normalize(normalMatrix * normal) * width;
      gl_Position = projectionMatrix * mv;
      vec4 mvPosition = mv;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(0.05, 0.03, 0.06, 1.0);
      #include <fog_fragment>
    }`,
});

export function mesh(parent, geometry, material, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], outline = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  m.castShadow = m.receiveShadow = true;
  if (outline) m.add(new THREE.Mesh(geometry, outlineMat));
  parent.add(m);
  return m;
}

export const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));
export const cyl = (top, bottom, h, seg = 16) => new THREE.CylinderGeometry(top, bottom, h, seg);
export const ball = (r, w = 32, h = 20) => new THREE.SphereGeometry(r, w, h);

export function rod(parent, from, to, radius, material, outline = false) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const m = mesh(parent, cyl(radius, radius, dir.length(), 8), material, { outline });
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

export function canvasTexture(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
