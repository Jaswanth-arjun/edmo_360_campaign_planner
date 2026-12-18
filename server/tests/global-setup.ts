import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Recreates the isolated SQLite test database (server/prisma/test.db) before
 * the suite runs. The development database (dev.db) is never touched.
 */
export default function globalSetup(): void {
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const testDb = path.join(serverRoot, 'prisma', 'test.db');
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    try {
      fs.rmSync(`${testDb}${suffix}`, { force: true });
    } catch {
      // Ignore missing files.
    }
  }
  try {
    execSync('npx prisma db push --force-reset --skip-generate', {
      cwd: serverRoot,
      env: { ...process.env, DATABASE_URL: 'file:./test.db', NODE_ENV: 'test' },
      stdio: 'pipe',
    });
  } catch (error) {
    const output =
      error instanceof Error && 'stdout' in error
        ? String((error as { stdout?: Buffer }).stdout ?? '')
        : '';
    console.error('Failed to prepare the test database:\n', output, error);
    throw error;
  }
}
