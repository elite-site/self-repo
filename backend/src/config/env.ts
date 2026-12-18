import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from backend/.env unless explicitly skipped (e.g. in test/verification scripts)
if (!process.env.SKIP_DOTENV) {
  dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || path.resolve(__dirname, '../../.env') });
}

function readEnv(name: string): string | undefined {
  return process.env[name];
}

export function getNodeEnv(): string {
  return readEnv('NODE_ENV') || 'development';
}

export function isProductionEnv(): boolean {
  return env.NODE_ENV === 'production' || getNodeEnv() === 'production';
}

export function isDevelopmentEnv(): boolean {
  return env.NODE_ENV === 'development' || getNodeEnv() === 'development';
}

export function isTestEnv(): boolean {
  return env.NODE_ENV === 'test' || isVitestEnv();
}

export function isVitestEnv(): boolean {
  return readEnv('VITEST') === 'true';
}

export function getDbConnectionLimit(): string {
  return readEnv('DB_CONNECTION_LIMIT') || '5';
}

export function getMaxVideoSizeHardCapMb(): number {
  const configured = parseInt(readEnv('MAX_VIDEO_SIZE_HARD_CAP_MB') || '', 10);
  return Number.isFinite(configured) && configured > 0 ? configured : 100;
}

export function isAutoMigratePending(): boolean {
  return readEnv('AUTO_MIGRATE_PENDING') === 'true';
}

const nodeEnv = getNodeEnv();

// Secrets that must be explicitly overridden (not missing, not the dev fallback) in production
const PROD_VALUE_CHECKS = [
  { name: 'DATABASE_URL', value: process.env.DATABASE_URL, fallback: 'postgresql://postgres:postgres@localhost:5432/photoclub?schema=public' },
  { name: 'JWT_SECRET', value: process.env.JWT_SECRET, fallback: 'dev_secret_photoclub_change_in_production' },
  { name: 'STUDENT_JWT_SECRET', value: process.env.STUDENT_JWT_SECRET, fallback: 'student_jwt_secret_change_in_production' },
  { name: 'ADMIN_DEFAULT_PASSWORD', value: process.env.ADMIN_DEFAULT_PASSWORD, fallback: 'AdminPassword123!' },
];

