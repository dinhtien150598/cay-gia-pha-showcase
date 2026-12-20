# CLAUDE.md — Bộ nhớ dự án (dành cho AI agent)

> Đọc file này là hiểu được dự án và tiếp tục phát triển, không cần quét lại toàn bộ repo.
> Khi có **thay đổi lớn theo tính năng**: bắt buộc cập nhật (1) mục "Trạng thái" bên dưới,
> (2) `docs/decision-log.md` (mỗi quyết định 1 dòng), (3) `docs/roadmap.md` (tick/xoá mục).

## Dự án là gì

**Cây Gia Phả** — ứng dụng web cho **một dòng họ**: thành viên được mời xem/biên tập
cây gia phả, theo dõi ngày giỗ/sinh nhật/họp họ, và nhận nhắc lịch.
Ngôn ngữ giao diện và thông báo lỗi: **tiếng Việt**.

- `docs/product-scope.md` — phạm vi MVP + 4 quy tắc sản phẩm bắt buộc giữ.
- `docs/roadmap.md` — các giai đoạn, theo dõi tiến độ ở đây.
- `docs/decision-log.md` — mọi quyết định kiến trúc/sản phẩm, kèm ngày.

## Stack & kiến trúc

- Monorepo **pnpm workspace + Turborepo**: `apps/web` (Next.js 15 + React 19 + Tailwind 4 + React Flow), `apps/api` (NestJS 11 + Prisma 6 + PostgreSQL), **`packages/shared`** (hợp đồng type dùng chung — xem mục 'Type contract').
- Hạ tầng dev bằng Docker Compose: Postgres 17, Redis 7 (cho BullMQ sau này), Mailpit (SMTP giả lập, UI ở `http://localhost:8025`).
- Auth: JWT (Bearer, hết hạn 7 ngày), bcryptjs, đăng ký tài khoản **chỉ qua token lời mời**. RBAC 3 vai trò: ADMIN > EDITOR > MEMBER.
- Quan hệ gia phả để ở bảng `Relationship` (PARENT_CHILD có hướng từ cha→con, SPOUSE vô hướng), không dùng cột cố định — đừng đổi sang cột parentId.
- Ngày giỗ/lịch: `CalendarRule` hỗ trợ SOLAR/LUNAR (timezone mặc định Asia/Ho_Chi_Minh). Sự kiện lặp năm dùng `Event.isAnnual`.

## Lệnh thường dùng

```bash
docker compose up -d      # Postgres + Redis + Mailpit
pnpm db:generate && pnpm db:migrate && pnpm db:seed   # sau khi đổi prisma/schema.prisma chạy lại generate + migrate
pnpm dev                  # web :3000, api :3001
pnpm worker               # worker nhắc lịch (terminal riêng — build dist rồi chạy node)
# Ảnh hồ sơ lưu apps/api/uploads/ (đã gitignore), phục vụ tại /uploads.
# Production: thư mục này bind mount vào container (compose.prod.yml) — KHÔNG dùng volume Docker.
pnpm test                 # vitest của api
pnpm format               # format toàn repo bằng Prettier — CHẠY TRƯỚC KHI COMMIT
pnpm format:check         # kiểm tra format (dùng cho CI)
pnpm build && pnpm lint   # trước khi kết thúc một nhịp
```

- API docs (Swagger): `http://localhost:3001/api/docs` — health: `/api/health`.
- Tài khoản dev sau khi seed: `admin@ho-nguyen.dev` / mật khẩu trong `apps/api/prisma/seed.ts` (chỉ dùng dev, không dùng production).

## Cấu trúc code (ngắn gọn)

- `apps/api/src/` — **mỗi file một module** (không tách thư mục auth/, persons/...). Khi thêm module mới hãy theo kiểu hiện có: controller + service + DTO trong `dto.ts`.
  - `auth.ts` — JwtGuard, CurrentUser, AuthService. **`assertRole`/`assertMember` là cổng duy nhất để check quyền — luôn gọi nó**, đừng tự query Membership lẻ tẻ.
  - `genealogy.controller.ts` / `genealogy.service.ts` — toàn bộ nghiệp vụ còn lại.
