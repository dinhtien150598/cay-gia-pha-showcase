// Tái hiện đúng flow owner: login → /tree → LOAD LẠI trang (reload) → quan sát trắng + console + network.
import { chromium } from 'playwright';

const errors = [];
const failedRequests = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 300)}`));
page.on('console', (msg) => {
  const text = msg.text();
  if (msg.type() === 'error') errors.push(`CONSOLE ERROR: ${text.slice(0, 300)}`);
  if (msg.type() === 'warning' && !text.includes('Download the React DevTools'))
    errors.push(`CONSOLE WARN: ${text.slice(0, 300)}`);
});
page.on('requestfailed', (req) =>
  failedRequests.push(`FAILED: ${req.method()} ${req.url()} — ${req.failure()?.errorText}`),
);
page.on('response', (res) => {
  if (res.status() >= 400) failedRequests.push(`HTTP ${res.status()}: ${res.url()}`);
});

// login
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });

// Vào /tree lần đầu
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(4000);
console.log('--- LẦN ĐẦU vào /tree:');
console.log('  nodes:', await page.locator('.react-flow__node').count());
console.log(
  '  body text (200 ký tự đầu):',
  (await page.locator('body').textContent())?.slice(0, 200),
);
await page.screenshot({ path: '/tmp/tree-first.png' });

// LOAD LẠI trang (đúng hiện tượng owner báo)
await page.reload();
await page.waitForTimeout(6000);
console.log('--- SAU KHI LOAD LẠI /tree:');
console.log('  nodes:', await page.locator('.react-flow__node').count());
const bodyText = (await page.locator('body').textContent()) ?? '';
console.log('  body length:', bodyText.length, '| text:', bodyText.slice(0, 200));
await page.screenshot({ path: '/tmp/tree-reload.png' });

console.log('--- errors/warnings:', errors.length ? errors : 'không có');
console.log('--- failed requests:', failedRequests.length ? failedRequests : 'không có');
await browser.close();
