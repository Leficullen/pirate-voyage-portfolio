// Workshop Isle, up close: pick a crate, the crane fetches it, drops it and it bursts into a project.
import * as THREE from 'three';
import { toon, mesh, box, cyl, ball, rod, canvasTexture } from './toon.js';
import { mergeStatic } from './merge.js';
import { heightAt } from './nature.js';
import { ISLANDS, PROJECTS, stageSpot } from './journey.js';

const DECK = 17;
const MAST = new THREE.Vector3(0, 0, -9);
const DROP = new THREE.Vector3(0, 0, 5);
const SLOTS = [new THREE.Vector3(-12, 0, 0), new THREE.Vector3(12, 0, 0), new THREE.Vector3(11, 0, -11)];
const COLORS = [0xff7a59, 0x3fb6a8, 0x8f7cf0];
const HIGH = 17, GRAB = 6.2; // hook heights
const polar = (p) => ({ yaw: Math.atan2(p.x - MAST.x, p.z - MAST.z), reach: Math.hypot(p.x - MAST.x, p.z - MAST.z) });

const smooth = (x) => { const k = THREE.MathUtils.clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const span = (t, from, to) => smooth((t - from) / (to - from));
const pop = (x) => (x >= 1 ? 1 : x <= 0 ? 0 : 1 + Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * 2.1)); // overshoots, then settles

function label(text, color) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 18; ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 150px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 8);
  });
}

function crate(number, color) {
  const g = new THREE.Group();
  mesh(g, box(5, 5, 5, 0.25), toon(0xc9914e));
  for (const y of [-2.4, 2.4]) {
    for (const z of [-2.4, 2.4]) mesh(g, box(5.3, 0.6, 0.6), toon(0x6b3218), { at: [0, y, z] });
    for (const x of [-2.4, 2.4]) mesh(g, box(0.6, 0.6, 5.3), toon(0x6b3218), { at: [x, y, 0] });
  }
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) mesh(g, box(0.6, 5, 0.6), toon(0x6b3218), { at: [x, 0, z] });
  const face = toon(0xffffff, { map: label(number, color) });
  mesh(g, new THREE.PlaneGeometry(3.4, 3.4), face, { at: [0, 0, 2.56], outline: false });
  for (const s of [-1, 1]) mesh(g, new THREE.PlaneGeometry(3.4, 3.4), face, { at: [s * 2.56, 0, 0], rot: [0, s * Math.PI / 2, 0], outline: false });
  return g;
}

// A framed picture of the project that springs out of the crate.
function poster(project, color) {
  const map = canvasTexture(768, 512, () => {});
  const image = new Image();
  const draw = () => {
    const ctx = map.image.getContext('2d');
    ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
    ctx.fillRect(0, 0, 768, 512);
    if (image.complete && image.naturalWidth) ctx.drawImage(image, 0, 0, 768, 512);
    else {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.textAlign = 'center';
      ctx.font = 'bold 76px Georgia'; ctx.fillText(project.name, 384, 250);
      ctx.font = '34px system-ui'; ctx.fillText('your screenshot goes here', 384, 330);
    }
    map.needsUpdate = true;
  };
  draw();
  if (project.image) { image.onload = draw; image.src = project.image; }
  const g = new THREE.Group();
  mesh(g, box(13, 9, 0.6, 0.2), toon(0xf2c14e));
  mesh(g, new THREE.PlaneGeometry(12, 8), new THREE.MeshBasicMaterial({ map }), { at: [0, 0, 0.32], outline: false });
  return g;
}

// The foreman: a small cat who cheers every delivery.
function foreman() {
  const g = new THREE.Group();
  const fur = toon(0xf9a53c), cream = toon(0xfff1d0), dark = toon(0x2a1218);
  mesh(g, ball(1.5), fur, { at: [0, 1.6, 0], scale: [1, 1.1, 0.95] });
  mesh(g, ball(1), cream, { at: [0, 1.4, 0.75], scale: [1, 1.1, 0.7], outline: false });
  mesh(g, ball(1.55), fur, { at: [0, 4, 0], scale: [1.1, 0.95, 1] });
  mesh(g, new THREE.SphereGeometry(1.65, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.38), toon(0xf7d038), { at: [0, 4.15, 0] }); // hard hat
  mesh(g, cyl(1.75, 1.75, 0.18, 24), toon(0xf7d038), { at: [0, 4.7, 0.1] });
  for (const s of [-1, 1]) {
    mesh(g, new THREE.TorusGeometry(0.34, 0.1, 8, 16, Math.PI), dark, { at: [s * 0.62, 3.95, 1.46], outline: false });
    mesh(g, ball(0.5), cream, { at: [s * 0.32, 3.45, 1.3], scale: [1, 0.75, 0.7], outline: false });
    mesh(g, ball(0.5), fur, { at: [s * 0.9, 0.4, 0.7] });
  }
  mesh(g, ball(0.18), toon(0xf27f8d), { at: [0, 3.65, 1.68], outline: false });
  const paws = [-1, 1].map((s) => {
    const arm = new THREE.Group();
    arm.position.set(s * 1.3, 2.6, 0.2);
    mesh(arm, ball(0.5), fur, { at: [s * 0.5, -0.5, 0.2], scale: [1, 1.7, 1] });
    g.add(arm);
    return arm;
  });
  rod(g, [0, 0.8, -1.3], [1.2, 2.8, -2.2], 0.35, fur, true);
  return { group: g, paws };
}

