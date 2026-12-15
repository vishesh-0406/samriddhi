import crypto from "crypto";

const CRYPTO_SECRET =
  process.env.SAMRIDDHI_CRYPTO_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "samriddhi-dev-fallback-secret-change-in-prod";

/**
 * Hash a 4-digit App Lock PIN using scrypt + random 16-byte salt.
 * Format: "<saltHex>:<derivedKeyHex>"
 */
export function hashPin(pin: string): string {
  if (!/^\d{4}$/.test(pin)) {
    throw new Error("PIN must be exactly 4 digits.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string): boolean {
  if (!/^\d{4}$/.test(pin) || !storedHash.includes(":")) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(pin, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

/**
 * Generate a cryptographically random 6-digit numeric OTP.
 */
export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * HMAC-SHA256 hash of a 6-digit OTP bound to requester + target + salt.
 */
export function hashOtp(otp: string, salt: string): string {
  return crypto
    .createHmac("sha256", CRYPTO_SECRET)
    .update(`${salt}:${otp}`)
    .digest("hex");
}

export function verifyOtpHash(otp: string, salt: string, storedHex: string): boolean {
  if (!/^\d{6}$/.test(otp)) return false;
  const candidate = Buffer.from(hashOtp(otp, salt), "hex");
  const expected = Buffer.from(storedHex, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function generateFamilyJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return `SAM-${code}`;
}