- `apps/api/prisma/schema.prisma` — nguồn sự thật của dữ liệu. Đổi schema phải tạo migration (không dùng `db push`).
- **Seed tách module tại `prisma/seed/`** (`clear`, `users`, `persons`, `events`, `collaboration`) — xoá sạch rồi đổ, chạy lại vô hạn lần như nhau. Dữ liệu demo: họ Nguyễn 4 thế hệ (11 người/16 quan hệ), giỗ ÂL 9/9, họp họ có RSVP, lời mời chờ + thu hồi, đề xuất PENDING + APPROVED, thông báo mẫu. Tài khoản: `admin@ho-nguyen.dev / gia-pha-admin-2026`; còn lại mật khẩu `gia-pha-2026` (xem `prisma/seed/users.ts`).
- `apps/web/app/` — pages (App Router); `apps/web/components/tree/` — cây gia phả (React Flow); `ui/button.tsx`, `ui/card.tsx` — UI nhỏ; `components/site-nav.tsx` — nav chung.
- `apps/web/lib/api.ts` — fetch wrapper duy nhất để gọi API (tự gắn JWT từ localStorage). **Đừng gọi fetch trực tiếp trong page.**

## Type contract (@cay-gia-pha/shared)

- **Nguồn duy nhất của type đi qua wire**: enum (string-literal union khớp Prisma), Person/Event/Invitation/ChangeRequest/Notification…, response shape (`CalendarResponse`, `NotificationsResponse`, `AuthResponse`, `MembersResponse`, `MeResponse`).
- Web import trực tiếp (`import type { Person } from '@cay-gia-pha/shared'`) — **đừng khai báo lại type trong app**. Ngày tháng trong shared là ISO string; API serialize ở service khi trả object thuần (ví dụ `calendar()`/`listFamilies()` gọi `.toISOString()`).
- Đổi type: sửa `packages/shared/src/index.ts` → chạy `pnpm --filter @cay-gia-pha/shared build` (hoặc `pnpm install` — package có script `prepare`). **Quên rebuild shared thì 2 app vẫn dùng type cũ.**

## Pattern UI web (dùng lại đừng viết lại)

- Primitive tại `components/ui/`: `Select`, `Notice` (error/success), `Badge`, `PageHeader` (eyebrow + title + right), `EmptyState`, `Field` (label + control), `Button`, `Card`.
- `hooks/use-families.ts`: mọi trang cần 'dòng họ hiện tại + vai trò' dùng hook này (fetch /families, redirect 401, expose `role`) — đừng viết lại khối fetch.
- `hooks/use-session.ts`: trạng thái đăng nhập; redirect do component gọi.
- Molecule tách sẵn: `SiteNav` (+`NotificationBell`), `AddPersonForm` (4 chế độ), `ProfilePanel`, `AvatarUpload`, `EventRow`.
- lib/api.ts 3 wrapper: `api` (JSON), `apiUpload` (multipart — dùng cho avatar lẫn CSV), `apiDownload` (file blob + Content-Disposition) — đừng viết fetch riêng.
- Molecule nhóm requests: `components/requests/payload-details.tsx` (bảng payload nhãn Việt + tra tên người).
- Vùng quản trị: `components/admin/role-guard.tsx` + pages `/admin/*` (dashboard, members, requests, history) — mọi trang quản lý mới để dưới `/admin/*` + RoleGuard, đừng để trộn vùng thường.

## Chuẩn code (khuôn chung — mọi người/AI phải theo)

