// Hợp đồng wire-format dùng chung API ↔ web (nguồn duy nhất về type).
// Ngày tháng là ISO string như khi đi qua JSON. Enum là string-literal union
// khớp với Prisma enum (Prisma 6 sinh type = union nên 2 bên gán cho nhau được).

// ===== Enums =====
export type Role = 'ADMIN' | 'EDITOR' | 'MEMBER';
export type RelationshipType = 'PARENT_CHILD' | 'SPOUSE';
export type EventType = 'BIRTHDAY' | 'DEATH_ANNIVERSARY' | 'FAMILY_GATHERING' | 'OTHER';
export type RsvpStatus = 'GOING' | 'DECLINED' | 'MAYBE';
export type CalendarKind = 'SOLAR' | 'LUNAR';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
export type ChangeRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ChangeRequestType = 'PERSON_CREATE' | 'PERSON_UPDATE' | 'RELATIONSHIP_CREATE';
export type NotificationChannel = 'IN_APP' | 'EMAIL';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

// ===== Dòng họ & thành viên =====
export type Family = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
};
/** GET /families — chỉ trả family user thuộc về, kèm vai trò của chính user. */
export type FamilyWithRole = Family & { myRole: Role };
export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
};
/** POST /auth/login | /auth/register | /auth/refresh — refreshToken sống 30 ngày, dùng lấy accessToken mới. */
export type AuthResponse = { accessToken: string; refreshToken: string; user: SessionUser };
export type Membership = {
  id: string;
  role: Role;
  user: Pick<SessionUser, 'id' | 'email' | 'displayName'>;
};
/** GET /families/:familyId/members */
export type MembersResponse = Membership[];
/** GET /auth/me */
export type MeResponse = SessionUser & {
  memberships: { id: string; role: Role; family: { id: string; name: string; slug: string } }[];
  preferences: NotificationPreference | null;
};
/** PATCH /auth/me — đổi tên hiển thị. */
export type UpdateMeInput = { displayName: string };
export type NotificationPreference = {
  id: string;
  userId: string;
  emailEnabled: boolean;
  eventReminders: boolean;
};

// ===== Người =====
export type Person = {
  id: string;
  familyId: string;
  fullName: string;
  gender: string | null;
  birthDate: string | null;
  deathDate: string | null;
  hometown: string | null;
  biography: string | null;
  avatarUrl: string | null;
  isLiving: boolean;
  createdAt: string;
  updatedAt: string;
};
export type Relationship = {
  id: string;
  familyId: string;
  fromPersonId: string;
  toPersonId: string;
  type: RelationshipType;
  createdAt: string;
};
/** GET /persons/:id */
export type PersonDetail = Person & {
  relationshipsFrom: { id: string; type: RelationshipType; toPerson: Person }[];
  relationshipsTo: { id: string; type: RelationshipType; fromPerson: Person }[];
};
/** POST /families/:familyId/persons — trường ngày gửi 'YYYY-MM-DD'. */
export type CreatePersonInput = {
  fullName: string;
  gender?: string;
  birthDate?: string;
  deathDate?: string;
  hometown?: string;
  biography?: string;
  isLiving?: boolean;
};
export type UpdatePersonInput = Partial<CreatePersonInput>;
export type CreateRelationshipInput = {
  familyId: string;
  fromPersonId: string;
  toPersonId: string;
  type: RelationshipType;
};

// ===== Cây =====
/** GET /persons/:id/subtree — truncated=true khi dừng vì vượt giới hạn số người (KHÔNG phải hết cây). */
export type SubtreeResponse = {
  rootId: string;
  persons: Person[];
  relationships: Relationship[];
  truncated: boolean;
};

// ===== Sự kiện =====
export type Event = {
  id: string;
  familyId: string;
  title: string;
  type: EventType;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  description: string | null;
  isAnnual: boolean;
};
export type EventWithRule = Event & { calendarRule: CalendarRule | null };

// ===== Nhật ký thay đổi =====
/** GET /families/:familyId/audit-log — pagination theo cursor (id của item cuối). */
export type AuditLogItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: { id: string; displayName: string } | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
};
export type AuditLogResponse = { items: AuditLogItem[]; nextCursor: string | null };
export type AuditLogQuery = { take?: number; cursor?: string; entityType?: string };

// ===== Backup / xuất dữ liệu =====
/** GET /families/:familyId/export (ADMIN) — file JSON đính kèm. */
export type FamilyExport = {
  exportedAt: string;
  family: { name: string; slug: string };
  counts: { persons: number; relationships: number; events: number };
  persons: Person[];
  relationships: Relationship[];
  events: EventWithRule[];
};

