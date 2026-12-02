import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { newWorkspace, readWorkspace, readReview, writeReview } from '../lib/workspace.mjs';
import { validateReview, validateWorkspace } from '../ui/format.mjs';
import { serverFor } from '../studio.mjs';
const demo = fileURLToPath(new URL('../examples/fieldnotes', import.meta.url));
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return fs.realpathSync(dir);
}
test('create a workspace and preserve existing contents on retry', (t) => {
  const dir = path.join(temp(t), 'board');
  newWorkspace(dir, 'New board');
  const ws = readWorkspace(dir);
  assert.equal(ws.title, 'New board');
  assert.deepEqual(ws.screens, []);
  assert.throws(() => newWorkspace(dir, 'Changed'), /EEXIST/);
  assert.deepEqual(readWorkspace(dir), ws);
});
test('validate workspace assets, IDs, group membership and review identity', (t) => {
  const ws = readWorkspace(demo);
  const invalid = (change) => {
    const copy = structuredClone(ws);
    change(copy);
    assert.throws(() => validateWorkspace(copy));
  };
  invalid((x) => x.screens.push(x.screens[0]));
  invalid((x) => (x.screens[0].group = 'missing'));
  invalid((x) => (x.screens[0].proposal.file = 'assets/../capture.png'));
  invalid((x) => x.version++);
  const dir = temp(t);
  fs.cpSync(demo, dir, { recursive: true, filter: (src) => path.basename(src) !== 'review.json' });
  const asset = path.join(dir, ws.screens[0].proposal.file);
  fs.unlinkSync(asset);
  assert.throws(() => readWorkspace(dir), /ENOENT/);
  fs.symlinkSync(path.join(demo, 'workspace.json'), asset);
  assert.throws(() => readWorkspace(dir), /inside the workspace/);
  assert.throws(
    () => validateReview({ version: 1, workspaceId: 'other', entries: [] }, ws.id),
    /different workspace/,
  );
});
test('portable review preserves notes, coordinates and earlier IDs; stale saves preserve disk', (t) => {
  const dir = temp(t);
  fs.cpSync(demo, dir, { recursive: true, filter: (src) => path.basename(src) !== 'review.json' });
  const ws = readWorkspace(dir);
  const { review, revision } = readReview(dir, ws.id);
  review.entries = [
    { screenId: 'library-shelf', x: -90, y: 42, note: 'Check spacing.' },
    { screenId: 'retired-screen', x: 1, y: 2, note: 'Prior evidence' },
  ];
  const saved = writeReview(dir, review, revision);
  const other = temp(t);
  fs.cpSync(dir, other, { recursive: true });
  assert.deepEqual(readReview(other, ws.id), { review, revision: saved });
  assert.throws(() => writeReview(dir, { ...review, entries: [] }, revision), /changed on disk/);
  assert.deepEqual(readReview(dir, ws.id).review, review);
  assert.throws(
    () => validateReview({ ...review, entries: [review.entries[0], review.entries[0]] }, ws.id),
    /duplicate/,
  );
});
test('loopback endpoint validates origin, content, revision and declared file types', async (t) => {
  const dir = temp(t);
  fs.cpSync(demo, dir, { recursive: true, filter: (src) => path.basename(src) !== 'review.json' });
  const server = serverFor(dir);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const { workspace, review, revision } = await (await fetch(origin + '/api/workspace')).json();
  assert.equal(workspace.id, 'fieldnotes-library');
  const put = (data, from) =>
    fetch(origin + '/api/review', {
      method: 'PUT',
      headers: { origin: from, 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
  assert.equal((await put({ review, revision }, 'http://elsewhere')).status, 403);
  assert.equal((await put({ review: { ...review, version: 2 }, revision }, origin)).status, 400);
  assert.equal((await put({ review, revision }, origin)).status, 200);
  assert.equal((await put({ review, revision }, origin)).status, 409);
  assert.equal((await fetch(origin + '/files/fixture.html')).status, 404);
});
