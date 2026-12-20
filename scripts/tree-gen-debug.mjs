import { chromium } from 'playwright';
const logs = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text().slice(0, 180)}`));
page.on('pageerror', (err) => logs.push(`[PAGEERROR] ${err.message.slice(0, 300)}`));
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });
await page.goto('http://localhost:3000/tree');
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
await page.waitForTimeout(1500);
const nodes = await page.locator('.react-flow__node').count();
const badges = await page.locator('text=/^Đời \\d/').allTextContents();
console.log('1. depth=3 nodes:', nodes, '| badges:', badges);
const rootLabel = await page.evaluate(() => {
  const el = document.querySelector('.ring-2.ring-emerald-700');
  return el?.querySelector('p.font-semibold')?.textContent ?? 'không thấy';
});
console.log('2. root ring:', rootLabel);
const firstCard = page.locator('.react-flow__node button').first();
await firstCard.click();
await page.waitForTimeout(1000);
const panel = await page.locator('aside').count();
const ring = await page.evaluate(() => {
  for (const c of document.querySelectorAll('.react-flow__node button')) {
    if (c.className.includes('ring-2') && c.className.includes('emerald-800')) return true;
  }
  return false;
});
console.log('3. click → panel:', panel > 0, '| selected ring:', ring);
await page.locator('input[type=range]').evaluate((el) => {
  el.value = '9';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.waitForTimeout(3000);
const badges9 = await page.locator('text=/^Đời \\d/').allTextContents();
const nodes9 = await page.locator('.react-flow__node').count();
console.log('4. depth=9 nodes:', nodes9, '| badges:', badges9);
await page.screenshot({ path: '/tmp/tree-gen.png', fullPage: true });
console.log('--- errors:', errors.length ? errors : 'không có');
await browser.close();
