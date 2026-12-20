// Tạo tài khoản ADMIN đầu tiên cho production — đọc env, idempotent (chạy lại an toàn).
// Chạy: docker compose -f compose.prod.yml --env-file .env.production run --rm api node scripts/create-admin.js
const { PrismaClient, Role } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_DISPLAY_NAME, ADMIN_FAMILY_NAME, ADMIN_FAMILY_SLUG } =
    process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('Thiếu ADMIN_EMAIL hoặc ADMIN_PASSWORD trong .env.production.');
    process.exit(1);
  }
  const email = ADMIN_EMAIL.toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    include: { memberships: true },
  });
  let user = existing;
  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
        displayName: ADMIN_DISPLAY_NAME || 'Admin',
      },
    });
    console.log(`Đã tạo user: ${email}`);
  } else {
    console.log(`User ${email} đã tồn tại — chỉ bổ sung quyền admin nếu thiếu.`);
  }
  const slug = ADMIN_FAMILY_SLUG || 'ho-gia-phan';
  let family = await prisma.family.findUnique({ where: { slug } });
  if (!family) {
    family = await prisma.family.create({ data: { name: ADMIN_FAMILY_NAME || slug, slug } });
    console.log(`Đã tạo dòng họ: ${family.name} (${slug})`);
  }
  // Query trực tiếp — user vừa create không kèm memberships trong object trả về.
  const alreadyAdmin = Boolean(
    await prisma.membership.findFirst({
      where: { familyId: family.id, userId: user.id, role: Role.ADMIN },
    }),
  );
  if (!alreadyAdmin) {
    await prisma.membership.upsert({
      where: { familyId_userId: { familyId: family.id, userId: user.id } },
      update: { role: Role.ADMIN },
      create: { familyId: family.id, userId: user.id, role: Role.ADMIN },
    });
    console.log(`Đã gán ADMIN cho ${email} trong "${family.name}".`);
  } else {
    console.log('Membership ADMIN đã có — không đổi gì.');
  }
  console.log('Xong. Đăng nhập web bằng email + mật khẩu vừa tạo.');
}

main()
  .catch((error) => {
    console.error('create-admin lỗi:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
