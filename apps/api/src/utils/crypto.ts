import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

/**
 * Encrypts a plaintext string using AES-256-GCM.
 * Returns formatted string: "iv:authTag:ciphertext" (hex encoded)
 */
export function encrypt(plaintext: string, secretHex: string): string {
  if (!secretHex || secretHex.length < 32) {
    throw new Error('ENCRYPTION_KEY must be a valid hex string of at least 32 bytes.');
  }

  const key = Buffer.from(secretHex.slice(0, 64), 'hex');
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypts an AES-256-GCM formatted string "iv:authTag:ciphertext".
 */
export function decrypt(encryptedText: string, secretHex: string): string {
  if (!secretHex || secretHex.length < 32) {
    throw new Error('ENCRYPTION_KEY must be a valid hex string of at least 32 bytes.');
  }

  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted text format. Expected iv:authTag:ciphertext');
  }

  const [ivHex, authTagHex, ciphertextHex] = parts;
  const key = Buffer.from(secretHex.slice(0, 64), 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