export const env = {
  PORT: parseInt(process.env.PORT || '5001', 10),
  NODE_ENV: nodeEnv,
  DATABASE_URL_RAW: readEnv('DATABASE_URL') || '',
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/photoclub?schema=public',
  DIRECT_URL: process.env.DIRECT_URL || process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/photoclub?schema=public',
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_photoclub_change_in_production',
  ADMIN_SESSION_COOKIE_NAME: process.env.ADMIN_SESSION_COOKIE_NAME || 'pc_admin_session',
  STUDENT_JWT_SECRET: process.env.STUDENT_JWT_SECRET || process.env.JWT_SECRET || 'student_jwt_secret_change_in_production',

  // Google Drive OAuth 2.0 (Primary)
  GOOGLE_OAUTH_CLIENT_ID: process.env.GOOGLE_OAUTH_CLIENT_ID || '',
  GOOGLE_OAUTH_CLIENT_SECRET: process.env.GOOGLE_OAUTH_CLIENT_SECRET || '',
  GOOGLE_OAUTH_REFRESH_TOKEN: process.env.GOOGLE_OAUTH_REFRESH_TOKEN || '',

  // Google Drive Service Account (Legacy/Fallback)
  GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || '',

  // Email (Brevo HTTP API / SMTP / Resend)
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  RESEND_FROM: process.env.RESEND_FROM || '',
  EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS || 'Self Introduction <elite@sasi.ac.in>',
  BREVO_API_KEY:
    process.env.BREVO_API_KEY ||
    (process.env.SMTP_PASS?.startsWith('xkeysib-') ? process.env.SMTP_PASS : ''),
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM:
    process.env.MAIL_FROM ||
    process.env.EMAIL_FROM_ADDRESS ||
    'Self Introduction <elite@sasi.ac.in>',
  MAIL_RATE_PER_MINUTE: parseInt(process.env.MAIL_RATE_PER_MINUTE || '30', 10),

  // Google Workspace SSO (student login)
  GOOGLE_SSO_CLIENT_ID: process.env.GOOGLE_SSO_CLIENT_ID || '',
  GOOGLE_SSO_CLIENT_SECRET: process.env.GOOGLE_SSO_CLIENT_SECRET || '',
  GOOGLE_SSO_REDIRECT_URI: process.env.GOOGLE_SSO_REDIRECT_URI || 'http://localhost:5001/api/student/google/callback',
  GOOGLE_SSO_HD: process.env.GOOGLE_SSO_HD || 'sasi.ac.in',
  STUDENT_APP_LOGIN_URL: process.env.STUDENT_APP_LOGIN_URL || 'http://localhost:5173/login',

  // Size Limits (25 MB strictly for videos)
  MAX_IMAGE_SIZE_MB: parseInt(process.env.MAX_IMAGE_SIZE_MB || '10', 10),
  MAX_AUDIO_SIZE_MB: parseInt(process.env.MAX_AUDIO_SIZE_MB || '10', 10),
  MAX_VIDEO_SIZE_MB: parseInt(process.env.MAX_VIDEO_SIZE_MB || '25', 10),

  // CORS - parse comma-separated list of allowed origins or single origin safely
  ALLOWED_ORIGINS: (() => {
    const raw = process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN || '';
    const defaults = [
      'https://self-repo.onrender.com',
      'https://itassociation.vercel.app',
      'https://self-e.netlify.app',
      'https://elitephotoit.netlify.app',
      'https://self-repo.vercel.app',
      'https://self-intro-portal.vercel.app',
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:5000',
      'http://localhost:5174',
      'http://localhost:5175',
      'http://localhost:5176',
      'http://localhost:5177',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5000',
    ];

    const set = new Set<string>();
    for (const d of defaults) {
      set.add(d.trim().replace(/\/$/, ''));
    }
    if (raw) {
      for (const item of raw.split(',')) {
        const trimmed = item.trim().replace(/\/$/, '');
        if (trimmed) set.add(trimmed);
      }
    }
    return Array.from(set);
  })(),

  // Defaults
  EVENT_YEAR: parseInt(process.env.EVENT_YEAR || '2026', 10),
  ADMIN_DEFAULT_EMAIL: process.env.ADMIN_DEFAULT_EMAIL || 'admin@club.internal',
  ADMIN_DEFAULT_PASSWORD: process.env.ADMIN_DEFAULT_PASSWORD || 'AdminPassword123!',
  // The primary event that the student portal and legacy submission form target.
  // Override via ACTIVE_EVENT_ID env var on Render to point at a new event without
  // a code change.
  ACTIVE_EVENT_ID: process.env.ACTIVE_EVENT_ID || 'self-introduction-2026',

  // GitHub Portfolio Integration
  GITHUB_OAUTH_CLIENT_ID: process.env.GITHUB_OAUTH_CLIENT_ID || '',
  GITHUB_OAUTH_CLIENT_SECRET: process.env.GITHUB_OAUTH_CLIENT_SECRET || '',
  GITHUB_OAUTH_REDIRECT_URI: process.env.GITHUB_OAUTH_REDIRECT_URI || 'http://localhost:5001/api/student/github/callback',
  GITHUB_API_TOKEN: process.env.GITHUB_API_TOKEN || '',
  GITHUB_API_VERSION: process.env.GITHUB_API_VERSION || '2022-11-28',
  GITHUB_RATE_RESERVE: parseInt(process.env.GITHUB_RATE_RESERVE || '500', 10),
  GITHUB_SYNC_COOLDOWN_MIN: parseInt(process.env.GITHUB_SYNC_COOLDOWN_MIN || '15', 10),
  GITHUB_SYNC_DAILY_CAP: parseInt(process.env.GITHUB_SYNC_DAILY_CAP || '5', 10),
  FEATURE_GITHUB_PORTFOLIO: process.env.FEATURE_GITHUB_PORTFOLIO === 'true',
  FEATURE_LEARNINGHUB: process.env.FEATURE_LEARNINGHUB !== 'false',
  FEATURE_CODECHEF: process.env.FEATURE_CODECHEF !== 'false',
  CODECHEF_STATS_BASE_URL: process.env.CODECHEF_STATS_BASE_URL || 'https://codechef-stats.tashif.codes',
  CODECHEF_SYNC_COOLDOWN_MIN: parseInt(process.env.CODECHEF_SYNC_COOLDOWN_MIN || '15', 10),
  CODECHEF_SYNC_DAILY_CAP: parseInt(process.env.CODECHEF_SYNC_DAILY_CAP || '10', 10),
  INTERNAL_SYNC_SECRET: process.env.INTERNAL_SYNC_SECRET || '',

  // ── Video cache (Drive → Cloudflare R2) ──────────────────────────────────
  // Feature gate — all R2 config is ignored when false (default)
  FEATURE_VIDEO_CACHE: process.env.FEATURE_VIDEO_CACHE === 'true',

  // R2 credentials — required only when FEATURE_VIDEO_CACHE is true
  R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || '',
  R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || '',
  R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || '',
  R2_BUCKET: process.env.R2_BUCKET || '',
  R2_ENDPOINT: process.env.R2_ENDPOINT || '',
  R2_REGION: process.env.R2_REGION || 'auto',

  // Tuning knobs with safe production defaults
  VIDEO_CACHE_MAX_BYTES: BigInt(process.env.VIDEO_CACHE_MAX_BYTES || String(9 * 1024 * 1024 * 1024)),
  VIDEO_CACHE_IDLE_HOURS: parseInt(process.env.VIDEO_CACHE_IDLE_HOURS || '6', 10),
  VIDEO_CACHE_MAX_IDLE_HOURS: parseInt(process.env.VIDEO_CACHE_MAX_IDLE_HOURS || '24', 10),
  VIDEO_LEASE_TTL_SEC: parseInt(process.env.VIDEO_LEASE_TTL_SEC || '180', 10),
  VIDEO_URL_TTL_SEC: parseInt(process.env.VIDEO_URL_TTL_SEC || '600', 10),
  VIDEO_COPY_CONCURRENCY: parseInt(process.env.VIDEO_COPY_CONCURRENCY || '2', 10),
  VIDEO_MAX_FILE_MB: parseInt(process.env.VIDEO_MAX_FILE_MB || '1024', 10),

  // Operational toggles & limits
  AUTO_MIGRATE_PENDING: isAutoMigratePending(),
  SYNC_DRIVE_PERMISSIONS: process.env.SYNC_DRIVE_PERMISSIONS === 'true',
  MAX_VIDEO_SIZE_HARD_CAP_MB: getMaxVideoSizeHardCapMb(),
  DB_CONNECTION_LIMIT: getDbConnectionLimit(),
  SLOW_QUERY_THRESHOLD_MS: parseInt(process.env.SLOW_QUERY_THRESHOLD_MS || process.env.PRISMA_SLOW_QUERY_THRESHOLD_MS || '500', 10),

  // ── Resume Builder ───────────────────────────────────────────────────────
  // Max resume generation jobs per student per day (rate limit, SEC-6).
  RESUME_RATE_LIMIT_DAY: parseInt(process.env.RESUME_RATE_LIMIT_DAY || '5', 10),
  // Soft queue cap: beyond this, the page tells the student the PDF will be
  // emailed instead of shown inline.
  RESUME_QUEUE_CAP: parseInt(process.env.RESUME_QUEUE_CAP || '50', 10),
  // Local directory used to stage/compile PDFs in development. Production uses
  // Google Drive via the media adapter (SEC-4: no raw Drive ids to clients).
  RESUME_PDF_DIR: process.env.RESUME_PDF_DIR || 'storage/resumes',
  // latexmk wall-clock timeout in seconds (plan: 60s).
  RESUME_LATEX_TIMEOUT_SEC: parseInt(process.env.RESUME_LATEX_TIMEOUT_SEC || '60', 10),
  // Worker poll interval in milliseconds (plan: 2000ms).
  RESUME_WORKER_POLL_INTERVAL_MS: parseInt(process.env.RESUME_WORKER_POLL_INTERVAL_MS || '2000', 10),
  // Retry backoff seconds for failed builds (plan: 30s, 2min, 10min).
  RESUME_RETRY_BACKOFF_SEC: process.env.RESUME_RETRY_BACKOFF_SEC || '30,120,600',
};


