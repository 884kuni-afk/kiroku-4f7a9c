// Screen lock only: it hides the screen, it does not encrypt the stored data.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function derive(code, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}

export async function makePasscode(code) {
  if (!/^\d{4}$/.test(code)) throw new Error('暗証番号は4桁の数字にしてください');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(code, salt) };
}

export const checkPasscode = async (code, saved) => (await derive(code, saved.salt)) === saved.hash;
