import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
// Free hosting (e.g. Render's free plan) has no permanent disk, so saved connections vanish on every restart.
// The service hands the signed-in Studio an encrypted copy of its connections (a "vault"). The browser keeps it
// and sends it back after a restart. Only this service's secret can open it, and a changed vault is rejected.
/** @param {string} secret @param {string[]} providers */
export function createVault(secret, providers) {
  const key = createHash('sha256').update(`studio-session-vault:${secret}`).digest();
  return {
    enabled: !!secret,
    /** @param {Record<string, any>} sessions */
    seal(sessions) {
      if (!secret || !Object.values(sessions).some(session => session?.connected)) return undefined;
      const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([cipher.update(JSON.stringify({ v: 1, sessions }), 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
    },
    /** @param {unknown} vault @returns {Record<string, any> | null} */
    open(vault) {
      if (!secret || typeof vault !== 'string' || vault.length < 40 || vault.length > 200000) return null;
      try {
        const raw = Buffer.from(vault, 'base64url');
        const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
        decipher.setAuthTag(raw.subarray(12, 28));
        const data = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
        if (data?.v !== 1 || !data.sessions || typeof data.sessions !== 'object') return null;
        return Object.fromEntries(Object.entries(data.sessions).filter(([id, session]) => providers.includes(id) && session && typeof session === 'object'));
      } catch { return null; }
    },
  };
}
