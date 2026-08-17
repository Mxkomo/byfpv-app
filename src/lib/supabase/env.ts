const SUPABASE_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
] as const;

type SupabaseEnvKey = (typeof SUPABASE_ENV_KEYS)[number];

export type SupabaseEnv = {
  url: string;
  publishableKey: string;
};

export type SupabaseEnvStatus = {
  isConfigured: boolean;
  missingKeys: SupabaseEnvKey[];
};

function readRawEnvValues(): Record<SupabaseEnvKey, string | undefined> {
  // Next.js inlines NEXT_PUBLIC_* vars into the client bundle only for
  // static, literal `process.env.X` property access. A dynamic
  // `process.env[key]` lookup is invisible to that build-time
  // substitution and silently resolves to undefined in the browser —
  // this indirection keeps the static accesses in one place while still
  // letting `readEnvValue` look values up by key.
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

function readEnvValue(key: SupabaseEnvKey) {
  return readRawEnvValues()[key]?.trim() ?? "";
}

export function getSupabaseEnvStatus(): SupabaseEnvStatus {
  const missingKeys = SUPABASE_ENV_KEYS.filter((key) => !readEnvValue(key));

  return {
    isConfigured: missingKeys.length === 0,
    missingKeys,
  };
}

export function getSupabaseEnv(): SupabaseEnv {
  const status = getSupabaseEnvStatus();

  if (!status.isConfigured) {
    throw new Error(
      `Configuration Supabase incomplète. Variables manquantes : ${status.missingKeys.join(
        ", ",
      )}. Ajoute-les dans .env.local sans publier de secrets.`,
    );
  }

  return {
    url: readEnvValue("NEXT_PUBLIC_SUPABASE_URL"),
    publishableKey: readEnvValue("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  };
}
