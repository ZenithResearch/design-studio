import { validateReview } from './format.mjs';
const $ = (id) => document.getElementById(id);
const viewport = $('viewport');
const world = $('world');
const width = 254,
  height = 369,
  spacing = 62;
let ws,
  review,
  revision,
  groupId,
  selected,
  layer = 'proposal';
let dirty = false,
  saving = false,
  zoom = 1,
  tx = 0,
  ty = 0,
  drag;
let cards = new Map();
const screens = () => ws.screens.filter((s) => s.group === groupId);
const active = () => ws.screens.find((s) => s.id === selected);
function el(tag, content, cls) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (cls) node.className = cls;
  return node;
}
function notify(message) {
  $('message').textContent = message;
  if (!$('error').open) $('error').showModal();
}
function status(message) {
  $('status').textContent = message ?? (dirty ? 'Unsaved edits' : 'Saved to workspace');
  $('save').disabled = !dirty || saving;
}
function changed() {
  dirty = true;
  status();
}
function position(screen) {
  return (
    review.entries.find((row) => row.screenId === screen.id) ?? {
      screenId: screen.id,
      x: screens().findIndex((s) => s.id === screen.id) * (width + spacing),
      y: 0,
      note: '',
    }
  );
}
function updateEntry(screen, fields) {
  let entry = review.entries.find((row) => row.screenId === screen.id);
  if (!entry) {
    entry = position(screen);
    review.entries.push(entry);
  }
  Object.assign(entry, fields);
  changed();
}
function transform() {
  world.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + zoom + ')';
  $('scale').value = Math.round(zoom * 100) + '%';
}
function fit() {
  if (!ws) return;
  const points = screens().map(position);
  if (!points.length) return;
  const left = Math.min(...points.map((p) => p.x)),
    top = Math.min(...points.map((p) => p.y));
  const w = Math.max(...points.map((p) => p.x)) - left + width;
  const h = Math.max(...points.map((p) => p.y)) - top + height;
  const room = Math.max(100, viewport.clientHeight - 95);
  zoom = Math.min(1.32, (viewport.clientWidth - 54) / w, room / h);
  tx = (viewport.clientWidth - w * zoom) / 2 - left * zoom;
  ty = 18 + (room - h * zoom) / 2 - top * zoom;
  transform();
}
function zoomBy(factor, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
  const next = Math.max(0.06, Math.min(3, zoom * factor));
  tx = x - ((x - tx) * next) / zoom;
  ty = y - ((y - ty) * next) / zoom;
  zoom = next;
  transform();
}
function place(screen) {
  const { x, y } = position(screen);
  const card = cards.get(screen.id);
  card.style.left = x + 'px';
  card.style.top = y + 'px';
}
const layerName = (type) => (type === 'capture' ? 'Capture' : 'Proposal');
function preview(screen, type) {
  const asset = screen[type];
  if (!asset) return el('span', 'No ' + type + ' supplied', 'absent');
  const img = el('img');
  img.alt = screen.title + ' · ' + layerName(type);
  img.draggable = false;
  img.addEventListener('error', () => img.replaceWith(el('span', 'Image unavailable', 'absent')), {
    once: true,
  });
  img.src = '/files/' + asset.file;
  return img;
}
function renderBoard() {
  cards = new Map();
  world.replaceChildren();
  const list = screens();
  $('count').textContent = list.length + (list.length === 1 ? ' screen' : ' screens');
  $('empty').hidden = !!list.length;
  for (const screen of list) {
    const card = el('button', undefined, 'frame');
    card.dataset.screen = screen.id;
    card.setAttribute('aria-label', screen.title + ', ' + layerName(layer));
    const caption = el('span', undefined, 'frame-label');
    caption.append(el('span', screen.title), el('span', layerName(layer), 'tag ' + layer));
    const art = el('span', undefined, 'art');
    art.append(preview(screen, layer));
    card.append(caption, art);
    card.onclick = () => inspect(screen.id);
    cards.set(screen.id, card);
    world.append(card);
    place(screen);
  }
  inspect(selected);
}
function inspect(id) {
  selected = id;
  const screen = active();
  $('inspector').hidden = !screen;
  if (!screen) return;
  for (const [key, card] of cards) card.setAttribute('aria-pressed', String(key === id));
  $('jump').value = id;
  $('screen-title').textContent = screen.title;
  $('screen-id').textContent = screen.id;
  $('intent').textContent = screen.intent;
  $('note').value = position(screen).note;
  $('sources').replaceChildren();
  for (const type of ['proposal', 'capture']) {
    const source = el('div', undefined, 'source');
    source.append(
      el('span', type === 'capture' ? 'Implementation capture' : 'Design proposal', 'tag ' + type),
      el('p', screen[type]?.source ?? 'Not supplied'),
    );
    $('sources').append(source);
  }
  $('evidence').replaceChildren();
  if (!screen.evidence.length) $('evidence').append(el('p', 'No checks recorded.'));
  for (const item of screen.evidence) {
    const link = el('a', item.summary, 'evidence');
    link.href = '/files/' + item.file;
    link.target = '_blank';
    link.rel = 'noopener';
    $('evidence').append(link);
  }
}
function selectGroup(id) {
  groupId = id;
  const list = screens();
  selected = list[0]?.id;
  $('jump').replaceChildren(...list.map((s) => new Option(s.title, s.id)));
  $('jump').hidden = !list.length;
  renderBoard();
  fit();
}
function toggleLayer(type) {
  layer = type;
  for (const key of ['proposal', 'capture']) $(key).setAttribute('aria-pressed', String(key === type));
  renderBoard();
}
$('flow').onchange = (e) => selectGroup(e.target.value);
$('jump').onchange = (e) => {
  inspect(e.target.value);
  const pos = position(active());
  tx = viewport.clientWidth / 2 - (pos.x + width / 2) * zoom;
  ty = (viewport.clientHeight - 42) / 2 - (pos.y + height / 2) * zoom;
  transform();
};
$('proposal').onclick = () => toggleLayer('proposal');
$('capture').onclick = () => toggleLayer('capture');
$('note').oninput = (e) => updateEntry(active(), { note: e.target.value });
$('compare').onclick = () => {
  const screen = active();
  $('comparison-title').textContent = screen.title;
  $('pair').replaceChildren();
  for (const type of ['proposal', 'capture']) {
    const figure = el('figure');
    const container = el('div', undefined, 'pair-asset');
    container.append(preview(screen, type));
    figure.append(
      el('strong', type === 'proposal' ? 'Design proposal' : 'Implementation capture'),
      el('figcaption', screen[type]?.source ?? 'Not supplied'),
      container,
    );
    $('pair').append(figure);
  }
  $('comparison').showModal();
  $('close').focus();
};
$('close').onclick = () => $('comparison').close();
$('fit').onclick = fit;
$('in').onclick = () => zoomBy(1.2);
$('out').onclick = () => zoomBy(1 / 1.2);
viewport.onwheel = (event) => {
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) {
    const rect = viewport.getBoundingClientRect();
    zoomBy(Math.exp(-event.deltaY * 0.012), event.clientX - rect.left, event.clientY - rect.top);
  } else {
    tx -= event.shiftKey ? event.deltaY : event.deltaX;
    ty -= event.shiftKey ? 0 : event.deltaY;
    transform();
  }
};
viewport.onpointerdown = (e) => {
  if (!ws || drag || (e.button !== 0 && e.button !== 1)) return;
  const card = e.button === 0 && e.target.closest('.frame');
  const screen = card ? ws.screens.find((s) => s.id === card.dataset.screen) : null;
  if (screen) {
    inspect(screen.id);
    card.focus({ preventScroll: true });
  }
  const start = screen ? position(screen) : { x: tx, y: ty };
  drag = { pointer: e.pointerId, screen, atX: e.clientX, atY: e.clientY, x: start.x, y: start.y };
  viewport.setPointerCapture(e.pointerId);
};
viewport.onpointermove = (e) => {
  if (!drag || drag.pointer !== e.pointerId) return;
  const dx = e.clientX - drag.atX,
    dy = e.clientY - drag.atY;
  if (Math.hypot(dx, dy) < 3 && !drag.moved) return;
  drag.moved = true;
  viewport.classList.add('moving');
  if (drag.screen) {
    updateEntry(drag.screen, { x: Math.round(drag.x + dx / zoom), y: Math.round(drag.y + dy / zoom) });
    place(drag.screen);
  } else {
    tx = drag.x + dx;
    ty = drag.y + dy;
    transform();
  }
};
viewport.onlostpointercapture = (e) => {
  if (drag?.pointer === e.pointerId) {
    drag = null;
    viewport.classList.remove('moving');
  }
};
viewport.onkeydown = (e) => {
  const arrows = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] };
  if (!Object.hasOwn(arrows, e.key)) return;
  e.preventDefault();
  const [dx, dy] = arrows[e.key];
  const screen = ws?.screens.find((s) => s.id === e.target.dataset.screen);
  if (screen) {
    inspect(screen.id);
    const pos = position(screen);
    updateEntry(screen, { x: pos.x + dx * 8, y: pos.y + dy * 8 });
    place(screen);
  } else {
    tx += dx * 30;
    ty += dy * 30;
    transform();
  }
};
$('save').onclick = async () => {
  if (saving || !dirty) return;
  saving = true;
  const sent = JSON.stringify(review);
  status('Saving…');
  try {
    const result = await fetch('/api/review', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision, review }),
    });
    if (!result.ok) throw new Error(await result.text());
    revision = (await result.json()).revision;
    dirty = JSON.stringify(review) !== sent;
  } catch (error) {
    notify(error.message);
  } finally {
    saving = false;
    status();
  }
};
$('export').onclick = () => {
  $('files').open = false;
  const href = URL.createObjectURL(
    new Blob([JSON.stringify(review, null, 2) + '\n'], { type: 'application/json' }),
  );
  const link = el('a');
  link.href = href;
  link.download = 'review.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
};
$('import').onclick = () => {
  $('files').open = false;
  $('upload').click();
};
$('upload').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const next = validateReview(JSON.parse(await file.text()), ws.id);
    if (dirty && !confirm('Replace unsaved edits with this review?')) return;
    review = next;
    changed();
    renderBoard();
    fit();
  } catch (error) {
    notify(error.message);
  } finally {
    e.target.value = '';
  }
};
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
try {
  const r = await fetch('/api/workspace');
  if (!r.ok) throw new Error(await r.text());
  ({ workspace: ws, review, revision } = await r.json());
  document.title = ws.title + ' · Design Studio';
  $('title').textContent = ws.title;
  $('flow').replaceChildren(...ws.groups.map((g) => new Option(g.title, g.id)));
  selectGroup(ws.groups[0].id);
  status('Workspace loaded');
  new ResizeObserver(fit).observe(viewport);
} catch (error) {
  $('title').textContent = 'Workspace unavailable';
  $('files').hidden = true;
  $('proposal').disabled = true;
  $('capture').disabled = true;
  notify(error.message);
}
