import { PrismaClient, SourceType } from '@prisma/client';
import { saveToUploads } from '../../src/libs/uploads';

// Album + tư liệu mẫu để trang /gallery có nội dung ngay.
// Ảnh seed là PNG 2x2 màu sinh tại chỗ — đủ để check grid/cover, thay bằng ảnh thật sau.
function tinyPng(r: number, g: number, b: number): Buffer {
  const ihdr = Buffer.from([0, 0, 0, 2, 0, 0, 2, 8, 2, 0, 0, 0]);
  const idat = Buffer.from([0, r, g, b]);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib(idat)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function zlib(data: Buffer): Buffer {
  // zlib deflate không nén (stored block) — đủ cho file PNG hợp lệ vài byte.
  const header = Buffer.from([0x78, 0x01]);
  const body = Buffer.concat([Buffer.from([0x01]), Buffer.alloc(2), data, Buffer.alloc(2)]);
  body.writeUInt16LE(data.length, 1);
  body.writeUInt16LE(~data.length & 0xffff, 3);
  const adler = Buffer.alloc(4);
  let a = 1;
  let bSum = 0;
  for (const byte of data) {
    a = (a + byte) % 65521;
    bSum = (bSum + a) % 65521;
  }
  adler.writeUInt32BE(((bSum << 16) | a) >>> 0);
  return Buffer.concat([header, body, adler]);
}
function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return ~crc;
}

export async function seedGallery(
  prisma: PrismaClient,
  familyId: string,
  users: { admin: { id: string }; editor: { id: string } },
  persons: Record<string, string>,
) {
  // Album: lễ giỗ + kỷ niệm
  const album1 = await prisma.album.create({
    data: {
      familyId,
      title: 'Lễ giỗ tổ 2025',
      description: 'Cả họ về từ đường, chụp ảnh trước bái đường.',
      createdById: users.admin.id,
    },
  });
  const album2 = await prisma.album.create({
    data: {
      familyId,
      title: 'Kỷ niệm 90 tuổi cụ Minh',
      description: 'Sinh nhật đời thứ 10 tại nhà văn hóa.',
      createdById: users.editor.id,
    },
  });
  for (const [albumId, colors] of [
    [
      album1.id,
      [
        [184, 62, 47],
        [47, 92, 74],
        [197, 148, 60],
      ],
    ],
    [
      album2.id,
      [
        [64, 84, 140],
        [150, 80, 120],
      ],
    ],
  ] as const) {
    let order = 0;
    for (const [r, g, b] of colors) {
      const url = await saveToUploads(`album-${albumId}`, 'seed.png', tinyPng(r, g, b));
      await prisma.albumPhoto.create({ data: { albumId, url, sortOrder: order++ } });
    }
  }
  // Tư liệu
  await prisma.source.createMany({
    data: [
      {
        familyId,
        title: 'Văn khấn cổ của dòng họ',
        sourceType: SourceType.DOCUMENT,
        description: 'Bản chép lại văn khấn giỗ thường niên, do cụ Thận chép tay năm 1920.',
        createdById: users.admin.id,
        personId: persons['p-tro-7k'] ?? null,
      },
      {
        familyId,
        title: 'Truyện kể: cụ Khởi lập làng',
        sourceType: SourceType.OTHER,
        description: 'Câu chuyện truyền miệng về thủy tổ theo quân Nam tiến, chép bởi Hoàng An.',
        createdById: users.editor.id,
        personId: persons['p-tro-khoi'] ?? null,
      },
      {
        familyId,
        title: 'Ảnh chụp gia quyến 1972',
        sourceType: SourceType.PHOTO,
        description: 'Ảnh đen trắng duy nhất còn lại của cả gia đình cụ Minh thời nhỏ.',
        createdById: users.admin.id,
        personId: persons['p-minh'] ?? null,
      },
    ],
  });
  return { albums: 2, photos: 5, sources: 3 };
}
