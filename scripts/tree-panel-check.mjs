// Kiểm chứng đầy đủ: click → panel → sửa tại panel (admin) → lưu; MEMBER không thấy nút sửa.
import { chromium } from 'playwright';

const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
  if (msg.type() === 'warning') errors.push(`WARNING: ${msg.text()}`);
});

async function login(email, password) {
  await page.goto('http://localhost:3000/login');
  await page.fill('input[type=email]', email);
  await page.fill('input[type=password]', password);
  await page.click('button[type=submit]');
  await page.waitForURL('http://localhost:3000/', { timeout: 15000 });
}
async function openTreeAndClickFirst() {
  await page.goto('http://localhost:3000/tree');
  await page.waitForSelector('.react-flow__node', { timeout: 20000 });
  await page.locator('.react-flow__node button').first().click();
  await page.waitForSelector('aside', { timeout: 10000 });
}

// === ADMIN: sửa tại panel ===
await login('admin@ho-nguyen.dev', 'gia-pha-admin-2026');
await openTreeAndClickFirst();
console.log('1. ADMIN panel hiện:', await page.locator('aside').count());
await page.locator('aside button', { hasText: 'Sửa tại panel' }).click();
console.log('2. form sửa hiện:', await page.locator('aside form').count());
const hometownInput = page.locator('aside input').nth(4); // sau fullName, ngày sinh... tìm theo label
const hometown = page.locator('aside label', { hasText: 'Quê quán' }).locator('input');
await hometown.fill('Gia Lâm, Hà Nội (đã sửa qua test)');
await page.locator('aside button', { hasText: 'Lưu' }).click();
await page.waitForTimeout(1500);
const panelText = (await page.locator('aside').textContent()) ?? '';
console.log('3. sau lưu, quê mới hiện trong panel:', panelText.includes('đã sửa qua test'));
console.log('4. form đóng lại (về chế độ xem):', (await page.locator('aside form').count()) === 0);

// === MEMBER: KHÔNG có nút sửa ===
await page.locator('nav button', { hasText: 'Đăng xuất' }).click();
await page.waitForURL('**/login');
await login('thanh-vien@test.dev', 'gia-pha-2026');
await openTreeAndClickFirst();
const editForAdmin = await page.locator('aside button', { hasText: 'Sửa tại panel' }).count();
const proposeBtn = await page.locator('aside button', { hasText: 'Đề xuất sửa hồ sơ' }).count();
console.log(
  '5. MEMBER: nút "Sửa tại panel":',
  editForAdmin,
  '| nút "Đề xuất sửa hồ sơ":',
  proposeBtn,
);

// === Editor cũng được sửa ===
await page.locator('nav button', { hasText: 'Đăng xuất' }).click();
await page.waitForURL('**/login');
await login('editor@ho-nguyen.dev', 'gia-pha-2026');
await openTreeAndClickFirst();
console.log(
  '6. EDITOR có nút sửa tại panel:',
  await page.locator('aside button', { hasText: 'Sửa tại panel' }).count(),
);

console.log('--- errors/warnings:', errors.length ? errors : 'không có');
await page.screenshot({ path: '/tmp/tree-panel-final.png' });
await browser.close();
