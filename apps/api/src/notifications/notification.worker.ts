import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { MAILER, SmtpMailer } from './mailer';
import { PrismaService } from '../prisma.service';
import { ReminderService } from './reminder.service';

// Worker nhắc lịch — chạy standalone: `pnpm worker` (terminal riêng, ngoài `turbo dev`).
// Dùng createApplicationContext để tái dùng ConfigModule đọc .env (tsx chạy riêng không tự có).
@Module({
  imports: [ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] })],
  providers: [
    PrismaService,
    SmtpMailer,
    { provide: MAILER, useExisting: SmtpMailer },
    ReminderService,
  ],
})
class WorkerModule {}

const QUEUE_NAME = 'reminders';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule, { logger: false });
  const reminder = app.get(ReminderService);
  // BullMQ bắt buộc maxRetriesPerRequest: null trên connection của Worker (job blocking).
  const connection = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
  });
  const queue = new Queue(QUEUE_NAME, { connection });
  // Dọn repeatable cũ trước khi đăng — đổi REMINDER_CRON không để lại job cũ chạy song song.
  for (const job of await queue.getRepeatableJobs())
    await queue.removeRepeatableByKey(job.key).catch(() => undefined);
  const pattern = process.env.REMINDER_CRON ?? '0 7 * * *';
  await queue.add('scan', {}, { repeat: { pattern, tz: 'Asia/Ho_Chi_Minh' } });
  const worker = new Worker(QUEUE_NAME, () => reminder.runReminderScan(), {
    connection,
    concurrency: 1,
  });
  worker.on('completed', (_job, result) =>
    console.log(
      `[worker] quét xong: tạo ${result.created} thông báo, gửi ${result.emailed} email, lỗi ${result.failed}`,
    ),
  );
  worker.on('failed', (_job, error) => console.error('[worker] quét lỗi:', error.message));
  console.log(`[worker] đang chạy — cron "${pattern}" (Asia/Ho_Chi_Minh). Ctrl+C để dừng.`);
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await worker.close();
    await queue.close();
    connection.disconnect();
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
bootstrap().catch((error) => {
  console.error('[worker] khởi động lỗi:', error);
  process.exit(1);
});
