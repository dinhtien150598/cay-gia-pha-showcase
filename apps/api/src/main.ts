import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as compression from 'compression';
import helmet from 'helmet';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  // Helmet: security headers. CORP cross-origin để web nhúng được ảnh /uploads.
  // CSP: bật mức cơ bản khi production ('unsafe-inline' là mức khởi đầu cho Next App Router,
  // nâng cấp nonce sau — bật xong phải smoke trang cây); dev tắt vì Next dev cần inline script.
  const isProd = process.env.NODE_ENV === 'production';
  app.use(
    helmet({
      contentSecurityPolicy: isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: ["'self'"],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  // Nén gzip mọi response JSON/text — giảm dung lượng cây lớn.
  app.use(compression());
  // CORS chặt: chỉ FE origin, expose Content-Disposition để web đọc tên file download.
  app.enableCors({
    origin: (process.env.WEB_ORIGIN ?? 'http://localhost:3000').split(','),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition'],
    maxAge: 86400,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Ảnh hồ sơ: thư mục uploads/ cùng cấp apps/api — tạo trước nếu chưa có.
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads' });
  // Swagger chỉ chạy ở dev — không lộ cấu trúc API ra production.
  if (!isProd) {
    const config = new DocumentBuilder().setTitle('Cây Gia Phả API').setVersion('0.1').build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
