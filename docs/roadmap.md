# Roadmap

## Giai đoạn 0 — Nền tảng (đang thực hiện)

- [x] Monorepo, Docker, schema database.
- [x] API người, quan hệ, sự kiện và subtree.
- [x] UI skeleton cho dashboard/cây/lịch.
- [x] Auth + RBAC + audit log (Nhịp 0, 2026-09-29: thêm family scoping, seed admin, trang đăng nhập web).

## Giai đoạn 1 — MVP dùng được

- [x] Cây tương tác (zoom/pan, đổi người gốc/số thế hệ, thêm/sửa người từ hồ sơ, MEMBER gửi đề xuất — Nhịp 1, 2026-09-29).
- [x] Calendar từ ngày sinh/ngày giỗ và RSVP (Nhịp 2, 2026-09-29: ÂL Việt Nam tự quy đổi, virtual sinh nhật/giỗ từ hồ sơ, RSVP 3 nút).
- [x] In-app notification + email reminder qua BullMQ (Nhịp 2, 2026-09-29: worker cron 07:00 VN, dedupe theo occurrence, Mailpit dev).
- [x] Upload ảnh hồ sơ (Nhịp 3, 2026-09-29: email lời mời, trang /invite, quản lý thành viên/vai trò, avatar).

**→ Giai đoạn 1 HOÀN THÀNH (2026-09-29) — MVP dùng được end-to-end: mời qua email → tham gia → xem cây → đề xuất/duyệt → lịch + RSVP → nhắc in-app/email.**

## Giai đoạn 2 — Cộng tác và bảo toàn dữ liệu

- [x] Lịch sử thay đổi (trang /history + API audit-log, Nhịp 5, 2026-09-29).
- [x] Backup JSON (GET /export + nút tải ở /members, Nhịp 5, 2026-09-29).
- [x] Import CSV (nhập người, all-or-nothing + chống trùng, Nhịp 6, 2026-09-29).
- [x] Duyệt chỉnh sửa nâng cao (xem chi tiết payload + tra tên người + ghi chú duyệt, Nhịp 6, 2026-09-29).
- [x] Nguồn tư liệu, album/kỷ niệm (trang /gallery, Nhịp 10, 2026-09-29).

## Giai đoạn 3 — Tính năng nâng cao

- [x] GEDCOM export (.ged mở bằng phần mềm phả hệ chuẩn — Nhịp 11, 2026-09-29).
- [x] Export/print (backup JSON + GEDCOM + ICS + trang /print in gia phả — Nhịp 5 & 11).
- [x] ICS (lịch 12 tháng tự quy đổi ÂL, nạp Google/Apple Calendar — Nhịp 11).
- [x] Push notification (Web Push VAPID + worker gửi khi nhắc — Nhịp 11).
- [x] Phát hiện trùng người (gợi ý khi nhập + nhóm trùng API — Nhịp 11).

**→ Toàn bộ roadmap 0→3 HOÀN THÀNH (2026-09-29). Bước tiếp theo: deploy production.**

## Vận hành production

- [x] Stack 1 VPS: Docker Compose + Caddy tự HTTPS + Gmail SMTP (Nhịp 14–21, 2026-09-30 — xem `docs/DEPLOY.md`).
- [x] Upload lưu `apps/api/uploads/` ngay trong project — bind mount thay named volume, backup = tar thư mục thường (Nhịp 32, 2026-10-02).
