import { describe, expect, it, vi } from 'vitest';
import { ReminderService } from './reminder.service';

// Hôm nay theo giờ VN — dùng để dựng event annual rơi đúng "Hôm nay" cho test độc lập thời gian.
function vnTodayParts() {
  const shifted = new Date(Date.now() + 7 * 3600_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}
const pad = (n: number) => String(n).padStart(2, '0');

function makePrisma(memberships: unknown[]) {
  const today = vnTodayParts();
  return {
    family: { findMany: async () => [{ id: 'f1' }] },
    event: {
      findMany: async () => [
        {
          id: 'e1',
          familyId: 'f1',
          title: 'Họp họ',
          startsAt: new Date(`2020-${pad(today.month)}-${pad(today.day)}T18:00:00+07:00`),
          isAnnual: true,
          calendarRule: null,
        },
      ],
    },
    person: { findMany: async () => [] },
    membership: { findMany: async () => memberships },
    notification: { findMany: async () => [], upsert: vi.fn(async ({ data }) => data) },
  };
}
const configStub = { get: () => 3 } as never;
const okMailer = { send: vi.fn(async () => undefined) };
const badMailer = {
  send: vi.fn(async () => {
    throw new Error('SMTP chết');
  }),
};
const service = (
  prisma: ReturnType<typeof makePrisma>,
  mailer: { send: ReturnType<typeof vi.fn> },
) => new ReminderService(prisma as never, mailer as never, configStub);

describe('ReminderService.runReminderScan', () => {
  it('member tắt eventReminders → không tạo gì', async () => {
    const prisma = makePrisma([
      {
        familyId: 'f1',
        user: {
          id: 'u1',
          email: 'a@b.c',
          displayName: 'A',
          preferences: { eventReminders: false, emailEnabled: true },
        },
      },
    ]);
    const result = await service(prisma, okMailer).runReminderScan();
    expect(result).toEqual({ created: 0, emailed: 0, failed: 0 });
    expect(prisma.notification.upsert).not.toHaveBeenCalled();
  });
  it('sự kiện hôm nay → tạo IN_APP + EMAIL cùng dedupeKey, body có "Hôm nay"', async () => {
    const prisma = makePrisma([
      {
        familyId: 'f1',
        user: {
          id: 'u1',
          email: 'a@b.c',
          displayName: 'A',
          preferences: { eventReminders: true, emailEnabled: true },
        },
      },
    ]);
    const result = await service(prisma, okMailer).runReminderScan();
    expect(result).toEqual({ created: 1, emailed: 1, failed: 0 });
    const [inApp, email] = prisma.notification.upsert.mock.calls.map((c) => c[0]);
    expect(inApp.where.userId_channel_dedupeKey).toMatchObject({ userId: 'u1', channel: 'IN_APP' });
    expect(email.where.userId_channel_dedupeKey).toMatchObject({ userId: 'u1', channel: 'EMAIL' });
    expect(inApp.create.dedupeKey).toBe(email.create.dedupeKey);
    expect(inApp.create.body).toContain('Hôm nay');
    expect(okMailer.send).toHaveBeenCalledTimes(1);
  });
  it('mailer lỗi → không reject, IN_APP vẫn tạo, member sau vẫn chạy', async () => {
    const prisma = makePrisma([
      {
        familyId: 'f1',
        user: {
          id: 'u1',
          email: 'a@b.c',
          displayName: 'A',
          preferences: { eventReminders: true, emailEnabled: true },
        },
      },
      {
        familyId: 'f1',
        user: {
          id: 'u2',
          email: 'd@e.f',
          displayName: 'B',
          preferences: { eventReminders: true, emailEnabled: false },
        },
      },
    ]);
    const result = await service(prisma, badMailer).runReminderScan();
    expect(result.created).toBe(2); // u1 + u2 đều có thông báo trong app
    expect(result.emailed).toBe(0);
    expect(result.failed).toBe(1);
  });
  it('chạy lại sau khi keys đã tồn tại → created không tăng', async () => {
    const prisma = makePrisma([
      {
        familyId: 'f1',
        user: {
          id: 'u1',
          email: 'a@b.c',
          displayName: 'A',
          preferences: { eventReminders: true, emailEnabled: false },
        },
      },
    ]);
    await service(prisma, okMailer).runReminderScan();
    (prisma.notification as { findMany: () => Promise<unknown[]> }).findMany = async () => [
      {
        channel: 'IN_APP',
        dedupeKey: prisma.notification.upsert.mock.calls[0][0].create.dedupeKey,
      },
    ];
    const result = await service(prisma, okMailer).runReminderScan();
    expect(result.created).toBe(0);
  });
});
