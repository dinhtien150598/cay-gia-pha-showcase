import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthService, AuthUser, CurrentUser, JwtGuard } from '../auth/auth.service';
import {
  CalendarQueryDto,
  CreateChangeRequestDto,
  CreateEventDto,
  CreateFamilyDto,
  CreateInvitationDto,
  CreatePersonDto,
  CreateRelationshipDto,
  ReviewChangeRequestDto,
  RsvpDto,
  SubtreeQueryDto,
  UpdateEventDto,
  UpdatePersonDto,
} from './dto';
import { GenealogyService } from './families.service';
import { SearchService } from './search.service';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateFamilyDto {
  @IsString() @MinLength(1) @MaxLength(200) name!: string;
}
export class UpdateMemberRoleDto {
  @IsEnum(Role) role!: Role;
}
@ApiTags('members')
@UseGuards(JwtGuard)
@Controller('families/:familyId/members')
export class MembersController {
  constructor(
    private readonly service: GenealogyService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.service.listMembers(user.sub, familyId);
  }
  @Patch(':membershipId') async updateRole(
    @Param('familyId') familyId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.updateMemberRole(user, familyId, membershipId, dto.role);
  }
}

@ApiTags('families')
@UseGuards(JwtGuard)
@Controller('families')
export class FamiliesController {
  constructor(
    private readonly service: GenealogyService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@CurrentUser() user: AuthUser) {
    return this.service.listFamilies(user.sub);
  }
  @Post() async create(@CurrentUser() user: AuthUser, @Body() dto: CreateFamilyDto) {
    return this.service.createFamily(user.sub, dto);
  }
  @Patch(':familyId') async updateFamily(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateFamilyDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.updateFamily(user, familyId, dto);
  }
  @Post(':familyId/invitations') async invite(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvitationDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.createInvitation(user, familyId, dto.email, dto.role);
  }
  @Get(':familyId/invitations') async invitations(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.listInvitations(familyId);
  }
  @Post(':familyId/invitations/:id/revoke') async revoke(
    @Param('familyId') familyId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.revokeInvitation(user, familyId, id);
  }
}
@ApiTags('persons')
@UseGuards(JwtGuard)
@Controller('families/:familyId/persons')
export class PersonsController {
  constructor(
    private readonly service: GenealogyService,
    private readonly searchService: SearchService,
    private readonly auth: AuthService,
  ) {}
  @Get('duplicates') duplicates(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.duplicates(user.sub, familyId);
  }
  @Get('search') async search(
    @Param('familyId') familyId: string,
    @Query('q') q: string | undefined,
    @Query('living') living: string | undefined,
    @Query('hasAvatar') hasAvatar: string | undefined,
    @Query('hasBiography') hasBiography: string | undefined,
    @Query('birthFrom') birthFrom: string | undefined,
    @Query('birthTo') birthTo: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    const membership = await this.auth.assertMember(user.sub, familyId);
    return this.searchService.search(familyId, membership.role, {
      q: q || undefined,
      living: living === 'true' ? true : living === 'false' ? false : undefined,
      hasAvatar: hasAvatar === 'true' ? true : hasAvatar === 'false' ? false : undefined,
      hasBiography: hasBiography === 'true' ? true : hasBiography === 'false' ? false : undefined,
      birthFrom: birthFrom || undefined,
      birthTo: birthTo || undefined,
    });
  }
  @Get('similar') similar(
    @Param('familyId') familyId: string,
    @Query('name') name: string,
    @Query('birthDate') birthDate: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.similar(user.sub, familyId, name ?? '', birthDate);
  }
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.service.listPersons(user.sub, familyId);
  }
  @Post() async create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePersonDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.service.createPerson(user, familyId, dto);
  }
  // Ảnh hồ sơ: multipart 'file', chỉ ảnh ≤2MB (validate trong service-level guard dưới).
  @Post(':personId/avatar')
  @UseInterceptors(FileInterceptor('file'))
  async avatar(
    @Param('familyId') familyId: string,
    @Param('personId') personId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    if (!file || !/^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype))
      throw new BadRequestException('File phải là ảnh PNG/JPG/WebP/GIF.');
    if (file.size > 2 * 1024 * 1024) throw new BadRequestException('Ảnh tối đa 2MB.');
    return this.service.setAvatar(user, familyId, personId, file.originalname, file.buffer);
  }
}
@ApiTags('tree')
@UseGuards(JwtGuard)
@Controller('persons')
export class RelationshipsController {
  constructor(
    private readonly service: GenealogyService,
    private readonly auth: AuthService,
  ) {}
  @Get(':id') person(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.getPerson(user.sub, id);
  }
  @Get(':id/subtree') subtree(
    @Param('id') id: string,
    @Query() query: SubtreeQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.subtree(user.sub, id, query.depth ?? 3);
  }
  @Patch(':id') update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdatePersonDto,
  ) {
    return this.service.updatePerson(user, id, dto);
  }
  @Post('/relationships') async relationship(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRelationshipDto,
  ) {
    await this.auth.assertRole(user.sub, dto.familyId, [Role.ADMIN, Role.EDITOR]);
    return this.service.createRelationship(user, dto);
  }
}
@ApiTags('events')
@UseGuards(JwtGuard)
@Controller('families/:familyId/events')
export class EventsController {
  constructor(
    private readonly service: GenealogyService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.service.listEvents(user.sub, familyId);
  }
  @Get('calendar') calendar(
    @Param('familyId') familyId: string,
    @Query() query: CalendarQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.calendar(user.sub, familyId, query.days ?? 60);
  }
  @Post() async create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateEventDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.service.createEvent(user, familyId, dto);
  }
  @Patch(':eventId') async update(
    @Param('familyId') familyId: string,
    @Param('eventId') eventId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateEventDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    return this.service.updateEvent(user, familyId, eventId, dto);
  }
  @Post(':eventId/rsvp') rsvp(
    @Param('eventId') eventId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: RsvpDto,
  ) {
    return this.service.rsvp(user.sub, eventId, dto.status);
  }
}
@ApiTags('change-requests')
@UseGuards(JwtGuard)
@Controller('families/:familyId/change-requests')
export class ChangeRequestsController {
  constructor(
    private readonly service: GenealogyService,
    private readonly auth: AuthService,
  ) {}
  @Get() list(@Param('familyId') familyId: string, @CurrentUser() user: AuthUser) {
    return this.service.listChangeRequests(user.sub, familyId);
  }
  @Post() async create(
    @Param('familyId') familyId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateChangeRequestDto,
  ) {
    await this.auth.assertMember(user.sub, familyId);
    return this.service.createChangeRequest(familyId, user.sub, dto.type, dto.payload);
  }
  @Post(':id/review') async review(
    @Param('familyId') familyId: string,
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: ReviewChangeRequestDto,
  ) {
    await this.auth.assertRole(user.sub, familyId, [Role.ADMIN]);
    return this.service.reviewChangeRequest(id, user.sub, dto.approve, dto.note);
  }
}
