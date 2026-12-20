// Kiểm chứng: sửa hồ sơ (không đổi ngày sinh) KHÔNG làm anh em nhảy vị trí.
// Vị trí con cả (An, 1989) phải luôn bên trái Thảo (1994) trước và sau khi sửa.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });

// Lấy token để gọi API sửa hồ sơ như panel làm
const token = await page.evaluate(() => localStorage.getItem('cay-gia-pha-token'));

async function positions() {
  await page.goto('http://localhost:3000/tree');
  await page.waitForSelector('.react-flow__node', { timeout: 20000 });
  await page.waitForTimeout(1200); // fitView ổn định
  const rows = await page.evaluate(() => {
    const out = {};
    for (const node of document.querySelectorAll('.react-flow__node')) {
      for (const btn of node.querySelectorAll('button')) {
        const name = btn.querySelector('p.font-semibold')?.textContent;
        if (name) out[name] = Math.round(btn.getBoundingClientRect().x);
      }
    }
    return out;
  });
  return rows;
}

console.log('--- Lần load 1:');
const p1 = await positions();
console.log(
  '  An (con cả) x =',
  p1['Nguyễn Hoàng An'],
  '| Thảo (con thứ) x =',
  p1['Nguyễn Thu Thảo'],
  '| Tổ x =',
  p1['Nguyễn Văn Tổ'],
);
console.log('  con cả bên trái con thứ:', p1['Nguyễn Hoàng An'] < p1['Nguyễn Thu Thảo']);

// Sửa hồ sơ Thảo (đổi quê — KHÔNG đổi ngày sinh) qua API như panel làm
await page.evaluate(
  async ({ token }) => {
    const res = await fetch('http://localhost:3001/api/persons/p-thao', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ hometown: 'Đà Nẵng (đã sửa)' }),
    });
    if (!res.ok) throw new Error('PATCH lỗi ' + res.status);
  },
  { token },
);
console.log('--- Đã sửa quê của Thảo qua PATCH, load lại:');
const p2 = await positions();
console.log('  An x =', p2['Nguyễn Hoàng An'], '| Thảo x =', p2['Nguyễn Thu Thảo']);

const stable =
  p1['Nguyễn Hoàng An'] === p2['Nguyễn Hoàng An'] &&
  p1['Nguyễn Thu Thảo'] === p2['Nguyễn Thu Thảo'] &&
  p1['Nguyễn Văn Tổ'] === p2['Nguyễn Văn Tổ'];
console.log('  VỊ TRÍ GIỮ NGUYÊN sau khi sửa:', stable ? '✅ ỔN ĐỊNH' : '❌ NHẢY');

// Load thêm 2 lần nữa để chắc không flaky
let allStable = stable;
for (let i = 0; i < 2; i++) {
  const px = await positions();
  const ok =
    px['Nguyễn Hoàng An'] === p1['Nguyễn Hoàng An'] &&
    px['Nguyễn Thu Thảo'] === p1['Nguyễn Thu Thảo'];
  allStable = allStable && ok;
  console.log(`  load ${i + 2}: ổn định =`, ok);
}
console.log(allStable ? '✅ KẾT LUẬN: vị trí ổn định qua sửa hồ sơ + reload' : '❌ VẪN NHẢY');
// dọn dữ liệu test
await page.evaluate(
  async ({ token }) => {
    await fetch('http://localhost:3001/api/persons/p-thao', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ hometown: 'Đà Nẵng' }),
    });
  },
  { token },
);
await browser.close();
