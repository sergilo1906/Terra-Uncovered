/// <reference types="node" />
// Prova el format de la còpia amb AES-GCM real de Node al lloc del pont natiu d'Expo.
import { Buffer } from 'node:buffer';
import { decryptBackup, encryptedHeaderBytes, encryptedSize, encryptBackup, hasEncryptedHeader,
  newRecoveryKey, normalizeRecoveryKey } from '../src/services/backupCipher';

jest.mock('expo-crypto', () => {
  const { createCipheriv, createDecipheriv, randomBytes } = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  const { Buffer } = jest.requireActual<typeof import('node:buffer')>('node:buffer');
  return {
    getRandomBytesAsync: async (size: number) => randomBytes(size),
    AESEncryptionKey: { import: async (hex: string) => Buffer.from(hex, 'hex') },
    AESSealedData: { fromCombined: (data: Uint8Array) => data },
    aesEncryptAsync: async (data: Uint8Array, key: Buffer, { additionalData }: { additionalData: Uint8Array }) => {
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, nonce);
      cipher.setAAD(additionalData);
      const encrypted = Buffer.concat([nonce, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
      return { combined: async () => encrypted };
    },
    aesDecryptAsync: async (data: Uint8Array, key: Buffer, { additionalData }: { additionalData: Uint8Array }) => {
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
      decipher.setAAD(additionalData);
      decipher.setAuthTag(data.subarray(-16));
      return Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]);
    },
  };
});

function reader(bytes: Uint8Array) {
  let offset = 0;
  return { async readBytes(size: number) {
    const block = bytes.subarray(offset, offset + size);
    offset += block.length;
    return block;
  } };
}

function writer() {
  const blocks: Uint8Array[] = [];
  return { writeBytes: async (bytes: Uint8Array) => { blocks.push(bytes); }, bytes: () => Buffer.concat(blocks) };
}

test('encrypts and restores a multiblock snapshot with a distinct 256-bit recovery key', async () => {
  const key = await newRecoveryKey();
  const normalized = normalizeRecoveryKey(key);
  expect(normalized).toHaveLength(64);
  expect(normalizeRecoveryKey(key.toUpperCase().replace(/-/g, ' '))).toBe(normalized);
  expect(await newRecoveryKey()).not.toBe(key);
  expect(normalizeRecoveryKey('short key')).toBeNull();
  const original = Buffer.alloc(700_001, 81);
  original.write('SQLite format 3\0');
  const encrypted = writer();
  await encryptBackup(reader(original), encrypted, original.length, key);
  expect(hasEncryptedHeader(encrypted.bytes())).toBe(true);
  expect(encrypted.bytes()).toHaveLength(encryptedSize(original.length));
  expect(encrypted.bytes().includes('SQLite format 3')).toBe(false);
  const restored = writer();
  await decryptBackup(reader(encrypted.bytes()), restored, encrypted.bytes().length, key);
  expect(restored.bytes().equals(original)).toBe(true);
});

test('rejects a wrong key, altered header or block, truncation, append and reordering', async () => {
  const key = await newRecoveryKey();
  const original = Buffer.alloc(2 * 256 * 1024, 32);
  const sealed = writer();
  await encryptBackup(reader(original), sealed, original.length, key);
  const genuine = sealed.bytes();
  const open = (file: Buffer, recovery = key) => decryptBackup(reader(file), writer(), file.length, recovery);
  await expect(open(genuine, await newRecoveryKey())).rejects.toThrow();
  const header = Buffer.from(genuine);
  header[13] ^= 1;
  await expect(open(header)).rejects.toThrow();
  const future = Buffer.from(genuine);
  future[8] = 99;
  await expect(open(future)).rejects.toThrow('Unsupported encrypted backup');
  const forged = Buffer.from(genuine);
  forged[encryptedHeaderBytes + 128] ^= 1;
  await expect(open(forged)).rejects.toThrow();
  await expect(open(genuine.subarray(0, -1))).rejects.toThrow();
  await expect(open(Buffer.concat([genuine, Buffer.from([0])]))).rejects.toThrow();
  const middle = encryptedHeaderBytes + 256 * 1024 + 28;
  const reordered = Buffer.concat([genuine.subarray(0, encryptedHeaderBytes), genuine.subarray(middle),
    genuine.subarray(encryptedHeaderBytes, middle)]);
  await expect(open(reordered)).rejects.toThrow();
});
