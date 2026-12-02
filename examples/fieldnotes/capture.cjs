// Optional fixture maintenance. Requires Playwright and Chromium.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 460 }, deviceScaleFactor: 2 });
    const fixture = path.join(__dirname, 'fixture.html');
    const url = pathToFileURL(fixture).href;
    const shot = (name) => page.screenshot({ path: path.join(__dirname, 'assets', name + '.png') });
    await page.goto(url);
    assert(await page.getByRole('heading', { name: 'Library shelf' }).isVisible());
    await shot('shelf-capture');
    await page.locator('#open-book').click();
    assert(await page.getByRole('heading', { name: 'Tidal Forms' }).isVisible());
    await shot('detail-capture');
    await page.getByRole('button', { name: 'Save to reading list' }).click();
    assert(await page.getByRole('button', { name: 'Saved to reading list' }).isDisabled());
    await page.getByRole('button', { name: 'Library shelf' }).click();
    assert(await page.getByRole('heading', { name: 'Library shelf' }).isVisible());
    for (const [state, file] of [
      ['catalog', 'shelf'],
      ['detail', 'detail'],
      ['saved', 'list'],
    ]) {
      await page.goto(url + '?mode=proposal&screen=' + state);
      await shot(file + '-proposal');
    }
    const hash = createHash('sha256')
      .update(await fs.readFile(fixture))
      .digest('hex');
    const lines = [
      'Fieldnotes synthetic fixture | Browse & save',
      '',
      'Source: fixture.html, SHA-256 ' + hash,
      'Browser: Chromium ' + browser.version(),
      'Viewport: 360 × 460 CSS pixels, device scale factor 2.',
      '',
      'Observed in the default implementation:',
      '1. Open the fixture. Library shelf is visible (shelf-capture.png).',
      '2. Select Tidal Forms. Its detail heading is visible (detail-capture.png).',
      '3. Choose Save to reading list. The button reads Saved to reading list and is disabled.',
      '4. Choose Library shelf. The catalog heading is visible again.',
      '',
      'Coverage ends at the button acknowledgement and return navigation.',
      'The personal reading list screen is a proposal. Persistence across visits was not exercised.',
    ];
    await fs.writeFile(path.join(__dirname, 'evidence/browse-and-save.txt'), lines.join('\n') + '\n');
    console.log('Captured two implementation states and three proposals. Four fixture checks passed.');
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
