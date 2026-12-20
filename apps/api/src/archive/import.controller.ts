import {
  BadRequestException,
  Controller,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import { ImportService } from './import.service';

@ApiTags('import')
@UseGuards(JwtGuard)
@Controller('families/:familyId/import')
export class ImportController {
  constructor(
    private readonly importService: ImportService,
    private readonly auth: AuthService,
  ) {}
  @Post('persons')
  @UseInterceptors(FileInterceptor('file'))
  async persons(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    const isCsv =
      file &&
      (file.mimetype.includes('csv') ||
        file.mimetype.includes('text') ||
        file.originalname.endsWith('.csv'));
    if (!isCsv) throw new BadRequestException('File phải là CSV.');
    if (file.size > 1024 * 1024) throw new BadRequestException('File tối đa 1MB.');
    const content = file.buffer.toString('utf8');
    try {
      return await this.importService.importPersons(user, familyId, content);
    } catch (error) {
      // Lỗi cấu trúc CSV (header/ngày sai) → 400 kèm số dòng để sửa file.
      throw new BadRequestException((error as Error).message);
    }
  }
}