export function createWorkshopPlay(scene) {
  const spec = ISLANDS.find((i) => i.id === 'projects');
  const spot = stageSpot(spec);
  let floor = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    floor = Math.max(floor, heightAt(spot.x + Math.cos(a) * DECK, spot.z + Math.sin(a) * DECK, spec.radius));
  }
  floor += 0.6;

  const stage = new THREE.Group();
  stage.position.set(spec.x + spot.x, floor, spec.z + spot.z);
  stage.rotation.y = spot.turn; // local +Z faces the visitor
  scene.add(stage);

  // Deck and crane mast never move.
  const still = new THREE.Group();
  stage.add(still);
  mesh(still, cyl(DECK, DECK + 0.6, 7, 48), toon(0x8a5128), { at: [0, -3.5, 0] });
  for (let x = -DECK + 1; x < DECK; x += 2) {
    const depth = 2 * Math.sqrt(DECK * DECK - x * x) - 1;
    mesh(still, box(1.85, 0.3, depth, 0.08), toon((x + DECK) % 4 < 2 ? 0xd9a15c : 0xc98d4a), { at: [x, 0.1, 0], outline: false });
  }
  mesh(still, new THREE.TorusGeometry(DECK - 0.2, 0.35, 8, 64), toon(0xffe9b8), { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(still, cyl(4.2, 4.2, 0.15, 40), toon(0xf7d038), { at: [DROP.x, 0.3, DROP.z], outline: false });
  mesh(still, cyl(3.4, 3.4, 0.2, 40), toon(0x6b3218), { at: [DROP.x, 0.32, DROP.z], outline: false });
  mesh(still, box(5, 2, 5), toon(0x9b95a5), { at: [MAST.x, 1, MAST.z] });
  for (const dx of [-1.2, 1.2]) for (const dz of [-1.2, 1.2]) rod(still, [dx, 1, MAST.z + dz], [dx, 24, MAST.z + dz], 0.35, toon(0xf2a53c), true);
  for (let y = 2; y < 22; y += 4) {
    rod(still, [-1.2, y, MAST.z + 1.2], [1.2, y + 4, MAST.z + 1.2], 0.18, toon(0xf2a53c));
    rod(still, [1.2, y, MAST.z - 1.2], [-1.2, y + 4, MAST.z - 1.2], 0.18, toon(0xf2a53c));
  }
  mergeStatic(still);

  // The swinging arm, trolley, rope and hook.
  const jib = new THREE.Group();
  jib.position.set(MAST.x, 24, MAST.z);
  stage.add(jib);
  mesh(jib, box(4, 2.8, 4, 0.4), toon(0xf2a53c), { at: [0, 0.6, 0] });
  mesh(jib, box(2, 1.5, 0.3), toon(0x8fd3e8), { at: [0, 0.9, 2.05] });
  mesh(jib, box(1.1, 1.1, 24), toon(0xf2a53c), { at: [0, 2.4, 9] });
  mesh(jib, box(1.1, 1.1, 6), toon(0xf2a53c), { at: [0, 2.4, -5] });
  mesh(jib, box(3, 2.6, 3, 0.3), toon(0x45424d), { at: [0, 1.6, -7.5] });
  rod(jib, [0, 6.5, 0], [0, 2.8, 20], 0.12, toon(0x3b2a20));
  rod(jib, [0, 6.5, 0], [0, 2.8, -7], 0.12, toon(0x3b2a20));
  rod(jib, [0, 2, 0], [0, 6.8, 0], 0.4, toon(0xf2a53c), true);
  const trolley = mesh(jib, box(1.8, 0.9, 1.8), toon(0x45424d), { at: [0, 1.5, 10] });
  const rope = mesh(jib, cyl(0.12, 0.12, 1, 6), toon(0x3b2a20), { outline: false });
  const hook = new THREE.Group();
  mesh(hook, box(1.5, 1, 1.5), toon(0xf7d038));
  mesh(hook, new THREE.TorusGeometry(0.7, 0.2, 8, 20, Math.PI * 1.4), toon(0x45424d), { at: [0, -1.1, 0], rot: [0, 0, Math.PI * 0.8] });
  jib.add(hook);

  const crates = PROJECTS.slice(0, SLOTS.length).map((project, i) => {
    const g = crate(i + 1, COLORS[i]);
    g.position.copy(SLOTS[i]).setY(2.8);
    stage.add(g);
    const check = mesh(stage, ball(0.9), toon(0x52c25a, { emissive: 0x145a1c }), { at: [SLOTS[i].x, 7.4, SLOTS[i].z] });
    check.visible = false;
    const picture = poster(project, COLORS[i]);
    picture.visible = false;
    stage.add(picture);
    return { project, group: g, check, picture, done: false };
  });

  const cat = foreman();
  cat.group.position.set(-7.5, 0.2, 8.5);
  cat.group.rotation.y = 0.35;
  stage.add(cat.group);

  // Flying planks and confetti, reused for every burst.
  const shards = Array.from({ length: 18 }, (_, i) => {
    const s = mesh(stage, box(0.6, 3, 1.4, 0.1), toon(i % 3 ? 0xc9914e : 0x6b3218));
    s.visible = false;
    return { mesh: s, velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
  });
  const confettiGeometry = new THREE.PlaneGeometry(0.55, 0.8);
  const confetti = Array.from({ length: 140 }, (_, i) => {
    const m = new THREE.Mesh(confettiGeometry, new THREE.MeshBasicMaterial({
      color: [0xff5f7a, 0xffd04a, 0x5fd8ff, 0x9dff7a, 0xc08bff][i % 5], side: THREE.DoubleSide }));
    m.visible = false;
    stage.add(m);
    return { mesh: m, velocity: new THREE.Vector3(), phase: Math.random() * 7 };
  });

  const arm = { ...polar(DROP), height: HIGH };
  let run = null, shown = null, party = 0, time = 0;

  const burst = (amount) => {
    confetti.slice(0, amount).forEach((c) => {
      c.mesh.visible = true;
      c.mesh.position.set(DROP.x, 3, DROP.z);
      c.velocity.set((Math.random() - 0.5) * 20, 12 + Math.random() * 18, (Math.random() - 0.5) * 20);
    });
  };
  const shatter = () => {
    shards.forEach((s, i) => {
      const a = (i / shards.length) * Math.PI * 2;
      s.mesh.visible = true;
      s.mesh.position.set(DROP.x + Math.cos(a) * 2, 1.5 + (i % 3) * 1.4, DROP.z + Math.sin(a) * 2);
      s.velocity.set(Math.cos(a) * (8 + Math.random() * 8), 7 + Math.random() * 10, Math.sin(a) * (8 + Math.random() * 8));
      s.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
    });
  };

  const reset = () => {
    if (shown) { shown.picture.visible = false; shown.group.visible = true; shown.group.position.copy(SLOTS[crates.indexOf(shown)]).setY(2.8); shown.group.scale.setScalar(1); shown = null; }
  };

  return {
    stage,
    crates,
    busy: () => !!run,
    // Where the visitor's camera stands while ashore.
    view(eye, look, pointer, aspect) {
      const back = 56 + Math.max(0, 1.3 - aspect) * 45;
      eye.set(pointer.x * 9, 29 - pointer.y * 5, back);
      stage.localToWorld(eye);
      // With a card open, slide the view so the delivery stays visible beside it.
      look.set(shown && aspect > 0.9 ? 9 : 0, 10, -1);
      stage.localToWorld(look);
    },
    pick(index, onDelivered) {
      if (run) return false;
      reset();
      const item = crates[index];
      run = { item, index, t: 0, from: { ...arm }, onDelivered, burst: false };
      item.check.visible = false;
      return true;
    },
    clear() { run = null; reset(); crates.forEach((c, i) => { c.group.visible = true; c.group.position.copy(SLOTS[i]).setY(2.8); c.check.visible = c.done; }); },
    celebrate() { party = 4; burst(confetti.length); },
    update(dt) {
      time += dt;
      let cheer = party > 0 ? 1 : 0;
      party = Math.max(0, party - dt);
      if (run) {
        const { item, index, from } = run;
        const t = (run.t += dt);
        const slot = polar(SLOTS[index]), drop = polar(DROP);
        const g = item.group;
        const out = span(t, 0, 0.9), carry = span(t, 2.2, 3.3);
        arm.yaw = THREE.MathUtils.lerp(THREE.MathUtils.lerp(from.yaw, slot.yaw, out), drop.yaw, carry);
        arm.reach = THREE.MathUtils.lerp(THREE.MathUtils.lerp(from.reach, slot.reach, out), drop.reach, carry);
        arm.height = THREE.MathUtils.lerp(THREE.MathUtils.lerp(from.height, HIGH, out), GRAB, span(t, 0.9, 1.5));
        arm.height = THREE.MathUtils.lerp(arm.height, HIGH, t < 3.4 ? span(t, 1.6, 2.2) : 1);
        const x = MAST.x + Math.sin(arm.yaw) * arm.reach, z = MAST.z + Math.cos(arm.yaw) * arm.reach;
        if (t > 1.55 && t < 3.4) { // hanging from the hook, swaying a little
          g.position.set(x, arm.height - 3.6, z);
          g.rotation.z = Math.sin(t * 7) * 0.08 * carry;
        } else if (t >= 3.4 && !run.burst) { // falls, then squashes and bounces
          const fall = t - 3.4;
          const y = Math.max(2.8, HIGH - 3.6 - 55 * fall * fall);
          g.position.set(DROP.x, y, DROP.z);
          g.rotation.z = 0;
          const squash = y <= 2.8 ? Math.sin(Math.min(1, (fall - 0.48) * 4) * Math.PI) * 0.35 : 0;
          g.scale.set(1 + squash, 1 - squash, 1 + squash);
          g.position.y -= squash * 2.5;
        }
        if (t > 4.3 && !run.burst) {
          run.burst = true;
          g.visible = false;
          shown = item;
          shatter();
          burst(100);
          item.picture.visible = true;
          item.done = true;
          run.onDelivered();
        }
        if (run.burst) cheer = 1;
        if (t > 5.6) run = null;
      }
      crates.forEach((c, i) => {
        if (c.done && c !== shown && !(run && run.item === c)) c.check.visible = true;
        c.check.position.y = 7.4 + Math.sin(time * 3 + i) * 0.4;
        // Idle crates hop now and then to invite a click.
        if (c !== shown && !(run && run.item === c)) c.group.position.y = 2.8 + Math.max(0, Math.sin(time * 4 - i * 2.1)) ** 8 * (c.done ? 0 : 1.2);
      });
      if (shown) {
        const age = run ? run.t - 4.3 : 9;
        const size = pop(age / 1.1);
        shown.picture.scale.setScalar(Math.max(0.001, size));
        shown.picture.position.set(DROP.x, 2 + 9 * smooth(age / 0.7) + Math.sin(time * 2) * 0.35, DROP.z);
        shown.picture.rotation.y = Math.sin(time * 0.9) * 0.14;
      }

      jib.rotation.y = arm.yaw;
      trolley.position.z = arm.reach;
      const length = 24 + 1.5 - arm.height;
      rope.position.set(0, 1.5 - length / 2, arm.reach);
      rope.scale.y = length;
      hook.position.set(0, arm.height - 24, arm.reach);

      for (const s of shards) {
        if (!s.mesh.visible) continue;
        s.velocity.y -= 34 * dt;
        s.mesh.position.addScaledVector(s.velocity, dt);
        s.mesh.rotation.x += s.spin.x * dt; s.mesh.rotation.z += s.spin.z * dt;
        if (s.mesh.position.y < -2) s.mesh.visible = false;
      }
      for (const c of confetti) {
        if (!c.mesh.visible) continue;
        c.velocity.y -= 22 * dt;
        c.velocity.multiplyScalar(Math.exp(-1.3 * dt));
        c.mesh.position.addScaledVector(c.velocity, dt);
        c.mesh.rotation.set(time * 7 + c.phase, time * 4, c.phase);
        if (c.mesh.position.y < 0.4) c.mesh.visible = false;
      }

      // The foreman bobs while waiting and leaps with both paws up on delivery.
      cat.group.position.y = 0.2 + (cheer ? Math.abs(Math.sin(time * 9)) * 2.4 : Math.sin(time * 2.4) * 0.12);
      cat.paws.forEach((p, i) => { p.rotation.z = (i ? 1 : -1) * (cheer ? 2.3 + Math.sin(time * 14) * 0.3 : 0); });
    },
  };
}
