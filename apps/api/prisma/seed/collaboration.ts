import { PrismaClient, ChangeRequestType, Role } from '@prisma/client';

// Lời mời + đề xuất thay đổi mẫu để check UI /members và /requests.
export async function seedCollaboration(
  prisma: PrismaClient,
  familyId: string,
  users: { admin: { id: string }; member: { id: string } },
) {
  await prisma.invitation.createMany({
    data: [
      {
        familyId,
        email: 'nguoi-than-moi@test.dev',
        role: Role.MEMBER,
        token: 'demo-invite-pending-token',
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 604800000),
        invitedById: users.admin.id,
      },
      {
        familyId,
        email: 'da-huy@test.dev',
        role: Role.MEMBER,
        token: 'demo-invite-revoked-token',
        status: 'REVOKED',
        expiresAt: new Date(Date.now() + 604800000),
        invitedById: users.admin.id,
      },
    ],
  });
  await prisma.changeRequest.createMany({
    data: [
      // MEMBER đề xuất thêm con cho Nguyễn Hoàng An — duyệt sẽ tạo người + quan hệ.
      {
        familyId,
        requestedById: users.member.id,
        type: ChangeRequestType.PERSON_CREATE,
        status: 'PENDING',
        payload: {
          fullName: 'Nguyễn Bảo Trân',
          gender: 'FEMALE',
          birthDate: '2024-09-01',
          isLiving: true,
          relationTo: 'p-an',
          relationType: 'PARENT_CHILD',
        },
      },
      // Lịch sử đã duyệt (không áp lại — chỉ để xem trạng thái UI).
      {
        familyId,
        requestedById: users.member.id,
        type: ChangeRequestType.PERSON_CREATE,
        status: 'APPROVED',
        reviewedById: users.admin.id,
        reviewNote: 'Chuẩn, mời cả họ gặp em bé.',
        reviewedAt: new Date(),
        payload: {
          fullName: 'Nguyễn Bảo Nam',
          gender: 'MALE',
          birthDate: '2021-04-20',
          isLiving: true,
        },
      },
    ],
  });
  return { invitations: 2, changeRequests: 2 };
}
