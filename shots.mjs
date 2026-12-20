import puppeteer from 'puppeteer-core';
const base = process.env.BASE || 'http://localhost:8799';
const out = process.env.OUT || 'shots';
const fs = await import('node:fs'); fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=2'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
await page.goto(base, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 800));

// 1. main chat (Boss selected by default)
await page.screenshot({ path: `${out}/1-main-chat.png` });

// 2. HQ channel
await page.evaluate(() => { const rows=[...document.querySelectorAll('.row')]; rows.find(r=>r.textContent.includes('HQ'))?.click(); });
await new Promise(r => setTimeout(r, 600));
await page.screenshot({ path: `${out}/2-hq-channel.png` });

// 3. permission cards in Boss chat
await page.evaluate(() => { const rows=[...document.querySelectorAll('.row')]; rows.find(r=>r.textContent.includes('Boss'))?.click(); });
await new Promise(r => setTimeout(r, 600));
await page.screenshot({ path: `${out}/3-permission-cards.png` });

// 4. new bot modal
await page.evaluate(() => { [...document.querySelectorAll('.side-actions button')].find(b=>b.textContent.includes('New bot'))?.click(); });
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: `${out}/4-modal.png` });

await browser.close();
console.log('done');
