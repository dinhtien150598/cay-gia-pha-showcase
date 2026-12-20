import { PrismaClient, Role } from '@prisma/client';
import { hash } from 'bcryptjs';

// Tài khoản dev — mật khẩu chỉ dùng local, KHÔNG dùng cho production.
// UPSERT theo email (KHÔNG xoá user khi seed): giữ user id ổn định để token trong
// trình duyệt vẫn hợp lệ sau mỗi lần `pnpm db:seed` — không phải đăng nhập lại.
export const DEV_PASSWORD = 'gia-pha-2026';
export const ADMIN_EMAIL = 'admin@ho-nguyen.dev';
export const ADMIN_PASSWORD = 'gia-pha-admin-2026';

const ACCOUNTS: { email: string; displayName: string; role: Role; password: string }[] = [
  { email: ADMIN_EMAIL, displayName: 'Quản trị demo', role: Role.ADMIN, password: ADMIN_PASSWORD },
  {
    email: 'editor@ho-nguyen.dev',
    displayName: 'Biên tập demo',
    role: Role.EDITOR,
    password: DEV_PASSWORD,
  },
  {
    email: 'thanh-vien@test.dev',
    displayName: 'Thành viên thử',
    role: Role.MEMBER,
    password: DEV_PASSWORD,
  },
  {
    email: 'thanh-vien-2@test.dev',
    displayName: 'Thành viên hai',
    role: Role.MEMBER,
    password: DEV_PASSWORD,
  },
];

export async function seedUsers(prisma: PrismaClient, familyId: string) {
  const users: { id: string; email: string }[] = [];
  for (const account of ACCOUNTS) {
    const existing = await prisma.user.findUnique({
      where: { email: account.email },
      include: { memberships: true },
    });
    let user = existing;
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: account.email,
          displayName: account.displayName,
          passwordHash: await hash(account.password, 12),
          preferences: { create: {} },
        },
      });
    }
    // Đảm bảo membership với vai trò đúng trong gia tộc đang seed.
    await prisma.membership.upsert({
      where: { familyId_userId: { familyId, userId: user.id } },
      update: { role: account.role },
      create: { familyId, userId: user.id, role: account.role },
    });
    users.push({ id: user.id, email: user.email });
  }
  const byEmail = (email: string) => users.find((u) => u.email === email)!;
  return {
    admin: byEmail(ADMIN_EMAIL),
    editor: byEmail('editor@ho-nguyen.dev'),
    member: byEmail('thanh-vien@test.dev'),
    member2: byEmail('thanh-vien-2@test.dev'),
  };
}