- **Format do Prettier phụ trách**: cấu hình tại `.prettierrc` gốc repo — `printWidth 100`, nháy đơn, semi, trailing comma `all`. **Không cấu hình rule format trong ESLint** (`eslint-config-prettier` đã tắt chúng ở cả 2 app).
- Trước khi commit: `pnpm format` — và từ Nhịp 31 husky tự chạy lint-staged (prettier trên file staged) lúc commit, file chưa format không còn lọt lên remote. VS Code cài sẵn format-on-save qua `.vscode/settings.json` (khuyên cài extension trong `.vscode/extensions.json`); `.editorconfig` đồng bộ cơ bản cho editor khác.
- Quy ước đặt tên theo hiện trạng: file component/module dùng `kebab-case.tsx/.ts`, type/export PascalCase, biến/hàm camelCase, hằng số cấu hình UPPER_SNAKE.

## Quy tắc bắt buộc (từ product-scope, đã cài trong code — đừng làm gãy)

1. **Family scoping**: mọi endpoint theo dòng họ phải kiểm tra Membership qua `assertMember`/`assertRole`. Endpoint nhận `:personId` (không có familyId trên URL) phải load person rồi check `person.familyId`.
2. Chỉ ADMIN/EDITOR được sửa dữ liệu phả hệ; MEMBER đóng góp qua `ChangeRequest` (ADMIN duyệt, duyệt xong **phải áp dụng payload** — xem `applyChangeRequest` trong service).
3. Mọi thay đổi dữ liệu quan trọng phải ghi `AuditLog` (helper `this.audit(...)` trong GenealogyService).
4. Cây chỉ tải theo 1 người gốc + số thế hệ (`/persons/:id/subtree?depth=`), không tải cả dòng họ một lúc.
5. Người còn sống (`isLiving=true`): với MEMBER, API ẩn `birthDate`/`biography`/`hometown` (xem `sanitizeLivingPerson`). Đừng trả lại đầy đủ.

## Trạng thái hiện tại (cập nhật sau mỗi nhịp)

