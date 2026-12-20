import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma.service';
import { MAILER, Mailer } from './mailer';
import { PushService } from './push.service';
import { expandOccurrences, vnParts } from '../libs/occurrence';

const DAY_MS = 86_400_000;
// Số thứ tự ngày theo lịch VN (cộng 7h rồi đọc UTC) — mọi phép "còn mấy ngày" đi qua đây.
function vnDayNumber(date: Date): number {
  const p = vnParts(date);
  return Date.UTC(p.year, p.month - 1, p.day) / DAY_MS;
}
function startOfVnDay(date: Date): Date {
  const p = vnParts(date);
  return new Date(
    `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}T00:00:00+07:00`,
  );
}
const vnFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MAILER) private readonly mailer: Mailer,
    private readonly config: ConfigService,
    // Push trình duyệt — worker module cung cấp; spec không truyền thì undefined (bỏ qua).
    @Optional() private readonly push?: PushService,
  ) {}
  // Quét mọi dòng họ, tạo thông báo trong app + gửi email nhắc sự kiện trong REMINDER_DAYS ngày tới.
  async runReminderScan(): Promise<{ created: number; emailed: number; failed: number }> {
    const days = Number(this.config.get('REMINDER_DAYS') ?? 3);
    const fromDate = startOfVnDay(new Date());
    const [events, persons, memberships] = await Promise.all([
      this.prisma.event.findMany({ include: { calendarRule: true } }),
      this.prisma.person.findMany({
        select: {
          id: true,
          familyId: true,
          fullName: true,
          birthDate: true,
          deathDate: true,
          isLiving: true,
        },
      }),
      this.prisma.membership.findMany({
        include: {
          user: { select: { id: true, email: true, displayName: true, preferences: true } },
        },
      }),
    ]);
    const byFamily = <T extends { familyId: string }>(rows: T[]) => {
      const map = new Map<string, T[]>();
      for (const row of rows) map.set(row.familyId, [...(map.get(row.familyId) ?? []), row]);
      return map;
    };
    const eventsByFamily = byFamily(events);
    const personsByFamily = byFamily(persons);
    let created = 0;
    let emailed = 0;
    let failed = 0;
    for (const membership of memberships) {
      const { user } = membership;
      if (!user.preferences?.eventReminders) continue;
      const occurrences = expandOccurrences({
        events: eventsByFamily.get(membership.familyId) ?? [],
        persons: personsByFamily.get(membership.familyId) ?? [],
        fromDate,
        days,
      });
      if (!occurrences.length) continue;
      // Kiểm keys đã tồn tại trước để "created" đếm đúng số mới (chạy lại không tăng) và bỏ upsert thừa.
      const existing = await this.prisma.notification.findMany({
        where: { userId: user.id, dedupeKey: { in: occurrences.map((o) => o.key) } },
        select: { channel: true, dedupeKey: true },
      });
      const seen = new Set(existing.map((n) => `${n.channel}:${n.dedupeKey}`));
      for (const occurrence of occurrences) {
        const daysUntil = vnDayNumber(occurrence.date) - vnDayNumber(fromDate);
        const phrase =
          daysUntil <= 0 ? 'Hôm nay' : daysUntil === 1 ? 'Ngày mai' : `còn ${daysUntil} ngày`;
        const when = vnFormatter.format(occurrence.date);
        const body = `${when}${occurrence.lunarLabel ? ` (${occurrence.lunarLabel})` : ''} — ${phrase}.`;
        if (!seen.has(`IN_APP:${occurrence.key}`)) {
          await this.prisma.notification.upsert({
            where: {
              userId_channel_dedupeKey: {
                userId: user.id,
                channel: 'IN_APP',
                dedupeKey: occurrence.key,
              },
            },
            update: {},
            create: {
              familyId: membership.familyId,
              userId: user.id,
              title: occurrence.title,
              body,
              channel: 'IN_APP',
              dedupeKey: occurrence.key,
            },
          });
          created++;
          void this.push
            ?.sendToUser(user.id, occurrence.title, body)
            .catch((error) => this.logger.warn(`Push lỗi: ${(error as Error).message}`));
        }
        if (user.preferences?.emailEnabled && !seen.has(`EMAIL:${occurrence.key}`)) {
          try {
            await this.mailer.send({
              to: user.email,
              subject: `Nhắc lịch dòng họ: ${occurrence.title}`,
              text: `${occurrence.title}\n${body}`,
              html: `<p><strong>${occurrence.title}</strong></p><p>${body}</p><p>— Cây Gia Phả</p>`,
            });
            await this.prisma.notification.upsert({
              where: {
                userId_channel_dedupeKey: {
                  userId: user.id,
                  channel: 'EMAIL',
                  dedupeKey: occurrence.key,
                },
              },
              update: {},
              create: {
                familyId: membership.familyId,
                userId: user.id,
                title: occurrence.title,
                body,
                channel: 'EMAIL',
                dedupeKey: occurrence.key,
              },
            });
            emailed++;
          } catch (error) {
            // Lỗi email không được làm gãy scan: member sau vẫn phải chạy.
            this.logger.error(`Gửi email tới ${user.email} lỗi: ${(error as Error).message}`);
            failed++;
          }
        }
      }
    }
    return { created, emailed, failed };
  }
}
