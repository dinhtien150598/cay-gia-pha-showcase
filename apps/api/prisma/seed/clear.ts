import { PrismaClient } from '@prisma/client';

// Xoá dữ liệu DEMO để seed luôn tái lập (chỉ dùng cho dev — KHÔNG chạy trên production).
// CỐ Ý GIỮ LẠI bảng User: xoá user mỗi lần seed làm token trong trình duyệt trỏ vào
// user đã xoá → bị đá ra login oan sau mỗi `pnpm db:seed` (bug owner gặp).
// Memberships cascade theo Family — sẽ được tạo lại trong seed/users.ts.
export async function clearAll(prisma: PrismaClient) {
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.notificationPreference.deleteMany(),
    prisma.eventParticipant.deleteMany(),
    prisma.calendarRule.deleteMany(),
    prisma.event.deleteMany(),
    prisma.changeRequest.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.invitation.deleteMany(),
    prisma.relationship.deleteMany(),
    prisma.person.deleteMany(),
    prisma.family.deleteMany(),
  ]);
}
