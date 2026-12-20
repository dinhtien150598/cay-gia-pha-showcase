import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';
import { JwtGuard, CurrentUser, AuthUser } from '../auth/auth.service';
import { PushService } from './push.service';
import { GenealogyService } from '../families/families.service';

export class NotificationQueryDto {
  // Chuỗi '1' thay vì Boolean — Type(() => Boolean) biến 'false' thành true (bẫy đã gặp).
  @IsOptional() @IsIn(['1']) unread?: '1';
}
export class PushKeysDto {
  @IsString() p256dh!: string;
  @IsString() auth!: string;
}
export class PushSubscribeDto {
  @IsString() endpoint!: string;
  @ValidateNested()
  @Type(() => PushKeysDto)
  keys!: PushKeysDto;
}

@ApiTags('notifications')
@UseGuards(JwtGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly service: GenealogyService,
    private readonly push: PushService,
  ) {}
  @Get('push-key') pushKey() {
    return { publicKey: this.push.publicKey() } as const;
  }
  @Post('push/subscribe') async pushSubscribe(
    @CurrentUser() user: AuthUser,
    @Body() dto: PushSubscribeDto,
  ) {
    return this.push.subscribe(user.sub, dto);
  }
  @Post('push/unsubscribe') async pushUnsubscribe(
    @CurrentUser() user: AuthUser,
    @Body() dto: PushSubscribeDto,
  ) {
    return this.push.unsubscribe(user.sub, dto.endpoint);
  }
  @Get() list(@CurrentUser() user: AuthUser, @Query() query: NotificationQueryDto) {
    return this.service.listNotifications(user.sub, query.unread === '1');
  }
  @Patch(':id/read') async read(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.markNotificationRead(user.sub, id);
  }
  @Post('read-all') async readAll(@CurrentUser() user: AuthUser) {
    return this.service.markAllNotificationsRead(user.sub);
  }
}
