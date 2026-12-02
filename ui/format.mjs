// Version 1 is shared by the browser, CLI and local file server.
function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}
function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function text(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
function id(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
}
function unique(items, key, label) {
  requireValue(Array.isArray(items), label + ' must be an array.');
  const ids = new Set();
  for (const item of items) {
    requireValue(
      object(item) && id(item[key]) && !ids.has(item[key]),
      'Invalid or duplicate ID in ' + label + '.',
    );
    ids.add(item[key]);
  }
  return ids;
}
export function mediaPath(path, kind) {
  if (
    typeof path !== 'string' ||
    !path.split('/').every((part) => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part))
  )
    return false;
  return kind === 'evidence'
    ? path.startsWith('evidence/') && /\.(txt|md)$/i.test(path)
    : path.startsWith('assets/') && /\.(png|jpe?g|webp)$/i.test(path);
}
export function validateWorkspace(ws) {
  requireValue(object(ws) && ws.version === 1, 'Unsupported workspace version.');
  requireValue(id(ws.id) && text(ws.title), 'Workspace needs an ID and title.');
  const groups = unique(ws.groups, 'id', 'groups');
  requireValue(
    groups.size && ws.groups.every((group) => text(group.title)),
    'Each workspace needs named groups.',
  );
  unique(ws.screens, 'id', 'screens');
  for (const screen of ws.screens) {
    requireValue(
      text(screen.title) && groups.has(screen.group) && text(screen.intent),
      'Check title, group and intent on ' + screen.id + '.',
    );
    for (const layer of ['proposal', 'capture']) {
      const asset = screen[layer];
      if (asset == null) continue;
      requireValue(
        object(asset) && mediaPath(asset.file, 'image') && text(asset.source),
        'Invalid ' + layer + ' asset or source on ' + screen.id + '.',
      );
    }
    requireValue(Array.isArray(screen.evidence), 'Expected an evidence list on ' + screen.id + '.');
    for (const item of screen.evidence) {
      requireValue(
        object(item) && text(item.summary) && mediaPath(item.file, 'evidence'),
        'Invalid evidence on ' + screen.id + '.',
      );
    }
  }
  return ws;
}
export function emptyReview(workspaceId) {
  return { version: 1, workspaceId, entries: [] };
}
export function validateReview(review, workspaceId) {
  requireValue(object(review) && review.version === 1, 'Unsupported review version.');
  requireValue(review.workspaceId === workspaceId, 'Review belongs to a different workspace.');
  unique(review.entries, 'screenId', 'review entries');
  for (const entry of review.entries) {
    requireValue(
      Number.isSafeInteger(entry.x) && Number.isSafeInteger(entry.y) && typeof entry.note === 'string',
      'Each review entry needs integer coordinates and a text note.',
    );
  }
  return review;
}
