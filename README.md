# Cây Gia Phả

Không gian riêng của một dòng họ: cây gia phả, hồ sơ thành viên, lịch việc họ và thông báo.

## Khởi động

```bash
cp .env.example .env
pnpm install
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Chuẩn code: format bằng Prettier (`pnpm format` trước khi commit, kiểm tra bằng `pnpm format:check`) — cấu hình tại `.prettierrc`, VS Code tự format khi lưu nếu cài extension gợi ý trong `.vscode/extensions.json`.

- Web: `http://localhost:3000`
- API docs: `http://localhost:3001/api/docs`
- Health: `http://localhost:3001/api/health`

## Trạng thái hiện tại

- Có (MVP Giai đoạn 1 hoàn thành): đăng nhập JWT + RBAC + family scoping + audit log, cây gia phả tương tác, lịch ÂL Việt Nam tự quy đổi + RSVP, nhắc lịch in-app + email (BullMQ), **mời thành viên qua email → trang chấp nhận lời mời**, quản lý thành viên/vai trò, upload ảnh hồ sơ, trang duyệt đề xuất.
- Chưa làm: xóa người/quan hệ, lịch sử thay đổi nâng cao, backup, import CSV, GEDCOM.

## Triển khai production

Xem [docs/DEPLOY.md](docs/DEPLOY.md) — runbook từng bước: VPS + Docker Compose + Caddy HTTPS + Gmail SMTP, backup/restore, sự cố thường gặp.

Xem [CLAUDE.md](CLAUDE.md) (bộ nhớ dự án cho AI), [roadmap](docs/roadmap.md) và [decision log](docs/decision-log.md) trước khi mở rộng phạm vi.
