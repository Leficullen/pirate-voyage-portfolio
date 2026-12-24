const el = (id) => document.getElementById(id);
const point = { v: null };

export function createHud(total) {
  const card = el('card'), prompt = el('prompt'), toast = el('toast');
  let timeout;
  const markers = new Map();
  el('count').textContent = `Treasures 0 / ${total}`;
  const close = () => { card.hidden = true; };
  el('close').addEventListener('click', close);
  let current = null;
  const open = (spec) => {
    el('card-title').textContent = spec.title;
    el('card-place').textContent = spec.name;
    el('card-lines').replaceChildren(...spec.lines.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    card.hidden = false;
  };
  prompt.addEventListener('click', () => current && open(current));

  return {
    open,
    close,
    isOpen: () => !card.hidden,
    found(note, count) {
      el('count').textContent = `Treasures ${count} / ${total}`;
      toast.textContent = count === total ? `${note} You found them all!` : note;
      toast.hidden = false;
      clearTimeout(timeout);
      timeout = setTimeout(() => { toast.hidden = true; }, 5000);
    },
    update(boat, camera, nearby, islands) {
      current = nearby;
      prompt.hidden = !nearby || !card.hidden;
      if (nearby) prompt.textContent = `Press E to go ashore at ${nearby.name}`;
      // A name tag over each island, pinned to the screen edge when it is out of view.
      for (const spec of islands) {
        if (!markers.has(spec.id)) {
          const tag = Object.assign(document.createElement('div'), { className: 'marker' });
          el('markers').append(tag);
          markers.set(spec.id, tag);
        }
        const tag = markers.get(spec.id);
        point.v ??= camera.position.clone();
        const p = point.v.set(spec.x, 60, spec.z).applyMatrix4(camera.matrixWorldInverse);
        const behind = p.z > 0;
        p.applyMatrix4(camera.projectionMatrix);
        let x = behind ? -p.x : p.x, y = behind ? -1 : p.y;
        if (behind && Math.abs(x) < 0.2) x = x < 0 ? -1 : 1;
        tag.style.left = `${Math.min(92, Math.max(8, (x + 1) * 50))}%`;
        tag.style.top = `${Math.min(82, Math.max(9, (1 - y) * 50))}%`;
        tag.textContent = `${spec.name} · ${Math.round(Math.hypot(boat.x - spec.x, boat.z - spec.z))} m`;
      }
    },
  };
}
