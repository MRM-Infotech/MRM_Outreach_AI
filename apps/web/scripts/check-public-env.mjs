import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_PATTERNS = [/SECRET/i, /KEY/i, /TOKEN/i, /PASSWORD/i];

// Explicit allow-list ONLY for public client-side CAPTCHA site keys
const ALLOWED_PUBLIC_KEY_NAMES = new Set([
  'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
  'NEXT_PUBLIC_HCAPTCHA_SITE_KEY',
]);

const REQUIRED_PROD_BUSINESS_VARS = [
  'NEXT_PUBLIC_BUSINESS_NAME',
  'NEXT_PUBLIC_BUSINESS_ADDRESS',
  'NEXT_PUBLIC_CONTACT_EMAIL',
];

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const name = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    out[name] = val;
  }
  return out;
}

const webDir = path.resolve(
  process.cwd(),
  fs.existsSync('apps/web/package.json') ? 'apps/web' : '.',
);
const fileVars = {
  ...parseEnvFile(path.join(webDir, '.env')),
  ...parseEnvFile(path.join(webDir, '.env.local')),
  ...parseEnvFile(path.join(webDir, '.env.production')),
};

const allEnv = { ...fileVars, ...process.env };
const violations = [];
const isProd = process.env.NODE_ENV === 'production';

// 1. Block any NEXT_PUBLIC_* variable with secret-like name (except allow-listed CAPTCHA site keys)
for (const key of Object.keys(allEnv)) {
  if (!key.startsWith('NEXT_PUBLIC_')) continue;
  if (ALLOWED_PUBLIC_KEY_NAMES.has(key)) continue;
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(key)) {
      violations.push(
        `Forbidden public env variable name "${key}" (matches ${pattern}). Never expose secrets in NEXT_PUBLIC_* variables.`,
      );
      break;
    }
  }
}

// 2. Validate NEXT_PUBLIC_API_URL
const apiUrl = allEnv.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
try {
  const parsed = new URL(apiUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    violations.push('NEXT_PUBLIC_API_URL must use http:// or https:// protocol.');
  }
} catch {
  violations.push('NEXT_PUBLIC_API_URL is not a valid URL.');
}

// 3. Production build MUST FAIL if MSW mocks are enabled
if (isProd && allEnv.NEXT_PUBLIC_USE_MOCKS === 'true') {
  violations.push(
    'NEXT_PUBLIC_USE_MOCKS="true" is strictly forbidden in production builds. Unset or set to "false".',
  );
}

// 4. Production build MUST FAIL if placeholder values are explicitly set; warn if optional business details are unset
if (isProd) {
  for (const reqKey of REQUIRED_PROD_BUSINESS_VARS) {
    const val = (allEnv[reqKey] || '').trim();
    if (!val) {
      console.warn(`[ENV_CHECK_WARN] ${reqKey} is unset; safe default will be used.`);
    } else if (/placeholder|example|todo|replace-with/i.test(val)) {
      violations.push(
        `${reqKey} must not use a placeholder value in production builds.`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error('[ENV_CHECK_FAILED] Frontend public environment validation failed:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log('[ENV_CHECK_OK] NEXT_PUBLIC_* environment variables validated safely.');
