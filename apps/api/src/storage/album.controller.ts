import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import { AlbumService } from './album.service';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateAlbumDto {
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}
@ApiTags('albums')
@UseGuards(JwtGuard)
@Controller('families/:familyId/albums')
export class AlbumController {
  constructor(
    private readonly albumService: AlbumService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.auth.assertMember(user.sub, familyId).then(() => this.albumService.list(familyId));
  }
  @Post() async create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAlbumDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.albumService.create(user, familyId, dto);
  }
  @Get(':albumId') async detail(
    @Param('familyId') familyId: string,
    @Param('albumId') albumId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertMember(user.sub, familyId);
    return this.albumService.detail(familyId, albumId);
  }
  // Upload nhiều ảnh một lần (tối đa 20 file/request).
  @Post(':albumId/photos')
  @UseInterceptors(FilesInterceptor('files', 20))
  async addPhotos(
    @Param('familyId') familyId: string,
    @Param('albumId') albumId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    if (!files?.length) throw new BadRequestException('Thiếu file ảnh.');
    if (files.some((f) => !f.mimetype.startsWith('image/')))
      throw new BadRequestException('Chỉ nhận file ảnh.');
    return this.albumService.addPhotos(user, familyId, albumId, files);
  }
  @Delete(':albumId/photos/:photoId') async removePhoto(
    @Param('familyId') familyId: string,
    @Param('albumId') albumId: string,
    @Param('photoId') photoId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.albumService.removePhoto(user, familyId, albumId, photoId);
  }
  @Delete(':albumId') async remove(
    @Param('familyId') familyId: string,
    @Param('albumId') albumId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.albumService.remove(user, familyId, albumId);
  }
}
