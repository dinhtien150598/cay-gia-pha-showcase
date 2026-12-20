// Kiểm chứng lỗi "trắng/kẹt spinner": tắt API → /tree hiện lỗi + retry (không kẹt vĩnh viễn).
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';

const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 200)}`));

// login khi API còn sống
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });

// TẮT API (kill process nest watch của turbo dev)
console.log('1. Tắt API…');
execSync("pkill -f 'apps/api/dist/main' || true");
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(9000); // đợi retry 3 lần × 1.5s
const bodyAfterFail = (await page.locator('body').textContent()) ?? '';
console.log(
  '2. Sau khi API tắt + hết retry — hiện thông báo lỗi:',
  bodyAfterFail.includes('Không kết nối được máy chủ') ||
    bodyAfterFail.includes('Không tải được dòng họ'),
  '| nút Thử lại:',
  (await page.locator('button', { hasText: 'Thử lại' }).count()) > 0,
  '| kẹt spinner:',
  bodyAfterFail.includes('Đang tải dòng họ'),
);

// BẬT LẠI API → bấm Thử lại → cây phải load
console.log('3. Bật lại API…');
execSync('cd apps/api && (pnpm dev > /tmp/cay-api-restart.log 2>&1 &) || true');
// đợi API sống
for (let i = 0; i < 30; i++) {
  try {
    const res = await fetch('http://localhost:3001/api/health');
    if (res.ok) break;
  } catch {}
  await page.waitForTimeout(1000);
}
await page.locator('button', { hasText: 'Thử lại' }).click();
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
console.log('4. Bấm Thử lại → cây load:', await page.locator('.react-flow__node').count(), 'nodes');

console.log('--- errors:', errors.length ? errors : 'không có');
await browser.close();
