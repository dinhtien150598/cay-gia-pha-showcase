// Money-test: login → pnpm db:seed chạy lại giữa chừng → reload /tree + /profile
// phải VẪN đăng nhập (user id giữ nguyên sau seed v2) — không 401, không trắng.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';

const errors = [];
const badResponses = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 200)}`));
page.on('response', (res) => {
  if (res.status() >= 400)
    badResponses.push(`${res.request().method()} ${res.url().slice(-50)} → ${res.status()}`);
});

// 1. Login admin (token gắn user id)
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });
const userIdBefore = await page.evaluate(
  () => JSON.parse(localStorage.getItem('cay-gia-pha-user') ?? '{}').id,
);
console.log('1. login OK | user id:', userIdBefore);

// 2. Vào /tree — cây hiển thị
await page.goto('http://localhost:3000/tree');
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
console.log('2. /tree nodes:', await page.locator('.react-flow__node').count());

// 3. CHẠY DB:SEED GIỮA CHỪNG (đúng kịch bản owner: pnpm dev → db:seed → load lại)
console.log('3. chạy pnpm db:seed giữa chừng…');
execSync('pnpm db:seed', { cwd: '/Users/seneit/Desktop/Workspace/CayGiaPha', stdio: 'ignore' });

// 4. Load lại /tree — user id giữ nguyên → vẫn đăng nhập
await page.reload();
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
const userIdAfter = await page.evaluate(
  () => JSON.parse(localStorage.getItem('cay-gia-pha-user') ?? '{}').id,
);
console.log(
  '4. sau reseed — user id giữ nguyên:',
  userIdBefore === userIdAfter,
  '| nodes:',
  await page.locator('.react-flow__node').count(),
);

// 5. /profile không 401
await page.goto('http://localhost:3000/profile');
await page.waitForTimeout(1500);
const profileText = (await page.locator('main').textContent()) ?? '';
console.log(
  '5. /profile lỗi 401:',
  profileText.includes('401') ? '❌ CÓ' : '✅ không',
  '| tên hiện:',
  profileText.includes('Quản trị demo'),
);
await page.screenshot({ path: '/tmp/reseed-check.png' });

console.log('--- errors:', errors.length ? errors : 'không có');
console.log('--- responses >=400:', badResponses.length ? badResponses : 'không có');
await browser.close();