- **Nhịp 0 — hoàn tất (2026-09-29)**: git init; family scoping toàn bộ API; audit log cho person/relationship/event/invitation; seed admin dev; trang đăng nhập web + `lib/api.ts`; dọn nợ (gỡ script worker/playwright chưa dùng, sửa trang /members, test vitest đầu tiên).
- **Nhịp 1 — hoàn tất (2026-09-29)**: cây gia phả thật ở `/tree` — đọc `/persons/:id/subtree`, layout dagre, gộp vợ/chồng thành 1 node "family unit" (union-find trên SPOUSE), đổi người gốc/depth (range 1–6), click node mở panel hồ sơ (`profile-panel.tsx`), form thêm/sửa người role-aware (`add-person-form.tsx`: ADMIN/EDITOR gọi trực tiếp POST/PATCH, MEMBER gửi ChangeRequest kèm `relationTo`/`relationType`), trang `/requests` duyệt đề xuất (ADMIN), nav chung `SiteNav` + `useSession` hook. API thêm: `GET /families` có `myRole`, `GET /families/:id/change-requests`, `PATCH /persons/:id`; vá privacy nested trong `getPerson`.
- **Nhịp 2 — hoàn tất (2026-09-29)**: lịch dòng họ thật + nhắc lịch. Âm lịch Việt Nam = thuật toán Hồ Ngọc Đức vendor tại `apps/api/src/lunar.ts` (không dùng npm — lunar-typescript là âm lịch TQ, lệch ±1 ngày); `occurrence.ts` (pure) expand sự kiện + sinh nhật/giỗ virtual từ Person thành occurrence trong cửa sổ; `GET /families/:id/events/calendar?days=60` → `{occurrences, myRsvp}`; tạo/sửa event kèm `calendarRule` (LUNAR/SOLAR); RSVP giữ nguyên; notification đọc `{items, unreadCount}` + PATCH `:id/read` + POST `read-all`; worker BullMQ (`pnpm worker`) quét REMINDER_DAYS ngày tới, upsert Notification theo unique `[userId, channel, dedupeKey]`, email nodemailer qua Mailpit; web `/calendar` (danh sách theo tháng, chốt với owner) + chuông `NotificationBell` + trang `/notifications`.
- **Nhịp 3 — hoàn tất (2026-09-29)**: vòng đời thành viên khép kín. Mời qua **email thật** (Mailer tái dùng SmtpMailer, link `WEB_ORIGIN/invite?token=…`), trang `/invite` chấp nhận lời mời (đăng ký + đăng nhập luôn), `/members` quản lý thành viên (ADMIN đổi vai trò — chặn đổi chính mình, mời, thu hồi lời mời), `GET/PATCH /auth/me/preferences` (tắt/bật nhắc + email từ UI), upload **ảnh hồ sơ** (POST …/persons/:id/avatar — FileInterceptor, ảnh ≤2MB, lưu `apps/api/uploads/`, serve tĩnh `/uploads`, avatar hiện trong panel + node cây). Giai đoạn 1 (MVP) đã đủ 4/4 mục.
- **Chưa có**: xóa người/quan hệ/sự kiện, lưới tháng, ICS, tháng nhuận âm, đổi mật khẩu/quên mật khẩu.
- **Nhịp 5 — hoàn tất (2026-09-29, Giai đoạn 2 bắt đầu)**: **Nhật ký thay đổi** — module riêng `audit-log.service/controller` (GET `/families/:id/audit-log?take&cursor&entityType`, cursor pagination take+1, map actor một lượt, ADMIN/EDITOR; trang `/history` + link nav theo vai trò) và **backup JSON** — module `export.service/controller` (GET `/families/:id/export` ADMIN, Content-Disposition attachment, contract `FamilyExport`; nút tải ở `/members`, helper `apiDownload`). Seed thêm `seed/audit.ts` (6 nhật ký mẫu).
- **Nhịp 6 — hoàn tất (2026-09-29)**: **Import CSV** — `csv.ts` pure parser (RFC4180-lite, BOM, sniff `;`/`,`, quote escape) + module `import.*` (POST `/families/:id/import/persons` multipart, ADMIN/EDITOR, ≤1MB). Chiến lược **all-or-nothing**: lỗi cấu trúc/header/ngày sai → 400 kèm số dòng, KHÔNG tạo gì (an toàn, sửa file nhập lại); dòng hợp lệ mà trùng (fullName + birthDate) → báo skipped kèm lý do; audit `PERSONS_IMPORTED`. Web: thẻ nhập CSV ở `/members` hiện report. **Duyệt nâng cao** — `/requests` có 'Xem chi tiết' (molecule `payload-details.tsx`: nhãn tiếng Việt + tra tên người thật cho relationTo/personId) + ô ghi chú duyệt tùy chọn.
- **Nhịp 7 — hoàn tất (2026-09-29)**: **cây nhiều thế hệ** — bỏ chặn 6 đời (cũ) thành depth tới 20 (giới hạn an toàn là SỐ NGƯỜI `SUBTREE_NODE_LIMIT=1500` trong `subtree()`, vượt → `truncated: true` để UI cảnh báo, không treo); `SubtreeResponse` thêm `truncated`; node cây hiện badge **"Đời N"** (tree-layout tính generation theo unit graph, BFS từ unit không có cạnh vào); ReactFlow `onlyRenderVisibleElements` + minZoom 0.05 cho cây lớn; toolbar depth 1–20.
- **Nhịp 8 — hoàn tất (2026-09-29)**: seed dòng họ **12 đời** (thủy tổ Nguyễn Văn Khởi 1695 → đời nay, 20 người/25 quan hệ — chủ yếu để test cây sâu/badge Đời N/search); **Combobox tìm người gốc** (`components/ui/combobox.tsx`, search bỏ dấu tiếng Việt qua `normalizeForSearch` trong `lib/person.ts`, tái sử dụng cho mọi danh sách dài) thay select ở TreeToolbar; **gốc mặc định = người sinh sớm nhất** (thủy tổ) thay vì đầu bảng chữ cái.
- **Nhịp 9 — hoàn tất (2026-09-29)**: **phiên đăng nhập bền** — access token 15 phút + **refresh token 30 ngày** (`POST /auth/refresh`, claim `typ:'refresh'`, JwtGuard chặn dùng refresh làm access); web `lib/api.ts` tự refresh ngầm khi 401 (single-flight, retry đúng 1 lần, lưu 2 token trong localStorage). Token 7d cũ của user vẫn hợp lệ → nâng cấp không ai bị văng. **Sửa cây trắng**: bỏ `onlyRenderVisibleElements` (React Flow render canvas trống khi node chưa đo kích thước), thêm `fitViewOptions padding 0.15` + trạng thái rỗng cho canvas.
- **Nhịp 10 — hoàn tất (2026-09-29)**: **Lưu trữ** (trang `/gallery`, tabs Album ảnh | Tư liệu) — 3 bảng mới `Source`/`Album`/`AlbumPhoto` (migration `sources_albums`), module `source.*` + `album.*` (GET/POST/DELETE, upload nhiều ảnh `FilesInterceptor`, đính file tư liệu 1 file ≤5MB, xoá file vật lý best-effort), helper dùng chung `uploads.ts` (`saveToUploads`/`removeUpload` — avatar đã refactor sang), audit `SOURCE_*/ALBUM_*`; seed `seed/gallery.ts` (2 album/5 ảnh PNG thật/3 tư liệu gắn người). Nav thêm "Lưu trữ".
- **Nhịp 32 — hoàn tất (2026-10-02)**: **upload nằm trong project** — production bỏ named volume `uploads_data`, compose.prod.yml bind mount `./apps/api/uploads:/app/apps/api/uploads` cho CẢ api và worker; thư mục host phải `chown 1000:1000` (container chạy user `node` — thiếu là upload đầu tiên 500, DEPLOY.md bước 4 có sẵn lệnh); backup upload thành `tar` thư mục thường, kèm bước copy một lần từ volume cũ cho server đang chạy.
- **Nhịp kế tiếp — Giai đoạn 2 (tiếp)**: hoàn thiện theo nhu cầu thực tế (xuất ICS lịch, push notification, GEDCOM ở Giai đoạn 3).
- Chi tiết từng nhịp: xem `docs/roadmap.md`.

