import fs from 'node:fs/promises';

const readUInt24 = (buffer, offset) => buffer.readUIntBE(offset, 3);

export const validateCatalogImage = async (filePath) => {
  const buffer = await fs.readFile(filePath);
  let type = '';
  let width = 0;
  let height = 0;

  if (buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    type = 'image/png';
    width = buffer.readUInt32BE(16);
    height = buffer.readUInt32BE(20);
  } else if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    type = 'image/webp';
    if (buffer.toString('ascii', 12, 16) === 'VP8X' && buffer.length >= 30) {
      width = 1 + readUInt24(buffer, 24);
      height = 1 + readUInt24(buffer, 27);
    }
  } else if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    type = 'image/jpeg';
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset += 1; continue; }
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        height = buffer.readUInt16BE(offset + 5);
        width = buffer.readUInt16BE(offset + 7);
        break;
      }
      offset += 2 + length;
    }
  }

  const validDimensions = width >= 160 && height >= 160 && width <= 8000 && height <= 8000;
  if (!type || !validDimensions) {
    throw new Error('Catalog image content or dimensions are invalid. Use a real JPEG, PNG, or WEBP image between 160px and 8000px.');
  }
  return { type, width, height };
};
