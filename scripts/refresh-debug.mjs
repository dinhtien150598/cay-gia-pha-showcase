// Thí nghiệm quyết định: access token HẾT HẠN → reload /tree → tự refresh ngầm hay đá ra /login?
import { chromium } from 'playwright';
import fs from 'node:fs';

const expired = fs.readFileSync('/tmp/expired-token.txt', 'utf8').trim();
const errors = [];
const network = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 200)}`));
page.on('response', (res) => {
  if (res.url().includes('/auth/') || res.status() >= 400)
    network.push(
      `${res.request().method()} ${res.url().replace('http://localhost:3000', '')} → ${res.status()}`,
    );
});

// 1. Login thật (để có refresh token hợp lệ trong localStorage)
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });
const oldAccess = await page.evaluate(() => localStorage.getItem('cay-gia-pha-token'));
const hasRefresh = await page.evaluate(() =>
  Boolean(localStorage.getItem('cay-gia-pha-refresh-token')),
);
console.log('1. login OK | refresh token:', hasRefresh);

// 2. Ghi đè access token bằng token HẾT HẠN (mô phỏng "quá 15 phút")
await page.evaluate((token) => localStorage.setItem('cay-gia-pha-token', token), expired);
console.log('2. access token đã bị thay bằng token hết hạn');

// 3. LOAD LẠI /tree — quan sát
network.length = 0;
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(6000);
console.log('3. sau reload — URL:', page.url());
console.log('   network:', network);
console.log('   nodes:', await page.locator('.react-flow__node').count());
const onLogin = page.url().includes('/login');
console.log(
  '   bị đá ra /login:',
  onLogin ? '❌ CÓ — BUG TÁI HIỆN' : '✅ không — tự refresh ngầm hồi phục',
);
const newAccess = await page.evaluate(() => localStorage.getItem('cay-gia-pha-token'));
console.log('   access token đã xoay mới:', newAccess !== expired && newAccess !== oldAccess);
await page.screenshot({ path: '/tmp/refresh-debug.png' });
console.log('--- errors:', errors.length ? errors : 'không có');
await browser.close();
