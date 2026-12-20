// Tái hiện: login → tạo dòng họ mới → sang /tree → check selector + canvas + empty state.
import { chromium } from 'playwright';

const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 200)}`));
page.on('response', (res) => {
  if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url().slice(-50)}`);
});

// 1. Login admin
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });

// 2. Vào /tree — xem có bao nhiêu families + selector
await page.goto('http://localhost:3000/tree');
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
const selectorVisible = await page.locator('select').count();
console.log(
  '1. /tree ban đầu — nodes:',
  await page.locator('.react-flow__node').count(),
  '| selector:',
  selectorVisible > 0,
);

// 3. Tạo dòng họ mới qua API (mô phỏng UI)
const token = await page.evaluate(() => localStorage.getItem('cay-gia-pha-token'));
const createRes = await page.evaluate(async (t) => {
  const res = await fetch('http://localhost:3001/api/families', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: JSON.stringify({ name: 'Họ Trần Test' }),
  });
  return { status: res.status, body: await res.json() };
}, token);
console.log('2. Tạo dòng họ mới:', createRes.status, '| id:', createRes.body.id);

// 4. Reload /tree — giờ có 2 families
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(3000);
const selectorAfter = await page.locator('select').count();
const nodeCount = await page.locator('.react-flow__node').count();
console.log('3. /tree sau tạo mới — selector:', selectorAfter > 0, '| nodes:', nodeCount);

// 5. Chọn dòng họ MỚI từ selector
if (selectorAfter > 0) {
  const options = await page.locator('select option').allTextContents();
  console.log('   selector options:', options);
  const newFamilyValue = await page
    .locator('select option', { hasText: 'Họ Trần Test' })
    .getAttribute('value');
  if (newFamilyValue) {
    await page.locator('select').selectOption(newFamilyValue);
    await page.waitForTimeout(2000);
    console.log('   chọn họ mới → nodes:', await page.locator('.react-flow__node').count());
    const emptyState = await page.locator('text=Dòng họ chưa có ai').count();
    console.log('   empty state hiện:', emptyState > 0);
  }
}

await page.screenshot({ path: '/tmp/new-family-tree.png', fullPage: false });
console.log('--- errors:', errors.length ? errors : 'không có');
await browser.close();
