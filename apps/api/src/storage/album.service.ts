import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { removeUpload, saveToUploads } from '../libs/uploads';
import type { AlbumsResponse, CreateAlbumInput } from '@cay-gia-pha/shared';

// Album kỷ niệm: nhóm ảnh theo sự kiện/chủ đề, ảnh lưu uploads/ như avatar.
@Injectable()
export class AlbumService {
  constructor(private readonly prisma: PrismaService) {}
  async list(familyId: string): Promise<AlbumsResponse> {
    const albums = await this.prisma.album.findMany({
      where: { familyId },
      orderBy: { createdAt: 'desc' },
      include: {
        photos: { orderBy: { sortOrder: 'asc' } },
        createdBy: { select: { displayName: true } },
      },
    });
    return albums.map(({ photos, createdBy, ...album }) => ({
      ...album,
      createdAt: album.createdAt.toISOString(),
      coverUrl: photos[0]?.url ?? null,
      photoCount: photos.length,
      createdBy,
    }));
  }
  async create(actor: { sub: string }, familyId: string, dto: CreateAlbumInput) {
    const album = await this.prisma.album.create({
      data: { familyId, title: dto.title, description: dto.description, createdById: actor.sub },
    });
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'ALBUM_CREATED',
        entityType: 'Album',
        entityId: album.id,
        metadata: { title: dto.title },
      },
    });
    return album;
  }
  // Album rỗng vẫn trả đủ shape (photos: []) để web không phải xử lý null.
  async detail(familyId: string, albumId: string) {
    const album = await this.prisma.album.findFirst({
      where: { id: albumId, familyId },
      include: {
        photos: { orderBy: { sortOrder: 'asc' } },
        createdBy: { select: { displayName: true } },
      },
    });
    if (!album) throw new NotFoundException('Không tìm thấy album.');
    const { photos, createdBy, ...rest } = album;
    return {
      ...rest,
      createdAt: rest.createdAt.toISOString(),
      coverUrl: photos[0]?.url ?? null,
      photoCount: photos.length,
      createdBy,
      photos: photos.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    };
  }
  async addPhotos(
    actor: { sub: string },
    familyId: string,
    albumId: string,
    files: Express.Multer.File[],
  ) {
    const album = await this.prisma.album.findFirst({ where: { id: albumId, familyId } });
    if (!album) throw new NotFoundException('Không tìm thấy album.');
    const last = await this.prisma.albumPhoto.findFirst({
      where: { albumId },
      orderBy: { sortOrder: 'desc' },
    });
    let sortOrder = (last?.sortOrder ?? -1) + 1;
    const created = [];
    for (const file of files) {
      const url = await saveToUploads(`album-${albumId}`, file.originalname, file.buffer);
      created.push(
        await this.prisma.albumPhoto.create({ data: { albumId, url, sortOrder: sortOrder++ } }),
      );
    }
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'ALBUM_PHOTOS_ADDED',
        entityType: 'Album',
        entityId: albumId,
        metadata: { count: files.length },
      },
    });
    return created;
  }
  async removePhoto(actor: { sub: string }, familyId: string, albumId: string, photoId: string) {
    const photo = await this.prisma.albumPhoto.findFirst({
      where: { id: photoId, album: { id: albumId, familyId } },
    });
    if (!photo) throw new NotFoundException('Không tìm thấy ảnh.');
    await this.prisma.albumPhoto.delete({ where: { id: photoId } });
    await removeUpload(photo.url);
    return { deleted: photoId };
  }
  async remove(actor: { sub: string }, familyId: string, albumId: string) {
    const album = await this.prisma.album.findFirst({
      where: { id: albumId, familyId },
      include: { photos: true },
    });
    if (!album) throw new NotFoundException('Không tìm thấy album.');
    await this.prisma.album.delete({ where: { id: albumId } }); // photos cascade
    for (const photo of album.photos) await removeUpload(photo.url);
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'ALBUM_DELETED',
        entityType: 'Album',
        entityId: albumId,
        metadata: { title: album.title },
      },
    });
    return { deleted: albumId };
  }
}
