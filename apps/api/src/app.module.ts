import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import {
  ChangeRequestsController,
  FamiliesController,
  MembersController,
  PersonsController,
  RelationshipsController,
  EventsController,
} from './families/families.controller';
import { GenealogyService } from './families/families.service';
import { SearchService } from './families/search.service';
import { NotificationsController } from './notifications/notifications.controller';
import { ReminderService } from './notifications/reminder.service';
import { PushService } from './notifications/push.service';
import { MAILER, SmtpMailer } from './notifications/mailer';
import { AuditLogController } from './audit/audit-log.controller';
import { AuditLogService } from './audit/audit-log.service';
import { ExportController } from './archive/export.controller';
import { ExportService } from './archive/export.service';
import { ImportController } from './archive/import.controller';
import { ImportService } from './archive/import.service';
import { SourceController } from './storage/source.controller';
import { SourceService } from './storage/source.service';
import { AlbumController } from './storage/album.controller';
import { AlbumService } from './storage/album.service';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth/auth.controller';
import { ACCESS_TOKEN_TTL, AuthService, JwtGuard, JWT_SECRET } from './auth/auth.service';

@Module({
  imports: [
    ConfigModule.forRoot({ envFilePath: ['.env', '../../.env'] }),
    JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: ACCESS_TOKEN_TTL } }),
  ],
  controllers: [
    HealthController,
    AuthController,
    FamiliesController,
    MembersController,
    PersonsController,
    RelationshipsController,
    EventsController,
    ChangeRequestsController,
    NotificationsController,
    AuditLogController,
    ExportController,
    ImportController,
    SourceController,
    AlbumController,
  ],
  providers: [
    PrismaService,
    GenealogyService,
    SearchService,
    AuthService,
    JwtGuard,
    AuditLogService,
    ExportService,
    ImportService,
    SourceService,
    AlbumService,
    ReminderService,
    PushService,
    SmtpMailer,
    { provide: MAILER, useExisting: SmtpMailer },
  ],
})
export class AppModule {}