## Kiến trúc web (Nhịp 1–2)

- Trang `/tree`: Server Component mỏng → `<TreeWorkspace/>` ('use client') chứa toàn bộ state; dữ liệu chỉ fetch client-side (token ở localStorage). Nodes/edges **derive bằng `useMemo`** từ subtree qua `lib/tree-layout.ts` (`buildTreeGraph`) — không dùng `useNodesState`.
- Chiều quan hệ cố định: **PARENT_CHILD `fromPersonId` = cha/mẹ → `toPersonId` = con**; SPOUSE lưu 1 chiều bất kỳ. `lib/person.ts#groupRelations` dựa vào đó để nhóm cha mẹ/vợ chồng/con.
- `nodeTypes` đăng ký module-scope trong `components/tree/family-unit-node.tsx`; `<ReactFlow key={rootId+':'+depth}>` để remount + fitView khi đổi gốc.
- `hooks/use-session.ts`: initial `'loading'` cả server/client → không hydration mismatch; redirect do component gọi; mọi fetch effect có cờ `cancelled` (StrictMode double-fetch); 401 → `clearSession()` + replace `/login`.
- Năm tháng: `lib/person.ts#yearOf` cắt chuỗi ISO (`iso.slice(0,4)`), **không** `new Date().getFullYear()` — trôi năm ở múi giờ âm; form gửi `'YYYY-MM-DD'` thẳng.

## Kiến trúc lịch & worker (Nhịp 2)

