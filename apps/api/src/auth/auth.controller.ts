import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { AuthService, CurrentUser, JwtGuard, AuthUser } from './auth.service';
class LoginDto {
  @IsEmail() email!: string;
  @IsString() password!: string;
}
class RegisterDto {
  @IsString() token!: string;
  @IsString() displayName!: string;
  @IsString() @MinLength(8) password!: string;
}
class RefreshDto {
  @IsString() refreshToken!: string;
}
class UpdateMeDto {
  @IsString() @MaxLength(100) displayName!: string;
}
class PreferencesDto {
  @IsOptional() @IsBoolean() emailEnabled?: boolean;
  @IsOptional() @IsBoolean() eventReminders?: boolean;
}
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('login') login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }
  @Post('register') register(@Body() dto: RegisterDto) {
    return this.auth.register(dto.token, dto.displayName, dto.password);
  }
  @Post('refresh') refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }
  @UseGuards(JwtGuard) @Get('me') me(@CurrentUser() user: AuthUser) {
    return this.auth.getMe(user.sub);
  }
  @UseGuards(JwtGuard) @Patch('me') updateMe(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateMeDto,
  ) {
    return this.auth.updateMe(user.sub, dto);
  }
  @UseGuards(JwtGuard)
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file'))
  async myAvatar(@CurrentUser() user: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    if (!file || !/^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype))
      throw new (await import('@nestjs/common')).BadRequestException(
        'File phải là ảnh PNG/JPG/WebP/GIF.',
      );
    if (file.size > 2 * 1024 * 1024)
      throw new (await import('@nestjs/common')).BadRequestException('Ảnh tối đa 2MB.');
    return this.auth.updateMyAvatar(user.sub, file.originalname, file.buffer);
  }
  @UseGuards(JwtGuard) @Get('me/preferences') preferences(@CurrentUser() user: AuthUser) {
    return this.auth.getPreferences(user.sub);
  }
  @UseGuards(JwtGuard) @Patch('me/preferences') updatePreferences(
    @CurrentUser() user: AuthUser,
    @Body() dto: PreferencesDto,
  ) {
    return this.auth.updatePreferences(user.sub, dto);
  }
}
