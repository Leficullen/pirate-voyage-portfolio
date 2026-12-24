// Fireworks that greet the ship at the end of the journey.
import * as THREE from 'three';

export function createFireworks(scene) {
  const colors = [0xffd04a, 0xff5f7a, 0x5fd8ff, 0x9dff7a, 0xc08bff];
  const bursts = Array.from({ length: 6 }, (_, i) => {
    const count = 160;
    const velocity = Array.from({ length: count }, () => new THREE.Vector3().randomDirection().multiplyScalar(18 + Math.random() * 6));
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const material = new THREE.PointsMaterial({ color: colors[i % colors.length], size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { points, velocity, age: -i * 0.55 };
  });

  return {
    update(dt, active, camera) {
      const view = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
      for (const b of bursts) {
        b.age += dt;
        if (b.age > 2.4) b.age = -Math.random();
        if (b.age >= 0 && b.age - dt < 0) {
          b.points.visible = active;
          const across = (Math.random() - 0.5) * 220;
          b.points.position.copy(camera.position).addScaledVector(view, 260 + Math.random() * 80);
          b.points.position.x -= view.z * across;
          b.points.position.z += view.x * across;
          b.points.position.y = 30 + Math.random() * 40;
        }
        if (!b.points.visible || b.age < 0) continue;
        const p = b.points.geometry.attributes.position;
        const spread = (1 - Math.exp(-2.2 * b.age)) * 1.1;
        b.velocity.forEach((v, i) => p.setXYZ(i, v.x * spread, v.y * spread - b.age * b.age * 2.5, v.z * spread));
        p.needsUpdate = true;
        b.points.material.opacity = Math.max(0, 1 - b.age / 2.2);
        if (!active) b.points.visible = false;
      }
    },
  };
}
