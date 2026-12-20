import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import { ExportService } from './export.service';

@ApiTags('export')
@UseGuards(JwtGuard)
@Controller('families/:familyId/export')
export class ExportController {
  constructor(
    private readonly exportService: ExportService,
    private readonly auth: AuthService,
  ) {}
  @Get('gedcom') async downloadGedcom(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    const { filename, body } = await this.exportService.exportGedcom(familyId);
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return body;
  }
  @Get('calendar.ics') async downloadIcs(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.assertMember(user.sub, familyId);
    const { filename, body } = await this.exportService.exportIcs(familyId);
    response.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return body;
  }
  @Get() async download(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    // passthrough: chỉ set header, thân response vẫn serialize chuẩn Nest.
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    const { filename, body } = await this.exportService.exportFamily(familyId);
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return body;
  }
}
