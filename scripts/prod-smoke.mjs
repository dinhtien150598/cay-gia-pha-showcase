// Smoke production stack local (qua Caddy HTTPS, self-signed cho localhost).
// Chạy: node scripts/prod-smoke.mjs — xác nhận toàn bộ tính năng chạy trên image production.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'https://localhost';
const errors = [];
const results = [];
const ok = (name, pass, detail = '') => results.push({ name, pass, detail });

// PNG 1x1 để upload
const pngFile = '/tmp/prod-upload.png';
if (!fs.existsSync(pngFile))
  fs.writeFileSync(
    pngFile,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    ),
  );

const browser = await chromium.launch();
const page = await browser.newPage({
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});
page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err.message.slice(0, 200)}`));

// 1. Health + web + sw
let res = await page.request.get(`${BASE}/api/health`);
ok('GET /api/health', res.ok(), await res.text());
res = await page.request.get(`${BASE}/`);
ok('GET / (web)', res.ok());
res = await page.request.get(`${BASE}/sw.js`);
ok('GET /sw.js (service worker)', res.ok());

// 2. Login admin (đã tạo bằng create-admin.js)
await page.goto(`${BASE}/login`);
await page.fill('input[type=email]', 'admin@caygiapha.local');
await page.fill('input[type=password]', 'mat-khau-admin-123');
await page.click('button[type=submit]');
await page.waitForURL(`${BASE}/`, { timeout: 20000 });
ok('Login admin production', true);

// 3+4. /tree render (DB production trống → cây trống là đúng) + thêm người đầu tiên qua API
await page.goto(`${BASE}/tree`);
await page.waitForSelector('main', { timeout: 20000 });
const token = await page.evaluate(() => localStorage.getItem('cay-gia-pha-token'));
const famRes = await page.request.get(`${BASE}/api/families`, {
  headers: { Authorization: `Bearer ${token}` },
});
const family = (await famRes.json())[0];
ok('GET /families', Boolean(family), 'không có dòng họ');
const personRes = await page.request.post(`${BASE}/api/families/${family.id}/persons`, {
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  data: {
    fullName: 'Nguyễn Văn Production',
    gender: 'MALE',
    birthDate: '1940-01-01',
    isLiving: false,
    deathDate: '2010-05-05',
  },
});
ok('POST person đầu tiên', personRes.ok(), await personRes.text());
const personId = (await personRes.json()).id;
await page.reload();
await page.waitForSelector('.react-flow__node', { timeout: 20000 });
const nodes = await page.locator('.react-flow__node').count();
ok('Tree render node sau khi thêm', nodes >= 1, `${nodes} nodes`);

// 5. Upload avatar người
const avatarRes = await page.request.post(
  `${BASE}/api/families/${family.id}/persons/${personId}/avatar`,
  {
    multipart: {
      file: { name: 'avatar.png', mimeType: 'image/png', buffer: fs.readFileSync(pngFile) },
    },
    headers: { Authorization: `Bearer ${token}` },
  },
);
const avatarJson = await avatarRes.json();
ok('POST avatar người', avatarRes.ok() && avatarJson.avatarUrl, avatarJson.avatarUrl ?? '');
const avatarGet = await page.request.get(`${BASE}${avatarJson.avatarUrl}`);
ok('GET ảnh avatar serve 200', avatarGet.ok(), `→ ${avatarGet.status()}`);

// 6. Push key (VAPID đã cấu hình)
const pushRes = await page.request.get(`${BASE}/api/notifications/push-key`, {
  headers: { Authorization: `Bearer ${token}` },
});
const pushJson = await pushRes.json();
ok('GET push-key có VAPID', Boolean(pushJson.publicKey), 'null = push tắt');

// 7. GEDCOM + ICS export
const ged = await page.request.get(`${BASE}/api/families/${family.id}/export/gedcom`, {
  headers: { Authorization: `Bearer ${token}` },
});
const gedText = await ged.text();
ok('Export GEDCOM', ged.ok() && gedText.includes('0 HEAD') && gedText.includes('INDI'));
const ics = await page.request.get(`${BASE}/api/families/${family.id}/export/calendar.ics`, {
  headers: { Authorization: `Bearer ${token}` },
});
ok('Export ICS', ics.ok() && (await ics.text()).includes('BEGIN:VEVENT'));

// 8. Trang chính qua HTTPS
for (const path of ['/tree', '/gallery', '/notifications', '/admin', '/profile']) {
  res = await page.request.get(`${BASE}${path}`);
  ok(`GET ${path}`, res.ok(), `→ ${res.status()}`);
}

console.log('--- page errors:', errors.length ? errors : 'không có');
console.log('==== KẾT QUẢ SMOKE PRODUCTION ====');
let passed = 0;
for (const r of results) {
  if (r.pass) passed++;
  console.log((r.pass ? 'PASS' : 'FAIL') + ' | ' + r.name + (r.pass ? '' : `  [${r.detail}]`));
}
console.log(`==== ${passed}/${results.length} PASS ====`);
await browser.close();
process.exit(passed === results.length ? 0 : 1);