- **Module API mới tách theo nghiệp vụ** (`audit-log.*`, `export.*`, kế tới `import.*`, `source.*`) — mỗi module: service (nghiệp vụ, trả contract shared) + controller (guard + DTO query riêng) + spec stub prisma. Đăng ký vào `app.module.ts`.
- Chiều quy đổi: event có `CalendarRule {kind, month, day}` — LUNAR quy đổi mỗi năm qua `convertLunar2Solar` (Hồ Ngọc Đức, tz +7), SOLAR dùng month/day của rule (rule thắng startsAt). **Có rule thì coi là lặp năm dù `isAnnual=false`**.
- `occurrence.ts` là pure module — API (`calendar()`) và worker (`runReminderScan`) cùng gọi; quét 3 năm ứng viên (Y-1/Y/Y+1) rồi lọc cửa sổ để bắt ÂL tháng Chạp đổ sang tháng 1 dương.
- Dedupe thông báo: `Notification.dedupeKey` (=`occurrence.key` = `kind:sourceId:yyyy-mm-dd`) + unique `[userId, channel, dedupeKey]`, upsert race-safe. IN_APP và EMAIL là 2 row riêng cùng key.
- Worker chạy **từ dist, không qua tsx**: `pnpm worker` = `nest build && node dist/notification.worker.js` (tsx/esbuild phá runtime Nest — xem Bẫy). Env: `REMINDER_CRON` (07:00 VN), `REMINDER_DAYS` (3), `SMTP_URL` (Mailpit), `MAIL_FROM`.

## Bẫy đã gặp (đừng lặp lại)

