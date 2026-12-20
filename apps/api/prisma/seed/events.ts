import { PrismaClient, EventType, RsvpStatus } from '@prisma/client';

// Sự kiện demo: giỗ ÂL (CalendarRule), họp họ sắp tới (RSVP), kỷ niệm dương lịch lặp năm.
export async function seedEvents(
  prisma: PrismaClient,
  familyId: string,
  users: { admin: { id: string }; editor: { id: string }; member: { id: string } },
) {
  const year = new Date().getFullYear();
  const gioTo = await prisma.event.create({
    data: {
      familyId,
      title: 'Giỗ cụ Nguyễn Văn Tổ',
      type: EventType.DEATH_ANNIVERSARY,
      startsAt: new Date(`${year}-10-18T09:00:00+07:00`),
      location: 'Từ đường họ Nguyễn — Gia Lâm, Hà Nội',
      description: 'Cả họ về sớm, cúng xong ăn cơm chung.',
      isAnnual: true,
      calendarRule: { create: { kind: 'LUNAR', month: 9, day: 9 } },
    },
  });
  const hopHo = await prisma.event.create({
    data: {
      familyId,
      title: 'Họp họ mùa thu',
      type: EventType.FAMILY_GATHERING,
      startsAt: new Date(`${year}-10-26T09:00:00+07:00`),
      endsAt: new Date(`${year}-10-26T13:00:00+07:00`),
      location: 'Nhà văn hóa thôn',
      description: 'Chào đón người mới, duyệt cây gia phả, ăn trưa chung.',
      isAnnual: false,
    },
  });
  await prisma.event.create({
    data: {
      familyId,
      title: 'Kỷ niệm ngày dựng từ đường',
      type: EventType.OTHER,
      startsAt: new Date(`${year + 1}-04-05T08:00:00+07:00`),
      location: 'Từ đường họ Nguyễn',
      isAnnual: true,
    },
  });
  // RSVP mẫu để trang lịch có trạng thái ngay.
  await prisma.eventParticipant.createMany({
    data: [
      { eventId: hopHo.id, userId: users.admin.id, status: RsvpStatus.GOING },
      { eventId: hopHo.id, userId: users.editor.id, status: RsvpStatus.MAYBE },
      { eventId: hopHo.id, userId: users.member.id, status: RsvpStatus.DECLINED },
      { eventId: gioTo.id, userId: users.admin.id, status: RsvpStatus.GOING },
    ],
  });
  return { events: 3, rsvps: 4 };
}
