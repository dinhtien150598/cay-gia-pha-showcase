import { PrismaClient } from '@prisma/client';

// Nhật ký mẫu để trang /history có dữ liệu ngay (các thao tác thật từ UI sẽ tự ghi thêm).
export async function seedAudit(
  prisma: PrismaClient,
  familyId: string,
  users: { admin: { id: string }; editor: { id: string } },
) {
  const base = { familyId, createdAt: new Date() };
  await prisma.auditLog.createMany({
    data: [
      {
        ...base,
        actorId: users.admin.id,
        action: 'PERSON_CREATED',
        entityType: 'Person',
        entityId: 'p-tro-1',
        metadata: { fullName: 'Nguyễn Văn Tổ' },
        createdAt: new Date(Date.now() - 86_400_000 * 7),
      },
      {
        ...base,
        actorId: users.admin.id,
        action: 'RELATIONSHIP_CREATED',
        entityType: 'Relationship',
        entityId: 'p-tro-1→p-minh',
        metadata: { type: 'PARENT_CHILD' },
        createdAt: new Date(Date.now() - 86_400_000 * 6),
      },
      {
        ...base,
        actorId: users.admin.id,
        action: 'EVENT_CREATED',
        entityType: 'Event',
        entityId: 'giỗ ÂL 9/9',
        metadata: { title: 'Giỗ cụ Nguyễn Văn Tổ' },
        createdAt: new Date(Date.now() - 86_400_000 * 5),
      },
      {
        ...base,
        actorId: users.admin.id,
        action: 'INVITATION_CREATED',
        entityType: 'Invitation',
        entityId: 'nguoi-than-moi@test.dev',
        metadata: { email: 'nguoi-than-moi@test.dev' },
        createdAt: new Date(Date.now() - 86_400_000 * 2),
      },
      {
        ...base,
        actorId: users.editor.id,
        action: 'PERSON_UPDATED',
        entityType: 'Person',
        entityId: 'p-minh',
        metadata: { fullName: 'Nguyễn Văn Minh' },
        createdAt: new Date(Date.now() - 86_400_000),
      },
      {
        ...base,
        actorId: users.admin.id,
        action: 'CHANGE_REQUESTED',
        entityType: 'ChangeRequest',
        entityId: 'Nguyễn Bảo Trân',
        metadata: { type: 'PERSON_CREATE' },
        createdAt: new Date(Date.now() - 3600_000 * 5),
      },
    ],
  });
  return { entries: 6 };
}
