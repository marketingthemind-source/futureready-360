// Authentication primitives using the Web Crypto API (works in Node 20+ and browsers).
const enc = new TextEncoder();
const subtle = globalThis.crypto.subtle;

export const toHex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array(h.match(/../g)!.map(x => parseInt(x, 16)));
export const randomHex = (n = 32) => toHex(globalThis.crypto.getRandomValues(new Uint8Array(n)));

const ITER = 120_000;
export async function hashPassword(pw: string, iterations = ITER): Promise<string> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const key = await subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2$${iterations}$${toHex(salt)}$${toHex(bits)}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, it, salt, hash] = stored.split('$');
  if (alg !== 'pbkdf2') return false;
  const key = await subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: +it }, key, 256);
  const a = toHex(bits);
  let diff = a.length ^ hash.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}
export async function sha256(s: string) { return toHex(await subtle.digest('SHA-256', enc.encode(s))); }

// ---- TOTP (RFC 6238) for multi-factor authentication ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function randomBase32(len = 32) {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(len));
  return Array.from(b).map(x => B32[x % 32]).join('');
}
function base32Decode(s: string) {
  let bits = '';
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}
export async function totp(secret: string, t = Date.now(), step = 30) {
  const counter = Math.floor(t / 1000 / step);
  const buf = new ArrayBuffer(8); const v = new DataView(buf);
  v.setUint32(0, Math.floor(counter / 2 ** 32)); v.setUint32(4, counter >>> 0);
  const key = await subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await subtle.sign('HMAC', key, buf));
  const o = h[h.length - 1] & 15;
  const code = ((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1_000_000;
  return String(code).padStart(6, '0');
}
export async function verifyTotp(secret: string, code: string) {
  const now = Date.now();
  for (const d of [-30_000, 0, 30_000]) if (await totp(secret, now + d) === code.trim()) return true;
  return false;
}
