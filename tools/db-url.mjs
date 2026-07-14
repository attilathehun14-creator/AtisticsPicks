// Resolve the Postgres connection string for ops/test scripts WITHOUT ever
// committing a plaintext credential.
//
// The secret lives ENCRYPTED in .env.ops (committed, safe). dotenvx decrypts it
// at runtime using the private key from:
//   - .env.keys (gitignored, local dev), or
//   - the DOTENV_PRIVATE_KEY_OPS env var (servers/CI).
// An already-set DATABASE_URL / SUPABASE_DB_URL env var still wins (explicit
// override). Throws with a clear message if nothing resolves.
import dotenvx from '@dotenvx/dotenvx';

// Decrypt .env.ops into process.env. Does NOT override vars already set in the
// shell. quiet: no banner; ignore missing file so a bare `DATABASE_URL=... node`
// run still works without .env.ops present.
dotenvx.config({ path: '.env.ops', quiet: true, ignore: ['MISSING_ENV_FILE'] });

export function getDbUrl() {
  const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL çözülemedi. Yerelde .env.keys gerekli, sunucuda DOTENV_PRIVATE_KEY_OPS env ' +
      'ver; ya da DATABASE_URL=... node tools/<script>.mjs ile çalıştır.'
    );
  }
  return url;
}