- **ValidationPipe `{ whitelist: true }` strips mọi property DTO không có decorator** — từng làm `payload` của CreateChangeRequest biến mất (500). Property mới trong DTO phải có decorator (tối thiểu `@IsObject()`/`@IsString()`).
- **Sửa `schema.prisma` mà quên tạo migration** đã khiến DB không có bảng `User` (migration init chỉ tạo 4 bảng đầu). Sau khi đổi schema luôn chạy `pnpm db:generate && pnpm db:migrate` và kiểm tra thư mục `prisma/migrations/`.
- Endpoint nhận `:personId` không có familyId trên URL — nhớ load person rồi check `person.familyId` (đã làm trong `getPerson`/`subtree`).
- **Back-relation Prisma phải khai `@relation("tên")` ở CẢ HAI phía** — thiếu một bên lỗi P1012 lúc generate.
- **Import CJS trong API: `compression` phải `import * as`** (tsconfig không có esModuleInterop — default-import gãy runtime "not a function"); `helmet` v8 thì default-import được (tự set .default).
- **Fold ICS phải cắt theo BYTE (TextEncoder)** — cắt theo code-unit JS làm dòng vẫn vượt 75 octets với ký tự Unicode.
- **pnpm prune --prod / pnpm deploy ĐỀU GÃY với workspace này** (prune xoá symlinks apps/*/node_modules; deploy chặn postinstall @prisma/client → mất .prisma/client) — Docker runtime dùng full node_modules tree của stage build.
- **Next standalone: bắt buộc HOSTNAME=0.0.0.0**; copy .next/static + public vào đúng apps/web/ trong standalone.
- **NEXT_PUBLIC_API_URL fallback nằm ở 2 chỗ** (lib/api.ts + gallery page) — đổi một chỗ thôi là nửa màn hình gãy.
- **compose.prod và docker-compose dev từng dùng chung project name** (`caygiapha`) — `down -v` của prod đã gỡ nhầm Postgres/Redis của dev → `pnpm dev` sau đó chết P1001 "Can't reach database server". Đã fix: compose.prod có `name: caygiapha-prod`; lệnh trên VPS dùng `docker compose -p caygiapha-prod -f compose.prod.yml …`. Khi smoke local trộn 2 file: chạy xong nhớ trả lại dev bằng `docker compose up -d`.
- **Regression script phải chạy trên DB sạch sau `pnpm db:seed`** — DB bẩn làm mọi assert số lượng sai (đã từng 9/40 fail chỉ vì chạy lại trên DB cũ). HTTP code từ curl là STRING; Nest POST trả 201.
- **Đừng bật `onlyRenderVisibleElements` của React Flow** khi node chưa đo kích thước — canvas trắng toàn phần (đã gặp Nhịp 9). Cây lớn cần virtualization thì phải kèm width/height tường minh + kiểm tra bằng tay.
- **Thứ tự anh em trong cây = theo ngày sinh** (subtree ORDER BY + tree-layout sort) — đừng bỏ sort, bỏ là sửa hồ sơ sẽ làm anh em nhảy vị trí (Postgres trả dòng theo thứ tự vật lý sau UPDATE).
- **Token đăng nhập có thể tồn tại ở CẢ localStorage và sessionStorage** — ĐỪNG đọc cố định thứ tự; dùng `pickFreshest` (so `exp` decode từ JWT) lấy token còn hạn. Login/logout phải dọn kho đối diện.
- **Node React Flow cần `style: { pointerEvents: 'all' }` khi tắt draggable/selectable** — nếu mọi cờ tương tác đều false và không có onNodeClick, React Flow v12 đặt pointer-events:none → click thẻ người lọt qua pane, panel không mở (đã gặp Nhịp 15, test trình duyệt bắt được).
- **Ảnh /uploads ở dev trả 404 qua web origin** — dev không có Caddy; đã thêm rewrite dev-only trong `next.config.ts` (`/uploads/*` → :3001). Production Caddy lo sẵn.
- **Kiểm tra UI bằng trình duyệt thật**: `pnpm test:browser` (panel + phân quyền), `pnpm test:upload` (upload/highlight), `pnpm test:tree-reload` (reload /tree), `pnpm test:api-down` (API tắt giữa chừng — phải hiện lỗi + Thử lại, không kẹt spinner), `node scripts/order-stability-check.mjs` (vị trí anh em ổn định qua sửa hồ sơ), `node scripts/prod-smoke.mjs` (production stack 17 checks qua Caddy HTTPS).
- **`useSearchParams` bắt buộc wrap `<Suspense>`** ở page level — không wrap → prerender crash lúc build (đã gặp /tree).
- **Spinner vĩnh viễn đã diệt**: useFamilies VÀ tree-workspace đều tự retry fetch /families 3 lần (pnpm dev bật web trước API vài giây); hết retry → hiện lỗi + nút Thử lại. ErrorBoundary ở root layout chặn crash render thay màn trắng. (Playwright — mở /tree, đăng nhập, click node, xác nhận panel + phân quyền; bắt cả console error/warning). Khi sửa UI luôn chạy script này thay vì chỉ build.
- **Class DTO tham chiếu class khai báo SAU nó + emitDecoratorMetadata** → TDZ `ReferenceError: Cannot access ... before initialization` khi server khởi động (Nest nuốt lỗi im lặng). Khai báo class được tham chiếu trước.
- **Không chạy Nest qua `tsx`**: worker tsx chết im lặng (exit 1, không log) ở `createApplicationContext`; chạy từ `dist/` thì ổn. Mọi entry standalone dùng `nest build && node dist/…`.
- **ioredis phải khóa v5** — v6 lệch kiểu `RedisOptions` với BullMQ 5 (build lỗi TS2322).
- Seed dùng `create` + `.catch(() => undefined)` chạy nhiều lần sinh bản ghi trùng — mọi seed phải idempotent (upsert hoặc findFirst-then-create).
- **Sau khi kiểm chứng xong PHẢI tắt server đã bật** (`pkill -f 'nest start'`, `pkill -f 'next dev'`, `pkill -f notification.worker`) — để lại nền sẽ chiếm cổng 3000/3001, người dùng chạy `pnpm dev` báo EADDRINUSE. Kiểm tra: `lsof -nP -i :3000 -i :3001 | grep LISTEN`.

## Lưu ý khi phát triển

- Env: API đọc `.env` qua `@nestjs/config` (`ConfigModule.forRoot`). `JWT_SECRET` bắt buộc ở production — dev fallback có warning.
- Chưa có CI, chưa có e2e (đã gỡ script để tránh chạy vào không khí; thêm lại kèm `playwright.config.ts` khi làm).
- Chưa init production deploy — toàn bộ mới chạy local.