// ===== Lưu trữ: nguồn tư liệu =====
export type SourceType = 'DOCUMENT' | 'PHOTO' | 'OTHER';
export type Source = {
  id: string;
  familyId: string;
  title: string;
  description: string | null;
  sourceType: SourceType;
  fileUrl: string | null;
  personId: string | null;
  person?: { id: string; fullName: string } | null;
  createdBy: { displayName: string };
  createdAt: string;
};
/** POST /families/:familyId/sources — file đính kèm (nếu có) qua POST …/sources/:id/file sau. */
export type CreateSourceInput = {
  title: string;
  description?: string;
  sourceType: SourceType;
  personId?: string;
};

// ===== Lưu trữ: album kỷ niệm =====
export type AlbumPhoto = {
  id: string;
  albumId: string;
  url: string;
  caption: string | null;
  sortOrder: number;
};
export type Album = {
  id: string;
  familyId: string;
  title: string;
  description: string | null;
  coverUrl: string | null;
  photoCount: number;
  createdBy: { displayName: string };
  createdAt: string;
};
/** GET /families/:familyId/albums */
export type AlbumsResponse = Album[];
export type AlbumDetail = Album & { photos: AlbumPhoto[] };
export type CreateAlbumInput = { title: string; description?: string };

// ===== Giai đoạn 3 =====
/** GET /families/:familyId/persons/search — tìm kiếm nâng cao bỏ dấu. */
export type PersonSearchFilters = {
  q?: string;
  living?: boolean;
  hasAvatar?: boolean;
  hasBiography?: boolean;
  birthFrom?: string;
  birthTo?: string;
};
/** GET /families/:familyId/persons/duplicates — nhóm người nghi trùng (tên giống hệt hoặc cùng năm sinh + tên lệch ≤2). */
export type DuplicatesResponse = { groups: Person[][] };
/** GET /notifications/push-key */
export type PushPublicKeyResponse = { publicKey: string | null };
/** POST /notifications/push/subscribe — payload PushSubscription.toJSON() của trình duyệt. */
export type PushSubscriptionInput = { endpoint: string; keys: { p256dh: string; auth: string } };

// ===== Nhập CSV =====
export type ImportSkippedRow = { line: number; reason: string };
/** POST /families/:familyId/import (CSV người) — multipart 'file'. */
export type ImportReport = {
  totalRows: number;
  created: number;
  skipped: ImportSkippedRow[];
};
/** Dòng CSV chuẩn để nhập người — header bắt buộc có `fullName`. */
export type PersonCsvRow = CreatePersonInput;

// ===== Lịch =====
export type CalendarRule = {
  id: string;
  eventId: string;
  kind: CalendarKind;
  month: number;
  day: number;
  timezone: string;
};
export type Occurrence = {
  /** Dedupe key: `${kind}:${sourceId}:${yyyy-mm-dd}` */
  key: string;
  kind: 'EVENT' | 'BIRTHDAY' | 'DEATH_ANNIVERSARY';
  eventId?: string;
  personId?: string;
  title: string;
  date: string;
  lunarLabel?: string;
};
/** GET /families/:familyId/events/calendar */
export type CalendarResponse = { occurrences: Occurrence[]; myRsvp: Record<string, RsvpStatus> };
export type EventParticipant = { id: string; eventId: string; userId: string; status: RsvpStatus };

// ===== Lời mời =====
export type Invitation = {
  id: string;
  familyId: string;
  email: string;
  role: Role;
  status: InvitationStatus;
  invitedBy: { displayName: string };
  createdAt: string;
};
/** POST /families/:familyId/invitations */
export type CreateInvitationInput = { email: string; role: Role };
export type InvitationWithMeta = Invitation & { token?: string; emailSent?: boolean };

// ===== Đề xuất thay đổi =====
export type ChangeRequest = {
  id: string;
  familyId: string;
  type: ChangeRequestType;
  payload: Record<string, unknown>;
  status: ChangeRequestStatus;
  requestedBy: { displayName: string };
  createdAt: string;
  reviewNote: string | null;
};
/** MEMBER gửi — PERSON_CREATE kèm relationTo/relationType để duyệt xong nối quan hệ. */
export type PersonCreateChangePayload = CreatePersonInput & {
  relationTo?: string;
  relationType?: RelationshipType;
};
export type PersonUpdateChangePayload = UpdatePersonInput & { personId: string };
export type RelationshipCreateChangePayload = Omit<CreateRelationshipInput, 'familyId'>;
export type ReviewChangeRequestInput = { approve: boolean; note?: string };

// ===== Thông báo =====
export type NotificationItem = {
  id: string;
  familyId: string;
  title: string;
  body: string;
  channel: NotificationChannel;
  readAt: string | null;
  createdAt: string;
};
/** GET /notifications */
export type NotificationsResponse = { items: NotificationItem[]; unreadCount: number };

// ===== Lỗi chuẩn của API =====
export type ApiErrorBody = { statusCode: number; message: string | string[] };
