import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Role, SourceType } from '@prisma/client';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import { SourceService } from './source.service';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSourceDto {
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsEnum(SourceType) sourceType!: SourceType;
  @IsOptional() @IsString() personId?: string;
}
@ApiTags('sources')
@UseGuards(JwtGuard)
@Controller('families/:familyId/sources')
export class SourceController {
  constructor(
    private readonly sourceService: SourceService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.auth.assertMember(user.sub, familyId).then(() => this.sourceService.list(familyId));
  }
  @Post() async create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSourceDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.sourceService.create(user, familyId, dto);
  }
  @Post(':sourceId/file')
  @UseInterceptors(FileInterceptor('file'))
  async attachFile(
    @Param('familyId') familyId: string,
    @Param('sourceId') sourceId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    if (!file) throw new BadRequestException('Thiếu file.');
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException('File tối đa 5MB.');
    return this.sourceService.attachFile(user, familyId, sourceId, file.originalname, file.buffer);
  }
  @Delete(':sourceId') async remove(
    @Param('familyId') familyId: string,
    @Param('sourceId') sourceId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.sourceService.remove(user, familyId, sourceId);
  }
}
