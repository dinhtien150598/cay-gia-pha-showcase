import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import { AuditLogService } from './audit-log.service';

// Query DTO riêng của module nhật ký — mọi property đều có decorator (bẫy whitelist).
export class AuditLogQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) take?: number;
  @IsOptional() @IsString() cursor?: string;
  @IsOptional()
  @IsIn(['Person', 'Relationship', 'Event', 'Invitation', 'ChangeRequest', 'Membership'])
  entityType?: string;
}
@ApiTags('audit-log')
@UseGuards(JwtGuard)
@Controller('families/:familyId/audit-log')
export class AuditLogController {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(
    @Param('familyId') familyId: string,
    @Query() query: AuditLogQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    // Nhật ký là dữ liệu quản trị — ADMIN/EDITOR xem, MEMBER không.
    return this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]).then(() =>
      this.auditLog.list(familyId, {
        take: query.take ?? 50,
        cursor: query.cursor,
        entityType: query.entityType,
      }),
    );
  }
}