// Every literal this codebase will fall back to. If a value used at runtime
// matches one of these, the secret is effectively public — it is committed to
// git and can be used to forge tokens.
const KNOWN_FALLBACK_SECRETS = new Set([
  'dev_secret_photoclub_change_in_production',
  'student_jwt_secret_change_in_production',
  'AdminPassword123!',
  'ADMIN123',
]);

// Production configuration sanity check
if (isProductionEnv()) {
  if (!process.env.DATABASE_URL) {
    throw new Error('Refusing to start in production: missing DATABASE_URL');
  }

  // Secrets the running server actually uses to sign and verify tokens. If these
  // are still the committed defaults, anyone can mint a valid session token and
  // read or replace any student's data, so the server must not start.
  //
  // STUDENT_JWT_SECRET falls back to JWT_SECRET (see above), so configuring
  // either one secures both — check the effective value, not the raw variable.
  const runtimeSecrets: Array<{ name: string; effective: string | undefined }> = [
    { name: 'JWT_SECRET', effective: process.env.JWT_SECRET },
    { name: 'STUDENT_JWT_SECRET', effective: process.env.STUDENT_JWT_SECRET || process.env.JWT_SECRET },
  ];

  const insecureRuntime = runtimeSecrets
    .filter(({ effective }) => !effective || KNOWN_FALLBACK_SECRETS.has(effective))
    .map(({ name }) => name);

  // Escape hatch for recovering access if the service is otherwise bricked. It
  // logs loudly and should only ever be a temporary measure.
  const bypass = process.env.ALLOW_INSECURE_DEFAULT_SECRETS === 'true';

  if (insecureRuntime.length > 0) {
    if (bypass) {
      console.warn(
        `🚨 [ENV] ALLOW_INSECURE_DEFAULT_SECRETS=true — starting with default ` +
          `secrets for: ${insecureRuntime.join(', ')}. This is NOT safe.`,
      );
    } else {
      throw new Error(
        `Refusing to start in production: ${insecureRuntime.join(', ')} ` +
          `${insecureRuntime.length === 1 ? 'is' : 'are'} still set to the ` +
          `default value committed to source control, so auth tokens can be ` +
          `forged by anyone.\n\n` +
          `Set the following in your host's environment (Render: Service -> Environment) ` +
          `and redeploy:\n` +
          runtimeSecrets
            .filter(({ name }) => insecureRuntime.includes(name))
            .map(({ name }) => `  ${name}=<generate a random value>`)
            .join('\n') +
          `\n\nGenerate a value with:\n` +
          `  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"\n\n` +
          `Note: rotating a JWT secret invalidates existing sessions, so everyone ` +
          `will need to sign in again.\n\n` +
          `To start anyway (not recommended, and only to recover access), set ` +
          `ALLOW_INSECURE_DEFAULT_SECRETS=true.`,
      );
    }
  }

  // Not fatal: these are only consumed by one-off scripts such as prisma/seed.ts,
  // never by the running server, so they must not block a deploy.
  const seedOnlyWarnings = PROD_VALUE_CHECKS
    .filter(({ name }) => name !== 'DATABASE_URL')
    .filter(({ name }) => !runtimeSecrets.some((s) => s.name === name))
    .filter(({ value, fallback }) => !value || value === fallback)
    .map(({ name }) => name);

  if (seedOnlyWarnings.length > 0) {
    console.warn(
      `⚠️ [ENV WARNING] Still using default values for: ${seedOnlyWarnings.join(', ')}. ` +
        `These are only used by seed/import scripts, not at runtime, but set them ` +
        `before re-seeding the database.`,
    );
  }
}

// Conditional validation: R2 credentials are required when video cache is enabled.
// Checked outside the production block so misconfiguration is caught in any environment.
if (process.env.FEATURE_VIDEO_CACHE === 'true') {
  const endpointProvided = Boolean(process.env.R2_ENDPOINT);
  const requiredVars = [
    ...(endpointProvided ? [] : ['R2_ACCOUNT_ID']),
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET',
  ];
  const missingR2 = requiredVars.filter((name) => !process.env[name]);

  if (missingR2.length > 0) {
    throw new Error(
      `FEATURE_VIDEO_CACHE=true but the following R2 environment variables are missing or empty: ` +
        `${missingR2.join(', ')}. ` +
        `Set them or disable the feature with FEATURE_VIDEO_CACHE=false.`,
    );
  }
}
