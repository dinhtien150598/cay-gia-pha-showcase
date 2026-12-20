// Kiểm chứng sau fix: (1) ảnh upload hiển thị được (rewrite /uploads), (2) viền highlight
// người sinh từ thế hệ trên, (3) avatar to hơn, (4) panel + sửa tại panel vẫn chạy.
import { chromium } from 'playwright';
import fs from 'node:fs';

const UPLOAD_FILE = '/tmp/upload-check.png';
if (!fs.existsSync(UPLOAD_FILE))
  fs.writeFileSync(
    UPLOAD_FILE,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    ),
  );

const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 180)}`);
});

// Đăng nhập admin
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 15000 });

// Vào /tree — chọn người CÓ con (p-minh) để test highlight
await page.goto('http://localhost:3000/tree');
await page.waitForSelector('.react-flow__node', { timeout: 20000 });

// 1. Highlight viền: node có người con (Minh là cha của An) phải có viền đậm
const minhButton = page.locator('.react-flow__node button', { hasText: 'Nguyễn Văn Minh' }).first();
await minhButton.click();
await page.waitForTimeout(800);
const minhBorder = await minhButton.evaluate(
  (el) => getComputedStyle(el).borderTopWidth + ' ' + getComputedStyle(el).borderTopColor,
);
console.log('1. viền người CÓ con (Minh):', minhBorder, '| đậm 2px:', minhBorder.startsWith('2px'));
const wifeCard = page.locator('.react-flow__node button', { hasText: 'Lê Thu Hà' }).first();
if (await wifeCard.count()) {
  const wifeBorder = await wifeCard.evaluate((el) => getComputedStyle(el).borderTopWidth);
  console.log('   viền người嫁 vào (Thu Hà):', wifeBorder, '| mảnh 1px:', wifeBorder === '1px');
}

// 2. Avatar to: khối tròn trong card ≥ 56px
const avatarSize = await minhButton
  .locator('.rounded-full')
  .first()
  .evaluate((el) => el.offsetWidth);
console.log('2. avatar node (offsetWidth):', avatarSize, '| ≥56px:', avatarSize >= 56);

// 3. Upload avatar người qua panel → ảnh hiển thị (rewrite /uploads hoạt động)
await page.locator('aside input[type=file]').setInputFiles(UPLOAD_FILE);
await page.waitForTimeout(2500);
const panelAvatar = page.locator('aside img').first();
const panelAvatarVisible = (await panelAvatar.count()) > 0;
const natural = panelAvatarVisible ? await panelAvatar.evaluate((img) => img.naturalWidth) : 0;
console.log(
  '3. avatar panel hiển thị:',
  panelAvatarVisible,
  '| naturalWidth:',
  natural,
  '(>0 = không 404)',
);

// 4. Sửa tại panel vẫn chạy
await page.locator('aside button', { hasText: 'Sửa tại panel' }).click();
console.log('4. form sửa hiện:', (await page.locator('aside form').count()) === 1);

// 5. /profile avatar upload
await page.goto('http://localhost:3000/profile');
await page.waitForSelector('main input[type=file]', { state: 'attached', timeout: 10000 });
await page.locator('main input[type=file]').setInputFiles(UPLOAD_FILE);
await page.waitForTimeout(2500);
const profileImg = page.locator('main img').first();
const profileOk =
  (await profileImg.count()) > 0 && (await profileImg.evaluate((img) => img.naturalWidth)) > 0;
const profileBox = await profileImg.boundingBox();
console.log('5. avatar /profile hiển thị:', profileOk, '| kích thước:', profileBox?.width);

// 6. Album: ảnh hiển thị qua rewrite
await page.goto('http://localhost:3000/gallery');
await page.waitForTimeout(2000);
await page
  .locator('button', { hasText: /Lễ giỗ tổ/ })
  .first()
  .click();
await page.waitForTimeout(1500);
const albumImg = page.locator('img[alt]').first();
const albumOk =
  (await albumImg.count()) > 0 && (await albumImg.evaluate((img) => img.naturalWidth)) > 0;
console.log('6. ảnh album hiển thị (không 404):', albumOk);

await page.screenshot({ path: '/tmp/verify-final.png', fullPage: false });
console.log('--- errors:', errors.length ? errors : 'không có');
await browser.close();
