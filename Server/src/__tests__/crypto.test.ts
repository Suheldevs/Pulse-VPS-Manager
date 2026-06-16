process.env.ENCRYPTION_KEY =
  process.env.ENCRYPTION_KEY ?? '0'.repeat(64);
process.env.DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://x:y@localhost:5432/pulse';

import { encrypt, decrypt } from '../utils/crypto';

describe('crypto', () => {
  it('round-trips a value', () => {
    const secret = 'sup3r-s3cret-pass';
    const enc = encrypt(secret);
    expect(enc).toContain(':');
    expect(enc).not.toContain(secret);
    expect(decrypt(enc)).toBe(secret);
  });

  it('produces a different ciphertext each time (random IV)', () => {
    expect(encrypt('same')).not.toBe(encrypt('same'));
  });
});
