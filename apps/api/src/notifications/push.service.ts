import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import { PrismaService } from '../prisma.service';
import type { PushSubscriptionInput } from '@cay-gia-pha/shared';

// Push notification trình duyệt (Web Push / VAPID). Chưa cấu hình VAPID thì tính năng tắt êm
// (publicKey trả null, sendToUser no-op) — không làm gãy phần còn lại.
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private configured = false;
  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    const publicKey = config.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = config.get<string>('VAPID_PRIVATE_KEY');
    if (publicKey && privateKey) {
      try {
        webpush.setVapidDetails(
          config.get('VAPID_SUBJECT') ?? 'mailto:dev@caygiapha.local',
          publicKey,
          privateKey,
        );
        this.configured = true;
      } catch (error) {
        // Key sai định dạng không được làm sập toàn bộ API — push tắt, còn lại chạy bình thường.
        this.logger.error(
          `VAPID key không hợp lệ — push trình duyệt tắt: ${(error as Error).message}`,
        );
      }
    } else this.logger.warn('VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY chưa đặt — push trình duyệt tắt.');
  }
  publicKey(): string | null {
    return this.configured ? (process.env.VAPID_PUBLIC_KEY ?? null) : null;
  }
  async subscribe(userId: string, input: PushSubscriptionInput) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      update: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth },
      create: {
        userId,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
      },
    });
  }
  async unsubscribe(userId: string, endpoint: string) {
    const result = await this.prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
    return { deleted: result.count };
  }
  // Gửi best-effort: subscription chết (404/410) thì tự gỡ, lỗi khác chỉ log.
  async sendToUser(userId: string, title: string, body: string) {
    if (!this.configured) return;
    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
    const payload = JSON.stringify({ title, body });
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          payload,
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
        } else
          this.logger.warn(
            `Push tới ${subscription.endpoint.slice(0, 40)}… lỗi: ${(error as Error).message}`,
          );
      }
    }
  }
}
