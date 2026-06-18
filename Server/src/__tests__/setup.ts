/* Provide env vars before config/env.ts validates them (it calls process.exit on failure). */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://test:test@localhost:5432/pulse_test';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY ?? '0'.repeat(64);
process.env.SOCKET_CORS_ORIGIN = '*';
process.env.PORT = '4099';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-0123456789';
