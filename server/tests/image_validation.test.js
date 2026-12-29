import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, afterEach } from 'vitest';
import { validateCatalogImage } from '../src/utils/imageValidation.js';

const temporaryFiles = [];

afterEach(async () => {
  await Promise.all(temporaryFiles.splice(0).map((filePath) => fs.rm(filePath, { force: true, recursive: true })));
});

describe('catalog image validation', () => {
  it('accepts a PNG with a valid signature and safe dimensions', async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'adhar-image-'));
    const filePath = path.join(directory, 'catalog.png');
    const header = Buffer.alloc(24);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(header, 0);
    header.writeUInt32BE(160, 16);
    header.writeUInt32BE(160, 20);
    await fs.writeFile(filePath, header);
    temporaryFiles.push(directory);

    await expect(validateCatalogImage(filePath)).resolves.toMatchObject({ type: 'image/png', width: 160, height: 160 });
  });

  it('rejects files that only claim to be images', async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'adhar-image-'));
    const filePath = path.join(directory, 'not-an-image.png');
    await fs.writeFile(filePath, 'not an image');
    temporaryFiles.push(directory);

    await expect(validateCatalogImage(filePath)).rejects.toThrow('Catalog image content or dimensions are invalid');
  });
});
