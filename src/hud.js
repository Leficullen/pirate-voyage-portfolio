import { ISLANDS } from './journey.js';

const el = (id) => document.getElementById(id);
const make = (tag, props) => Object.assign(document.createElement(tag), props);

export function createHud(chests, travelTo) {
  const card = el('card'), note = el('note'), intro = el('intro'), outro = el('outro');
  el('count').textContent = `Treasures 0 / ${chests.length}`;

  // Chapter buttons along the progress bar.
  const chapters = [{ name: 'Set sail', stop: 0 }, ...ISLANDS, { name: 'Journey’s end', stop: 1 }];
  const dots = chapters.map((chapter) => {
    const dot = make('button', { className: 'dot' });
    dot.style.left = `${chapter.stop * 100}%`;
    dot.setAttribute('aria-label', `Sail to ${chapter.name}`);
    dot.append(make('span', { textContent: chapter.name }));
    dot.addEventListener('click', () => travelTo(chapter.stop));
    el('track').append(dot);
    return dot;
  });
  el('replay').addEventListener('click', () => travelTo(0));

  let openedAt = null, latest = 0;
  const closeNote = () => { note.hidden = true; };
  el('note-close').addEventListener('click', closeNote);
  const openChest = (item) => {
    const first = !item.open;
    item.open = true;
    if (first) el('count').textContent = `Treasures ${chests.filter((c) => c.open).length} / ${chests.length}`;
    openedAt = latest;
    setTimeout(() => { el('note-text').textContent = item.note; note.hidden = false; }, first ? 650 : 0);
  };

  // A button floating over each chest, so it can also be opened by keyboard.
  const tags = chests.map((item) => {
    const tag = make('button', { className: 'open-tag', textContent: 'Open chest', hidden: true });
    tag.addEventListener('click', () => openChest(item));
    el('tags').append(tag);
    return tag;
  });

  let shown = null, point;
  return {
    openChest,
    closeNote,
    debug: (text) => { el('debug').textContent = text; },
    update(progress, hour, camera, isle, focus) {
      latest = progress;
      el('fill').style.width = `${progress * 100}%`;
      el('clock').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
      dots.forEach((dot, i) => dot.classList.toggle('passed', progress >= chapters[i].stop - 0.005));
      intro.classList.toggle('show', progress < 0.02);
      outro.classList.toggle('show', progress > 0.975);
      if (openedAt !== null && Math.abs(progress - openedAt) > 0.035) { closeNote(); openedAt = null; }

      if (isle && isle !== shown) {
        shown = isle;
        el('card-place').textContent = isle.name;
        el('card-title').textContent = isle.title;
        el('card-lines').replaceChildren(...isle.lines.map((line) => make('li', { textContent: line })));
        card.dataset.side = isle.side < 0 ? 'right' : 'left';
      }
      card.classList.toggle('show', focus > 0.75);

      chests.forEach((item, i) => {
        point ??= camera.position.clone();
        const gap = item.at - progress;
        point.copy(item.group.position).setY(14).project(camera);
        const visible = gap > -0.015 && gap < 0.07 && !item.open && point.z < 1 && Math.abs(point.x) < 0.95;
        tags[i].hidden = !visible;
        if (visible) {
          tags[i].style.left = `${(point.x + 1) * 50}%`;
          tags[i].style.top = `${(1 - point.y) * 50}%`;
        }
      });
    },
  };
}
