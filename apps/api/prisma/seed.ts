import { PrismaClient, NotificationChannel } from '@prisma/client';
import { clearAll } from './seed/clear';
import { ADMIN_EMAIL, ADMIN_PASSWORD, seedUsers } from './seed/users';
import { seedPersons } from './seed/persons';
import { seedEvents } from './seed/events';
import { seedCollaboration } from './seed/collaboration';
import { seedAudit } from './seed/audit';
import { seedGallery } from './seed/gallery';

// Seed dev: xoá sạch rồi đổ dữ liệu demo đầy đủ — chạy lại bao nhiêu lần cũng như nhau.
// Đăng nhập: admin@ho-nguyen.dev / gia-pha-admin-2026; user khác mật khẩu gia-pha-2026 (xem users.ts).
const prisma = new PrismaClient();

async function main() {
  await clearAll(prisma);
  const family = await prisma.family.create({
    data: { name: 'Họ Nguyễn (demo)', slug: 'ho-nguyen-demo' },
  });
  const users = await seedUsers(prisma, family.id);
  const personStats = await seedPersons(prisma, family.id);
  const eventStats = await seedEvents(prisma, family.id, users);
  const collabStats = await seedCollaboration(prisma, family.id, users);
  const auditStats = await seedAudit(prisma, family.id, users);
  const galleryStats = await seedGallery(prisma, family.id, users, {
    'p-tro-7k': 'p-tro-7k',
    'p-tro-khoi': 'p-tro-khoi',
    'p-minh': 'p-minh',
  });
  // Thông báo mẫu để chuông + trang /notifications có nội dung ngay, không đợi worker.
  const existing = await prisma.notification.createMany({
    data: [
      {
        familyId: family.id,
        userId: users.admin.id,
        title: 'Đề xuất mới chờ duyệt',
        body: 'Thành viên thử đề xuất thêm Nguyễn Bảo Trân (con của Nguyễn Hoàng An).',
        channel: NotificationChannel.IN_APP,
      },
      {
        familyId: family.id,
        userId: users.admin.id,
        title: 'Họp họ mùa thu',
        body: 'Còn vài ngày nữa — nhớ chuẩn bị danh sách phát biểu.',
        channel: NotificationChannel.IN_APP,
        readAt: new Date(),
      },
      {
        familyId: family.id,
        userId: users.member.id,
        title: 'Chào mừng bạn đến dòng họ',
        body: 'Hãy khám phá cây gia phả và RSVP họp họ mùa thu.',
        channel: NotificationChannel.IN_APP,
      },
    ],
  });
  console.log(
    `Seed xong: 1 dòng họ (${family.name}), ${Object.keys(users).length} tài khoản, ${personStats.people} người / ${personStats.links} quan hệ, ${eventStats.events} sự kiện / ${eventStats.rsvps} RSVP, ${collabStats.invitations} lời mời, ${collabStats.changeRequests} đề xuất, ${auditStats.entries} nhật ký, ${existing.count} thông báo.`,
  );
  console.log(
    `Đăng nhập dev:\n  ADMIN  ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}\n  còn lại (EDITOR/MEMBER) mật khẩu: gia-pha-2026`,
  );
}

main()
  .catch((error) => {
    console.error('Seed lỗi:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
