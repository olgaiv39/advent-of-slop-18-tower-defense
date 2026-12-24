const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

const project = 'advent-of-slop-18-tower-defense';
const url = process.env.PLAY_URL || `http://127.0.0.1:4173/${project}/`;
const capture = !process.env.PLAY_URL;
const previewPath = 'public/preview.png';

function png(buffer, w, h) {
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(buffer.readUInt32BE(16), w);
  assert.equal(buffer.readUInt32BE(20), h);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, args: ['--no-sandbox'] });
  const errors = [];
  const output = 'qa-output';
  if (capture) await fs.mkdir(output, { recursive: true });

  async function open(viewport, mobile = false) {
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile, acceptDownloads: true });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    await page.clock.install();
    const response = await page.goto(url);
    assert.ok(response.ok());
    await page.getByRole('button', { name: /Begin the Night/ }).waitFor();
    assert.equal(await page.title(), 'The Midnight Bloom — Sixty Seconds Until a Miracle');
    assert.equal(await page.locator('advent-badge').getAttribute('day'), '18');
    assert.equal(await page.locator('advent-badge').getAttribute('name'), 'Tower defense');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('.environment').evaluate((image) => image.naturalWidth), 1440);
    await framing(page);
    return page;
  }

  async function framing(page) {
    const metrics = await page.evaluate(() => {
      const globe = document.querySelector('.globe').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, ratio: globe.width / globe.height, left: globe.left };
    });
    assert.ok(metrics.overflow <= 0, 'No horizontal overflow');
    assert.ok(Math.abs(metrics.ratio - 1.5) < 0.015, 'Preserve the globe proportions');
    assert.ok(metrics.left >= 0);
  }

  async function slowFrames(page) {
    await page.evaluate(() => {
      const cancel = window.cancelAnimationFrame;
      window.requestAnimationFrame = (callback) => -window.setTimeout(() => callback(performance.now()), 750);
      window.cancelAnimationFrame = (id) => id < 0 ? window.clearTimeout(-id) : cancel.call(window, id);
    });
  }

  async function plant(page, kind, i, tap = false) {
    const seed = page.locator(`[data-seed="${kind}"]`);
    for (let i = 0; i < 30 && await seed.getAttribute('data-affordable') === 'false'; i++) {
      await page.clock.runFor(200);
    }
    assert.equal(await seed.getAttribute('data-affordable'), 'true', `Afford ${kind} at ${await page.locator('#clock').textContent()}s remaining`);
    const bed = page.locator(`[data-plot="${i}"]`);
    if (tap) {
      await seed.tap();
      await bed.tap();
    } else {
      await seed.click();
      await bed.click();
    }
    assert.equal(await bed.getAttribute('data-occupied'), 'true', `Plant ${kind} at bed ${i + 1}`);
  }

  async function defend(page, tap = false) {
    const started = await page.evaluate(() => performance.now());
    await page.evaluate(() => {
      new MutationObserver((_, observer) => {
        if (document.querySelector('.page').dataset.state === 'win') {
          window.wonAt = performance.now();
          observer.disconnect();
        }
      }).observe(document.querySelector('.page'), { attributes: true });
    });
    const orders = [
      [0, 'rose', 5], [0, 'rose', 8], [5400, 'sun', 3], [7300, 'orchid', 9],
      [10200, 'rose', 6], [4000, 'lavender', 7], [6000, 'orchid', 4],
    ];
    for (const [wait, kind, index] of orders) {
      if (wait) await page.clock.runFor(wait);
      await plant(page, kind, index, tap);
      if (capture && tap && kind === 'orchid' && index === 9) {
        await page.screenshot({ path: `${output}/mobile-play.jpg`, type: 'jpeg', quality: 89 });
      }
    }
    const now = await page.evaluate(() => performance.now());
    await page.clock.runFor(59800 - (now - started));
    assert.equal(await page.locator('.page').getAttribute('data-state'), 'playing');
    await page.clock.runFor(1200);
    await page.getByRole('heading', { name: 'Midnight has arrived.' }).waitFor();
    const wonAt = (await page.evaluate(() => window.wonAt)) - started;
    assert.ok(wonAt >= 60000 && wonAt <= 60751, `Victory should land within one 750 ms frame of midnight: ${wonAt} ms`);
    console.log(`${tap ? 'Mobile' : 'Desktop'} victory at ${wonAt} active ms with 750 ms frame gaps.`);
  }

  async function postcardFrom(page) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download the postcard/ }).click(),
    ]);
    assert.equal(download.suggestedFilename(), 'the-midnight-bloom-christmas-postcard.png');
    assert.equal(await download.failure(), null);
    const postcard = await fs.readFile(await download.path());
    png(postcard, 1800, 1320);
    const opened = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, postcard.toString('base64'));
    assert.deepEqual(opened, [1800, 1320]);
    return download;
  }

  try {
    const page = await open({ width: 1440, height: 900 });
    if (capture) {
      await page.clock.runFor(450);
      await page.screenshot({ path: `${output}/desktop.jpg`, type: 'jpeg', quality: 87 });
    }
    await page.getByRole('button', { name: 'Share' }).click();
    const share = page.getByRole('link', { name: 'LinkedIn' });
    assert.ok((await share.getAttribute('href')).includes('linkedin.com/sharing/'));
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Sound off' }).click();
    await page.waitForFunction(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'true');
    await page.getByRole('button', { name: 'Sound on' }).click();

    await slowFrames(page);
    await page.getByRole('button', { name: /Begin the Night/ }).click();
    await new Promise((resolve) => setTimeout(resolve, 3200));
    const reading = Number(await page.locator('#clock').textContent());
    assert.ok(reading <= 58 && reading >= 56, `Active countdown after 3.2 real seconds at ~1.33 FPS: ${reading}`);
    console.log(`Real-time 3.2-second low-FPS probe: ${reading} seconds shown.`);
    await page.clock.pauseAt(new Date(Date.now() + 10000));
    await page.getByRole('button', { name: 'Restart' }).click();
    assert.equal(await page.locator('#clock').textContent(), '60');
    await page.keyboard.press('Escape');
    await page.clock.runFor(5000);
    assert.equal(await page.locator('#clock').textContent(), '60');
    await page.getByRole('button', { name: /Resume the Night/ }).click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.getByText('Garden paused', { exact: true }).waitFor();
    await page.clock.runFor(1700);
    assert.equal(await page.locator('#clock').textContent(), '60');
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.getByRole('button', { name: /Resume the Night/ }).click();
    await page.clock.runFor(24900);
    await page.getByRole('heading', { name: 'Some flowers need a little more time.' }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Download the postcard/ }).isVisible(), false);

    await page.getByRole('button', { name: 'Play again' }).click();
    await page.keyboard.press('2');
    assert.equal(await page.locator('[data-seed="rose"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-plot="5"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-plot="5"]').getAttribute('data-occupied'), 'true');
    await page.getByRole('button', { name: 'Restart' }).click();
    assert.equal(await page.locator('[data-occupied]').count(), 0);

    await defend(page);
    assert.match(await page.locator('#end-score').textContent(), /warmth kept/);
    await page.getByText('And the garden is still alive.', { exact: true }).waitFor();

    // Export while the win is still animating. The postcard itself is already fully bloomed.
    const download = await postcardFrom(page);
    if (capture) await download.saveAs(`${output}/christmas-postcard.png`);
    await page.clock.runFor(5300);

    if (capture) {
      await page.mouse.move(20, 120);
      await page.screenshot({ path: `${output}/victory.jpg`, type: 'jpeg', quality: 89, animations: 'disabled' });
      await page.setViewportSize({ width: 1200, height: 630 });
      await page.clock.runFor(850);
      await framing(page);
      await page.screenshot({ path: previewPath, type: 'png', animations: 'disabled' });
      const painted = await page.locator('#garden').evaluate((canvas) => {
        const ctx = canvas.getContext('2d');
        const center = ctx.getImageData(Math.round(canvas.width * 0.48), Math.round(canvas.height * 0.428), 19, 19).data;
        return [...center].filter((value, i) => i % 4 === 3 && value >= 190).length;
      });
      assert.ok(painted > 30, `The flower is visible after the viewport redraw (${painted} painted pixels)`);
      png(await fs.readFile(previewPath), 1200, 630);
    }

    if (!capture) {
      const og = await page.locator('meta[property="og:image"]').getAttribute('content');
      assert.equal(og, new URL('preview.png', process.env.PAGES_SITE_URL || url).href);
      const preview = await page.request.get(new URL('preview.png', url).href);
      assert.ok(preview.ok());
      png(await preview.body(), 1200, 630);
    }
    console.log('Desktop verified: idle defeat, manual and hidden-tab pause, keyboard, replay, restart, four-defender victory, muted-by-default audio, badge sharing, and a decoded 1800 × 1320 postcard.');
    await page.close();

    const mobile = await open({ width: 390, height: 844 }, true);
    if (capture) await mobile.screenshot({ path: `${output}/mobile.jpg`, type: 'jpeg', quality: 89 });
    await slowFrames(mobile);
    await mobile.clock.pauseAt(new Date(Date.now() + 10000));
    await mobile.getByRole('button', { name: /Begin the Night/ }).tap();
    await mobile.clock.runFor(24900);
    await mobile.getByRole('heading', { name: 'Some flowers need a little more time.' }).waitFor();
    await mobile.getByRole('button', { name: 'Play again' }).tap();
    await defend(mobile, true);
    await postcardFrom(mobile);
    await framing(mobile);
    await mobile.close();
    assert.deepEqual(errors, []);
    console.log('Mobile verified at 390 × 844: opening, touch planting, defeat, victory, postcard, proportional globe, no overflow. No browser errors or failed requests.');
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
