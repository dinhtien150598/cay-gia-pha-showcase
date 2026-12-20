# Runbook triển khai Production — Cây Gia Phả

Mục tiêu: dựng toàn bộ stack trên **một VPS** bằng Docker Compose, HTTPS tự động qua Caddy, email qua **Gmail App Password**. Làm theo thứ tự từ trên xuống; mỗi bước có lệnh kiểm chứng.

> Quy ước: domain ví dụ `caygiapha.example.com` — thay bằng domain thật của bạn. Lệnh compose luôn kèm `--env-file .env.production`.

---

## 1. Chuẩn bị VPS

- Ubuntu 22.04+ (RAM ≥ 2GB), cài Docker + Compose plugin:
  ```bash
  curl -fsSL https://get.docker.com | sh
  docker --version && docker compose version
  ```
- Tạo user thường, thêm group docker (không chạy bằng root):
  ```bash
  adduser deploy && usermod -aG docker deploy
  ```
- Firewall chỉ mở 22/80/443:
  ```bash
  ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
  ```
- Tạo thư mục dự án + backup: `mkdir -p /opt/caygiapha /opt/backups`

## 2. DNS — TRƯỚC KHI up container

- Trỏ bản ghi **A** (và AAAA nếu có IPv6) của domain → IP VPS.
- Kiểm chứng **trước** khi lên Caddy (Let's Encrypt giới hạn 5 cert/tuần/domain — trỏ sai là chờ):
  ```bash
  dig +short caygiapha.example.com   # phải in ra IP VPS
  ```

## 3. Chuẩn bị Gmail App Password (email lời mời + nhắc lịch)

1. Tài khoản Gmail phải **bật 2FA** (myaccount.google.com/security).
2. Tạo **App Password** 16 ký tự tại myaccount.google.com/apppasswords.
3. Lưu lại: `tenban@gmail.com` + app-password (URL-encode nếu có ký tự đặc biệt).
4. Lưu ý giới hạn ~500 thư/ngày/tài khoản — theo dõi log `[worker]` nếu nhiều thành viên.

## 4. Lấy code + tạo `.env.production`

```bash
cd /opt/caygiapha
git clone <repo-url> .
cp .env.production.example .env.production
# Thư mục upload ảnh — nằm ngay trong project, bind mount vào container.
# git clone không tạo nó (gitignore), và container chạy user `node` (uid 1000)
# nên thư mục phải do uid 1000 sở hữu, nếu không upload đầu tiên sẽ 500:
mkdir -p apps/api/uploads
chown 1000:1000 apps/api/uploads   # thêm sudo nếu cần; bỏ qua nếu bạn chính là uid 1000
```

> **Nâng cấp từ bản cũ** (upload từng nằm trong volume Docker `uploads_data`)? Copy dữ liệu cũ ra thư mục project **trước khi `up -d`**, nếu không server chỉ còn thấy ảnh mới:
>
> ```bash
> docker volume ls | grep uploads   # tên đúng theo project name — thường là caygiapha-prod_uploads_data
> docker run --rm -v caygiapha-prod_uploads_data:/from -v /opt/caygiapha/apps/api/uploads:/to alpine \
>   sh -c "cp -a /from/. /to/ && chown -R 1000:1000 /to"
> ```

Điền các giá trị quan trọng (file có comment hướng dẫn từng biến):

```bash
# sinh giá trị mạnh:
openssl rand -hex 24     # → POSTGRES_PASSWORD
openssl rand -base64 48  # → JWT_SECRET
# VAPID keys — sinh qua container (sau khi build, xem bước 5):
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production run --rm api \
  node -e "console.log(require('web-push').generateVAPIDKeys())"
# SMTP_URL = smtp://tenban@gmail.com:<app-password-16-ky-tu>@smtp.gmail.com:587
```

⚠️ `WEB_ORIGIN` phải đúng `https://caygiapha.example.com` (không có `/` cuối) — sai dòng này thì browser báo CORS còn `curl` vẫn xanh, rất dễ chẩn đoán nhầm.

## 5. Build + migrate + chạy

```bash
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production build
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production run --rm migrate
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production up -d
# Tạo admin đầu tiên (dùng ADMIN_* trong .env.production — KHÔNG chạy seed demo ở production):
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production run --rm api node scripts/create-admin.js
```

## 6. Smoke checklist sau triển khai

- [ ] `curl -fsS https://caygiapha.example.com/api/health` → `{"status":"ok"}`
- [ ] Mở `https://caygiapha.example.com` → đăng nhập bằng admin vừa tạo
- [ ] Mời thành viên qua `/admin/members` → **email đến hộp Gmail thật** (kiểm cả Spam); link mở ra trang chấp nhận lời mời
- [ ] `/tree` hiện cây, bấm người → sửa hồ sơ tại panel → lưu được
- [ ] Upload ảnh hồ sơ + ảnh album → ảnh hiển thị qua `https://domain/uploads/...`
- [ ] `/notifications` → nút "Bật thông báo trình duyệt" (cần HTTPS — đã có) → cho phép notification
- [ ] DevTools → Application → Service Workers thấy `sw.js` activated
- [ ] `/admin/history` có audit log; backup JSON / GEDCOM / ICS tải được
- [ ] (tùy chọn) chạy bộ regression 40 case: copy `/tmp/regression.py` từ máy dev, chạy `REG_BASE=https://domain python3 regression.py`

## 7. Cập nhật phiên bản mới

```bash
cd /opt/caygiapha && git pull
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production build
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production run --rm migrate
docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production up -d
```

Lưu ý: `NEXT_PUBLIC_*` được bake lúc build — nhờ fallback `/api` (same-origin) nên đổi domain không phải build lại; nhưng nếu sửa text trong web thì phải `build` lại mới có.

## 8. Backup hằng ngày + restore

Cron trên host (crontab -e):

```bash
15 2 * * * docker compose -f /opt/caygiapha/compose.prod.yml --env-file /opt/caygiapha/.env.production exec -T postgres pg_dump -U caygiapha caygiapha | gzip > /opt/backups/db-$(date +\%F).sql.gz
45 2 * * * tar czf /opt/backups/uploads-$(date +\%F).tgz -C /opt/caygiapha/apps/api uploads
```

Upload là thư mục thường trong project (`/opt/caygiapha/apps/api/uploads`) nên backup = tar trực tiếp, không cần container trung gian.

Restore:

```bash
gunzip -c /opt/backups/db-2026-09-29.sql.gz | docker compose -p caygiapha-prod -f compose.prod.yml --env-file .env.production exec -T postgres psql -U caygiapha caygiapha
tar xzf /opt/backups/uploads-2026-09-29.tgz -C /opt/caygiapha/apps/api
chown -R 1000:1000 /opt/caygiapha/apps/api/uploads   # giữ quyền ghi cho container
```

## 9. Sự cố thường gặp

| Hiện tượng                                  | Nguyên nhân / cách xử lý                                                                                                                                                                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser báo CORS, nhưng `curl` API vẫn xanh | `WEB_ORIGIN` sai (thiếu https, thừa `/` cuối) — sửa `.env.production`, `up -d` lại api                                                                                                                                                         |
| Email không đến, log lỗi 535                | Sai App Password / Gmail chưa bật 2FA / ký tự đặc biệt chưa URL-encode trong `SMTP_URL`                                                                                                                                                        |
| Caddy không cấp chứng chỉ                   | DNS chưa trỏ hoặc port 80 bị chặn — kiểm tra `dig`, `ufw`; LE giới hạn 5 cert/tuần                                                                                                                                                             |
| Web 502 sau khi đổi domain                  | Web image được build với cấu hình cũ — `docker compose build web && up -d web`                                                                                                                                                                 |
| **Mất toàn bộ dữ liệu**                     | Đã từng chạy `docker compose down -v` — `-v` XOÁ volume postgres. Upload ảnh KHÔNG nằm trong volume (thư mục `apps/api/uploads` trong project) — chỉ mất khi xoá nhầm thư mục project. Chỉ restart thì dùng `restart` hoặc `down` (không `-v`) |
| Push không hiện                             | `sw.js` chỉ hoạt động trên HTTPS; kiểm tra VAPID keys đã điền + log worker `[worker]`                                                                                                                                                          |
| API crash-loop sau khi up                   | Xem `docker compose logs api` — thường là thiếu biến trong `.env.production`                                                                                                                                                                   |

## 10. Ghi chú bảo mật còn mở (đã biết, có chủ đích)

- Refresh token nằm trong localStorage — rủi ro XSS (đã ghi decision-log); nâng cấp httpOnly cookie khi có nhu cầu.
- CSP đang ở mức cơ bản (`unsafe-inline`) — nâng cấp nonce sau.
- Gmail giới hạn ~500 thư/ngày — dòng họ lớn nên chuyển SMTP chuyên dụng (Resend/SES).
- Swagger chỉ mở ở dev (`NODE_ENV !== 'production'`) — kiểm tra lại sau deploy: `https://domain/api/docs` phải 404.
