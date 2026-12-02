import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { emptyReview, validateWorkspace, validateReview } from '../ui/format.mjs';

export const json = (value) => JSON.stringify(value, null, 2) + '\n';
export function inside(root, relative) {
  const actual = fs.realpathSync(path.join(root, relative));
  if (!actual.startsWith(root + path.sep) || !fs.statSync(actual).isFile())
    throw new Error('Expected a file inside the workspace: ' + relative);
  return actual;
}
export function readWorkspace(root) {
  const ws = validateWorkspace(JSON.parse(fs.readFileSync(inside(root, 'workspace.json'), 'utf8')));
  for (const screen of ws.screens) {
    for (const asset of [screen.proposal, screen.capture, ...screen.evidence]) {
      if (asset) inside(root, asset.file);
    }
  }
  return ws;
}
export function readReview(root, id) {
  const file = path.join(root, 'review.json');
  let raw;
  try {
    if (!fs.lstatSync(file).isFile()) throw new Error('review.json must be a regular file.');
    raw = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const review = raw === undefined ? emptyReview(id) : validateReview(JSON.parse(raw), id);
  return { review, revision: digest(raw ?? '') };
}
const digest = (raw) => createHash('sha256').update(raw).digest('hex');
export function writeReview(root, review, revision) {
  const ws = readWorkspace(root);
  validateReview(review, ws.id);
  const lock = path.join(root, '.studio-review.lock');
  let handle;
  try {
    handle = fs.openSync(lock, 'wx');
  } catch (error) {
    if (error.code === 'EEXIST') throw conflict('A workspace save is already in progress.');
    throw error;
  }
  const tmp = path.join(root, '.studio-' + randomUUID() + '.tmp');
  try {
    if (readReview(root, ws.id).revision !== revision)
      throw conflict('Review changed on disk. Export your edits, then reload to reconcile.');
    const raw = json(review);
    fs.writeFileSync(tmp, raw, { flag: 'wx' });
    fs.renameSync(tmp, path.join(root, 'review.json'));
    return digest(raw);
  } finally {
    fs.rmSync(tmp, { force: true });
    fs.closeSync(handle);
    fs.unlinkSync(lock);
  }
}
function conflict(message) {
  return Object.assign(new Error(message), { status: 409 });
}

export function newWorkspace(dir, title) {
  const id = randomUUID();
  const workspace = validateWorkspace({
    version: 1,
    id,
    title,
    groups: [{ id: 'main', title: 'Main flow' }],
    screens: [],
  });
  // Exclusive directory creation preserves existing projects, including empty directories.
  fs.mkdirSync(dir);
  const created = [dir];
  try {
    for (const name of ['assets', 'evidence']) {
      const folder = path.join(dir, name);
      fs.mkdirSync(folder);
      created.push(folder);
    }
    fs.writeFileSync(path.join(dir, 'workspace.json'), json(workspace), { flag: 'wx' });
  } catch (error) {
    // Only remove empty directories this call created.
    for (const folder of created.reverse()) {
      try {
        fs.rmdirSync(folder);
      } catch {}
    }
    throw error;
  }
}
