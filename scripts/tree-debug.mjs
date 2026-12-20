import { chromium } from 'playwright';
const logs = [];
const net = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text().slice(0, 180)}`));
page.on('pageerror', (err) => logs.push(`[PAGEERROR] ${err.message.slice(0, 300)}`));
page.on('response', (res) => {
  if (res.url().includes('/api/') || res.status() >= 400)
    net.push(
      `${res.request().method()} ${res.url().replace('http://localhost:3000', '')} → ${res.status()}`,
    );
});
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });
console.log('login OK');
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(8000);
console.log('URL:', page.url());
console.log('--- network:');
net.forEach((l) => console.log('  ', l));
console.log('--- console:');
logs.forEach((l) => console.log('  ', l));
const bodyText = (await page.locator('body').textContent())?.slice(0, 400);
console.log('--- body:', bodyText);
await page.screenshot({ path: '/tmp/tree-debug.png', fullPage: true });
await browser.close();
