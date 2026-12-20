import {
  CanActivate,
  ConflictException,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../prisma.service';
import { saveToUploads } from '../libs/uploads';
import { Role } from '@prisma/client';

export type AuthUser = { sub: string; email: string };
export const JWT_SECRET =
  process.env.JWT_SECRET ??
  (() => {
    console.warn('[auth] JWT_SECRET chưa đặt — đang dùng secret dev, KHÔNG dùng cho production.');
    return 'local-development-secret-change-me';
  })();
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => context.switchToHttp().getRequest().user,
);
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization?.replace('Bearer ', '');
    if (!token) throw new UnauthorizedException('Cần đăng nhập.');
    try {
      const payload = await this.jwt.verifyAsync<AuthUser & { typ?: string }>(token, {
        secret: JWT_SECRET,
      });
      // refreshToken không được dùng làm accessToken.
      if (payload.typ === 'refresh')
        throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
      request.user = { sub: payload.sub, email: payload.email };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
    }
  }
}
// Access token ngắn (15 phút) + refresh token dài (30 ngày) — guard trên chặn refresh dùng như access.
export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL = '30d';
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}
  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || !(await compare(password, user.passwordHash)))
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    return this.session(user);
  }
  // Đổi refreshToken (còn hạn ≤30 ngày) lấy cặp token mới — access hết hạn thì web tự gọi ngầm.
  async refresh(refreshToken: string) {
    let payload: { sub: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync<{ sub: string; typ?: string }>(refreshToken, {
        secret: JWT_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
    }
    if (payload.typ !== 'refresh') throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user)
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
    return this.session(user);
  }
  async register(token: string, displayName: string, password: string) {
    const invitation = await this.prisma.invitation.findUnique({ where: { token } });
    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date())
      throw new UnauthorizedException('Lời mời không hợp lệ hoặc đã hết hạn.');
    const exists = await this.prisma.user.findUnique({ where: { email: invitation.email } });
    if (exists) throw new ConflictException('Email này đã có tài khoản.');
    const user = await this.prisma.user.create({
      data: {
        email: invitation.email,
        displayName,
        passwordHash: await hash(password, 12),
        preferences: { create: {} },
        memberships: { create: { familyId: invitation.familyId, role: invitation.role } },
      },
    });
    await this.prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: 'ACCEPTED' },
    });
    return this.session(user);
  }
  async assertMember(userId: string, familyId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { familyId_userId: { familyId, userId } },
    });
    if (!membership) throw new ForbiddenException('Bạn không phải thành viên của dòng họ này.');
    return membership;
  }
  async assertRole(userId: string, familyId: string, roles: Role[]) {
    const membership = await this.assertMember(userId, familyId);
    if (!roles.includes(membership.role))
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    return membership;
  }
  private session(user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl?: string | null;
  }) {
    return {
      accessToken: this.jwt.sign(
        { sub: user.id, email: user.email },
        { expiresIn: ACCESS_TOKEN_TTL },
      ),
      refreshToken: this.jwt.sign(
        { sub: user.id, typ: 'refresh' },
        { expiresIn: REFRESH_TOKEN_TTL },
      ),
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl ?? null,
      },
    };
  }
  // Hồ sơ đầy đủ cho web: dòng họ đang tham gia + tuỳ chọn thông báo.
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: { include: { family: { select: { id: true, name: true, slug: true } } } },
        preferences: true,
      },
    });
    if (!user) throw new UnauthorizedException('Phiên đăng nhập không hợp lệ.');
    const { memberships, preferences, ...safe } = user;
    return {
      ...safe,
      // Không trả passwordHash ra ngoài.
      passwordHash: undefined,
      memberships: memberships.map((m) => ({ id: m.id, role: m.role, family: m.family })),
      preferences,
    };
  }
  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }
  async updateMe(userId: string, dto: { displayName: string }) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { displayName: dto.displayName.trim() },
    });
    return this.getMe(userId);
  }
  async updateMyAvatar(userId: string, filename: string, buffer: Buffer) {
    const avatarUrl = await saveToUploads(`user-avatar-${userId}`, filename, buffer);
    await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
    return this.getMe(userId);
  }
  async updatePreferences(
    userId: string,
    dto: { emailEnabled?: boolean; eventReminders?: boolean },
  ) {
    await this.getPreferences(userId); // đảm bảo row tồn tại
    return this.prisma.notificationPreference.update({ where: { userId }, data: dto });
  }
}
