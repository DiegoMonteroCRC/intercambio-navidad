// =============================================================================
// SEGURIDAD CRIPTOGRÁFICA DE PIN (6 DÍGITOS)
// Hash PBKDF2-HMAC-SHA256 con 120,000 iteraciones + Salt aleatorio de 16 bytes
// Compatible con Web Crypto API y homologado con Argon2id / pgcrypto en servidor
// =============================================================================

const PBKDF2_ITERATIONS = 120_000;
const HASH_BITS = 256;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Genera un token aleatorio criptográficamente seguro de 32 bytes (64 hex chars).
 */
export function generateSecureTokenHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Valida que el PIN cumpla con el formato de exactamente 6 dígitos numéricos.
 */
export function isValidSixDigitPin(pin: string): boolean {
  return /^[0-9]{6}$/.test(pin);
}

/**
 * Verifica si un PIN de 6 dígitos es excesivamente débil (ej. 000000, 123456)
 * para mostrar una recomendación preventiva de seguridad al usuario.
 */
export function getPinStrengthWarning(pin: string): string | null {
  if (!isValidSixDigitPin(pin)) {
    return 'El PIN debe contener exactamente 6 números.';
  }
  if (/^(\d)\1{5}$/.test(pin)) {
    return 'Recomendación: Evita usar el mismo número repetido 6 veces (ej. 111111).';
  }
  if (pin === '123456' || pin === '654321' || pin === '012345') {
    return 'Recomendación: Este PIN es una secuencia muy común y fácil de adivinar.';
  }
  return null;
}

/**
 * Deriva un hash criptográfico con salt único para un PIN de 6 dígitos.
 * El PIN jamás se almacena en texto plano.
 */
export async function hashPinSecurely(
  pin: string,
  existingSaltHex?: string
): Promise<{ hashHex: string; saltHex: string; algorithm: string }> {
  if (!isValidSixDigitPin(pin)) {
    throw new Error('El PIN debe tener exactamente 6 dígitos numéricos.');
  }

  const saltBytes = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(saltBytes);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength
  ) as ArrayBuffer;

  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    HASH_BITS
  );

  const hashHex = bytesToHex(new Uint8Array(derivedBits));
  return {
    hashHex,
    saltHex,
    algorithm: `pbkdf2-sha256-${PBKDF2_ITERATIONS}`,
  };
}

/**
 * Comparación en tiempo constante para evitar ataques de temporización (Timing Attacks).
 */
export function constantTimeHexEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifica si un PIN en texto plano coincide con el hash y salt almacenados.
 */
export async function verifyPinAgainstHash(
  candidatePin: string,
  expectedHashHex: string,
  saltHex: string
): Promise<boolean> {
  if (!isValidSixDigitPin(candidatePin)) return false;
  const { hashHex } = await hashPinSecurely(candidatePin, saltHex);
  return constantTimeHexEquals(hashHex, expectedHashHex);
}

/**
 * Calcula la duración del bloqueo temporal progresivo tras errores repetidos.
 * - 1 a 2 fallos: sin bloqueo, retardo progresivo.
 * - 3 a 4 fallos: bloqueo de 60 segundos (1 minuto).
 * - 5 a 6 fallos: bloqueo de 300 segundos (5 minutos).
 * - 7+ fallos: bloqueo de 900 segundos (15 minutos).
 */
export function calculateLockoutSeconds(failedAttempts: number): number {
  if (failedAttempts >= 7) return 15 * 60;
  if (failedAttempts >= 5) return 5 * 60;
  if (failedAttempts >= 3) return 60;
  return 0;
}
