// Xifra fitxers grans en blocs autenticats amb la implementació AES-GCM nativa d'Expo.
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytesAsync } from 'expo-crypto';

const magic = 'TERRAENC';
const version = 1;
export const encryptedHeaderBytes = 29;
const chunkBytes = 256 * 1024;
const sealedOverhead = 12 + 16;
export const maximumBackupBytes = 1024 * 1024 * 1024;

type Reader = { readBytes(size: number): Promise<Uint8Array> };
type Writer = { writeBytes(bytes: Uint8Array): Promise<void> };

export function hasEncryptedHeader(bytes: Uint8Array) {
  return bytes.length >= magic.length && [...magic].every((letter, index) => bytes[index] === letter.charCodeAt(0));
}

export function normalizeRecoveryKey(value: string) {
  const hex = value.replace(/[\s-]/g, '').toLowerCase();
  return /^[a-f0-9]{64}$/.test(hex) ? hex : null;
}

export function encryptedSize(size: number) {
  if (!Number.isInteger(size) || size < 1 || size > maximumBackupBytes) throw new Error('Invalid backup size.');
  return encryptedHeaderBytes + size + Math.ceil(size / chunkBytes) * sealedOverhead;
}

export function encryptedPayloadSize(header: Uint8Array, fileSize: number) {
  if (header.length !== encryptedHeaderBytes || !hasEncryptedHeader(header) || header[8] !== version) {
    throw new Error('Unsupported encrypted backup.');
  }
  const size = new DataView(header.buffer, header.byteOffset, header.byteLength).getUint32(9);
  if (fileSize !== encryptedSize(size)) throw new Error('Invalid encrypted backup length.');
  return size;
}

export async function newRecoveryKey() {
  const random = await getRandomBytesAsync(32);
  return Array.from(random, (byte) => byte.toString(16).padStart(2, '0')).join('').match(/.{8}/g)!.join('-');
}

async function loadKey(recoveryKey: string) {
  const hex = normalizeRecoveryKey(recoveryKey);
  if (!hex) throw new Error('Invalid recovery key.');
  return AESEncryptionKey.import(hex, 'hex');
}

// La capçalera i la posició queden autenticades. No es poden reordenar, truncar o intercanviar blocs.
function blockContext(header: Uint8Array, index: number) {
  const context = new Uint8Array(header.length + 4);
  context.set(header);
  new DataView(context.buffer).setUint32(header.length, index);
  return context;
}

export async function encryptBackup(input: Reader, output: Writer, size: number, recoveryKey: string) {
  encryptedSize(size);
  const key = await loadKey(recoveryKey);
  const header = new Uint8Array(encryptedHeaderBytes);
  header.set(Array.from(magic, (letter) => letter.charCodeAt(0)));
  header[8] = version;
  new DataView(header.buffer).setUint32(9, size);
  header.set(await getRandomBytesAsync(16), 13);
  await output.writeBytes(header);
  for (let remaining = size, index = 0; remaining > 0; remaining -= chunkBytes, index++) {
    const length = Math.min(remaining, chunkBytes);
    const plaintext = await input.readBytes(length);
    if (plaintext.length !== length) throw new Error('Incomplete snapshot.');
    const block = await aesEncryptAsync(plaintext, key, { nonce: { length: 12 }, tagLength: 16,
      additionalData: blockContext(header, index) });
    const combined = await block.combined();
    if (combined.length !== length + sealedOverhead) throw new Error('Unexpected AES-GCM block length.');
    await output.writeBytes(combined);
  }
}

export async function decryptBackup(input: Reader, output: Writer, fileSize: number, recoveryKey: string) {
  const header = await input.readBytes(encryptedHeaderBytes);
  const size = encryptedPayloadSize(header, fileSize);
  const key = await loadKey(recoveryKey);
  for (let remaining = size, index = 0; remaining > 0; remaining -= chunkBytes, index++) {
    const length = Math.min(remaining, chunkBytes) + sealedOverhead;
    const bytes = await input.readBytes(length);
    if (bytes.length !== length) throw new Error('Incomplete encrypted backup.');
    const block = AESSealedData.fromCombined(bytes);
    await output.writeBytes(await aesDecryptAsync(block, key, { additionalData: blockContext(header, index) }));
  }
  if ((await input.readBytes(1)).length) throw new Error('Unexpected trailing backup data.');
}
