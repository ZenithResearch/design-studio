// Optional end-to-end check. It operates on a temporary copy of the example.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
async function run() {
  const { serverFor } = await import('../studio.mjs');
  const tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'studio-browser-')));
  const workspace = path.join(tmp, 'example');
  await fs.cp(path.join(__dirname, '../examples/fieldnotes'), workspace, {
    recursive: true,
    filter: (src) => path.basename(src) !== 'review.json',
  });
  const server = serverFor(workspace);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const visible = async (locator) => {
      await locator.waitFor({ state: 'visible' });
    };
    await page.goto('http://127.0.0.1:' + server.address().port);
    const card = page.locator('[data-screen="library-shelf"]');
    await visible(card);
    await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth));
    if (process.env.STUDIO_SCREENSHOT) await page.screenshot({ path: process.env.STUDIO_SCREENSHOT });
    await page.getByRole('button', { name: 'Compare visuals' }).click();
    await visible(page.getByRole('dialog').getByText('Implementation capture', { exact: true }));
    assert.equal(await page.locator('#pair img').count(), 2);
    await page.keyboard.press('Escape');
    const evidencePath = await page.locator('#evidence a').getAttribute('href');
    const record = await page.request.get(new URL(evidencePath, page.url()).href);
    assert(record.ok() && (await record.text()).includes('Source: fixture.html'));
    await page.getByLabel('Inspect screen').selectOption('volume-detail');
    await visible(page.getByRole('heading', { name: 'Volume detail', exact: true }));
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await page.getByRole('button', { name: 'Captures', exact: true }).click();
    await visible(card.locator('img[src$="shelf-capture.png"]'));
    const scale = await page.locator('#scale').textContent();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    assert.notEqual(await page.locator('#scale').textContent(), scale);
    const before = await card.boundingBox();
    const surface = await page.locator('#viewport').boundingBox();
    await page.mouse.move(surface.x + 8, surface.y + 8);
    await page.mouse.down();
    await page.mouse.move(surface.x + 35, surface.y + 25);
    await page.mouse.up();
    assert((await card.boundingBox()).x > before.x + 20);
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    const frame = await card.boundingBox();
    await page.mouse.move(frame.x + 50, frame.y + 65);
    await page.mouse.down();
    await page.mouse.move(frame.x + 92, frame.y + 83, { steps: 4 });
    await page.mouse.up();
    await page.getByLabel('Review note').fill('Compare the catalog heading.');
    await page.getByRole('button', { name: 'Save review', exact: true }).click();
    await visible(page.getByText('Saved to workspace', { exact: true }));
    const reviewFile = path.join(workspace, 'review.json');
    const original = JSON.parse(await fs.readFile(reviewFile));
    const entry = original.entries.find((x) => x.screenId === 'library-shelf');
    assert(entry.x > 0 && entry.y > 0);
    await page.reload();
    await visible(card);
    assert.equal(await page.getByLabel('Review note').inputValue(), entry.note);
    assert.equal(await card.evaluate((el) => el.style.left), entry.x + 'px');
    await page.getByLabel('Review file options').click();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export review JSON' }).click();
    const exportFile = path.join(tmp, 'export.json');
    await (await downloaded).saveAs(exportFile);
    assert.deepEqual(JSON.parse(await fs.readFile(exportFile)), original);
    await page.getByLabel('Review note').fill('Another pass');
    await page.getByRole('button', { name: 'Save review', exact: true }).click();
    await visible(page.getByText('Saved to workspace', { exact: true }));
    await page.locator('#upload').setInputFiles(exportFile);
    await visible(page.getByText('Unsaved edits', { exact: true }));
    assert.equal(await page.getByLabel('Review note').inputValue(), entry.note);
    await page.getByRole('button', { name: 'Save review', exact: true }).click();
    await visible(page.getByText('Saved to workspace', { exact: true }));
    assert.deepEqual(JSON.parse(await fs.readFile(reviewFile)), original);
    await page
      .locator('#upload')
      .setInputFiles({
        name: 'wrong.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ ...original, workspaceId: 'other-project' })),
      });
    await visible(page.getByText('Review belongs to a different workspace.'));
    await page.keyboard.press('Escape');
    assert.deepEqual(JSON.parse(await fs.readFile(reviewFile)), original);
    assert.equal(await page.getByLabel('Review note').inputValue(), entry.note);
    await page.getByLabel('Flow', { exact: true }).selectOption('collection');
    await page.getByRole('button', { name: 'Captures', exact: true }).click();
    await visible(page.getByText('No capture supplied', { exact: true }));
    await visible(page.getByText('No checks recorded.', { exact: true }));
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('Browser review flow passed in Chromium ' + browser.version());
  } finally {
    await browser?.close();
    server.close();
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
