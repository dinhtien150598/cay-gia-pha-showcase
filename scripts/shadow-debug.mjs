// Kịch bản shadow: localStorage token chết + sessionStorage token sống → tự hồi phục hay đá ra login?
import { chromium } from 'playwright';
import fs from 'node:fs';

const expired = fs.readFileSync('/tmp/expired-token.txt', 'utf8').trim();
const logs = [];
const net = [];
const nav = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text().slice(0, 150)}`));
page.on('pageerror', (err) => logs.push(`[PAGEERROR] ${err.message.slice(0, 200)}`));
page.on('response', (res) => {
  if (res.url().includes('/auth/') || res.status() >= 400)
    net.push(
      `${res.request().method()} ${res.url().replace('http://localhost:3000', '')} → ${res.status()}`,
    );
});
page.on('framenavigated', (frame) => {
  if (frame === page.mainFrame()) nav.push(frame.url());
});

// 1. Login remember=false → token mới ở sessionStorage
await page.goto('http://localhost:3000/login');
await page.fill('input[type=email]', 'admin@ho-nguyen.dev');
await page.fill('input[type=password]', 'gia-pha-admin-2026');
await page.uncheck('input[type=checkbox]');
await page.click('button[type=submit]');
await page.waitForURL('http://localhost:3000/', { timeout: 20000 });

// 2. Rải token chết vào localStorage (shadow phiên cũ)
await page.evaluate((t) => {
  localStorage.setItem('cay-gia-pha-token', t);
  localStorage.setItem('cay-gia-pha-refresh-token', t);
}, expired);

// 3. Load /tree
await page.goto('http://localhost:3000/tree');
await page.waitForTimeout(6000);
const onLogin = page.url().includes('/login');
const nodes = onLogin ? 0 : await page.locator('.react-flow__node').count();
console.log('KẾT QUẢ:', onLogin ? '❌ BỊ ĐÁ RA /LOGIN' : '✅ TỰ HỒI PHỤC', '| nodes:', nodes);
console.log('--- điều hướng:');
nav.forEach((u) => console.log('  →', u));
console.log('--- network:');
net.forEach((l) => console.log('  ', l));
console.log('--- console trang:');
logs.forEach((l) => console.log('  ', l));
await browser.close();
