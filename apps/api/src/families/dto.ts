import {
  ChangeRequestType,
  CalendarKind,
  EventType,
  RelationshipType,
  Role,
  RsvpStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
export class CreateFamilyDto {
  @IsString() @MinLength(1) @MaxLength(200) name!: string;
  @IsOptional() @IsString() slug?: string;
}
export class CreatePersonDto {
  @IsString() fullName!: string;
  @IsOptional() @IsString() gender?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsDateString() deathDate?: string;
  @IsOptional() @IsString() hometown?: string;
  @IsOptional() @IsString() biography?: string;
  @IsOptional() @IsString() avatarUrl?: string;
  @IsOptional() @IsBoolean() isLiving?: boolean;
}
export class UpdatePersonDto {
  @IsOptional() @IsString() fullName?: string;
  @IsOptional() @IsString() gender?: string;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsDateString() deathDate?: string;
  @IsOptional() @IsString() hometown?: string;
  @IsOptional() @IsString() biography?: string;
  @IsOptional() @IsString() avatarUrl?: string;
  @IsOptional() @IsBoolean() isLiving?: boolean;
}
export class CreateRelationshipDto {
  @IsString() familyId!: string;
  @IsString() fromPersonId!: string;
  @IsString() toPersonId!: string;
  @IsEnum(RelationshipType) type!: RelationshipType;
}
export class CalendarRuleDto {
  @IsEnum(CalendarKind) kind!: CalendarKind;
  @IsInt() @Min(1) @Max(12) month!: number;
  @IsInt() @Min(1) @Max(30) day!: number;
}
export class CreateEventDto {
  @IsString() title!: string;
  @IsEnum(EventType) type!: EventType;
  @IsDateString() startsAt!: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isAnnual?: boolean;
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CalendarRuleDto)
  calendarRule?: CalendarRuleDto;
}
export class UpdateEventDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsEnum(EventType) type?: EventType;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isAnnual?: boolean;
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CalendarRuleDto)
  calendarRule?: CalendarRuleDto;
}
export class CalendarQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(180) days?: number = 60;
}
export class NotificationQueryDto {
  // Chuỗi '1' thay vì Boolean — Type(() => Boolean) biến 'false' thành true (bẫy đã gặp).
  @IsOptional() @IsIn(['1']) unread?: '1';
}
export class SubtreeQueryDto {
  // Gia phả VN thật thường 10–20 đời: cho tới 20, chặn an toàn bằng giới hạn số người trong service.
  @IsOptional() @Type(() => Number) @Min(1) @Max(20) depth?: number = 3;
}
export class CreateInvitationDto {
  @IsString() email!: string;
  @IsEnum(Role) role!: Role;
}
// @IsObject bắt buộc: ValidationPipe whitelist sẽ strip property không có decorator.
export class CreateChangeRequestDto {
  @IsEnum(ChangeRequestType) type!: ChangeRequestType;
  @IsObject() payload!: Record<string, unknown>;
}
export class ReviewChangeRequestDto {
  @IsBoolean() approve!: boolean;
  @IsOptional() @IsString() note?: string;
}
export class RsvpDto {
  @IsEnum(RsvpStatus) status!: RsvpStatus;
}
