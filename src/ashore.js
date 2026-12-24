// Going ashore: the buttons and cards around the workshop game.
import * as THREE from 'three';
import { PROJECTS } from './journey.js';

const el = (id) => document.getElementById(id);

export function createAshore(play, camera) {
  const enter = el('go-ashore'), ui = el('ashore'), card = el('project'), cheer = el('all-done');
  let active = false, celebrated = false, open = null;

  const tags = play.crates.map((crate, i) => {
    const tag = Object.assign(document.createElement('button'), { className: 'open-tag', textContent: `Unpack ${crate.project.name}` });
    tag.addEventListener('click', () => pick(i));
    el('crate-tags').append(tag);
    return tag;
  });

  const show = (project) => {
    el('project-name').textContent = project.name;
    el('project-summary').textContent = project.summary;
    el('project-role').textContent = project.role;
    const link = el('project-link');
    link.hidden = !project.link;
    link.href = project.link || '#';
    card.hidden = false;
  };
  const count = () => {
    const done = play.crates.filter((c) => c.done).length;
    el('cargo').textContent = `Cargo unpacked ${done} / ${play.crates.length}`;
    return done;
  };

  function pick(i) {
    if (!active) return;
    const started = play.pick(i, () => {
      open = i;
      setTimeout(() => {
        if (!active || open !== i) return;
        show(PROJECTS[i]);
        if (count() === play.crates.length && !celebrated) {
          celebrated = true;
          cheer.hidden = false;
          play.celebrate();
        }
      }, 700);
    });
    if (started) { card.hidden = true; cheer.hidden = true; open = null; }
  }

  const leave = () => {
    if (!active) return;
    active = false;
    open = null;
    ui.hidden = card.hidden = cheer.hidden = true;
    document.body.classList.remove('ashore');
    play.clear();
  };
  enter.addEventListener('click', () => {
    active = true;
    ui.hidden = false;
    enter.hidden = true;
    document.body.classList.add('ashore');
    count();
  });
  el('back-to-sea').addEventListener('click', leave);
  el('project-close').addEventListener('click', () => { card.hidden = true; play.clear(); open = null; });

  const ray = new THREE.Raycaster(), point = new THREE.Vector3();
  const crateUnder = (e) => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    return play.crates.findIndex((c) => c.group.visible && ray.intersectObject(c.group, true).length);
  };

  return {
    isActive: () => active,
    leave,
    under: (e) => (active ? crateUnder(e) : -1),
    pick,
    update(available) {
      enter.hidden = active || !available;
      tags.forEach((tag, i) => {
        const crate = play.crates[i];
        const visible = active && !play.busy() && card.hidden && crate.group.visible;
        tag.hidden = !visible;
        if (!visible) return;
        crate.group.getWorldPosition(point).y += 5.5;
        point.project(camera);
        tag.style.left = `${(point.x + 1) * 50}%`;
        tag.style.top = `${(1 - point.y) * 50}%`;
        tag.textContent = `${crate.done ? 'Again: ' : 'Unpack '}${crate.project.name}`;
      });
    },
  };
}
