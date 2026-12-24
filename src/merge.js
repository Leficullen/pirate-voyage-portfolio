import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Combines the still parts of a model into one mesh per material, which cuts draw calls sharply.
// Anything under a node flagged userData.dynamic is left alone.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const found = [];
  const visit = (node) => {
    if (node.userData.dynamic) return;
    if (node.isMesh) found.push(node);
    node.children.forEach(visit);
  };
  visit(root);
  for (const m of found) {
    const geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geometry.applyMatrix4(toRoot.clone().multiply(m.matrixWorld));
    geometry.clearGroups();
    const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, { like: m, parts: [] });
    buckets.get(key).parts.push(geometry);
  }
  found.forEach((m) => m.removeFromParent());
  for (const { like, parts } of buckets.values()) {
    const merged = new THREE.Mesh(mergeGeometries(parts), like.material);
    merged.castShadow = like.castShadow;
    merged.receiveShadow = like.receiveShadow;
    root.add(merged);
  }
  return root;
}
