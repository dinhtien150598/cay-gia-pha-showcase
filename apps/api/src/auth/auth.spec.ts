import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';

// Prisma/JWT giả — test logic phân quyền, không cần DB.
const prismaStub = {
  membership: {
    findUnique: async ({
      where,
    }: {
      where: { familyId_userId: { familyId: string; userId: string } };
    }) =>
      where.familyId_userId.userId === 'admin'
        ? { id: 'm1', role: 'ADMIN', familyId: where.familyId_userId.familyId, userId: 'admin' }
        : null,
  },
  user: { findUnique: async () => null },
} as never;
const jwtStub = {
  sign: () => 'token',
  verifyAsync: async () => ({ sub: 'admin', email: 'a@b.c' }),
} as never;
const service = new AuthService(prismaStub, jwtStub);

describe('AuthService.assertRole', () => {
  it('cho qua khi đúng vai trò', async () => {
    await expect(service.assertRole('admin', 'f1', ['ADMIN'])).resolves.toMatchObject({
      role: 'ADMIN',
    });
  });
  it('chặn khi không phải thành viên', async () => {
    await expect(service.assertRole('nguoi-la', 'f1', ['ADMIN'])).rejects.toThrow(
      ForbiddenException,
    );
  });
  it('chặn khi vai trò không đủ', async () => {
    await expect(service.assertRole('admin', 'f1', ['EDITOR'])).rejects.toThrow(ForbiddenException);
  });
});
describe('AuthService.login', () => {
  it('sai email hoặc mật khẩu thì chặn', async () => {
    await expect(service.login('khongco@email.dev', 'x')).rejects.toThrow(UnauthorizedException);
  });
});
