import { z } from "zod";
import { createAliExpressError } from "./aliexpress-errors";

const DEFAULT_ALIEXPRESS_API_BASE_URL = "https://api-sg.aliexpress.com";

export type AliExpressConfig = {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  trackingId: string;
};

export type AliExpressConfigDiagnostic = {
  baseUrl: string;
  appKeySuffix: string;
  hasAppSecret: boolean;
  hasTrackingId: boolean;
};

const AliExpressConfigEnvironmentSchema = z.object({
  ALIEXPRESS_API_BASE_URL: z.string().optional(),
  ALIEXPRESS_APP_KEY: z.string().trim().min(1).optional(),
  ALIEXPRESS_APP_SECRET: z.string().trim().min(1).optional(),
  ALIEXPRESS_TRACKING_ID: z.string().trim().min(1).optional(),
});

function validateHttpsUrl(value: string): string {
  try {
    const url = new URL(value);
    const hasCredentials = url.username !== "" || url.password !== "";
    const hasCustomPath = url.pathname !== "/";
    const hasQuery = url.search !== "";
    const hasFragment = url.hash !== "";

    if (
      url.protocol !== "https:" ||
      hasCredentials ||
      hasCustomPath ||
      hasQuery ||
      hasFragment
    ) {
      throw new Error("AliExpress API base URL must use HTTPS.");
    }

    return url.origin;
  } catch {
    throw createAliExpressError({
      category: "configuration",
      message: "Configuration AliExpress invalide: URL API HTTPS requise.",
    });
  }
}

export function loadAliExpressConfig(
  environment: Record<string, string | undefined>,
): AliExpressConfig {
  const parsed = AliExpressConfigEnvironmentSchema.safeParse(environment);

  if (!parsed.success) {
    throw createAliExpressError({
      category: "configuration",
      message: "Configuration AliExpress invalide: variable serveur obligatoire absente.",
    });
  }

  const baseUrl = validateHttpsUrl(
    parsed.data.ALIEXPRESS_API_BASE_URL ?? DEFAULT_ALIEXPRESS_API_BASE_URL,
  );
  const appKey = parsed.data.ALIEXPRESS_APP_KEY;
  const appSecret = parsed.data.ALIEXPRESS_APP_SECRET;
  const trackingId = parsed.data.ALIEXPRESS_TRACKING_ID;

  if (!appKey || !appSecret || !trackingId) {
    throw createAliExpressError({
      category: "configuration",
      message: "Configuration AliExpress invalide: variable serveur obligatoire absente.",
    });
  }

  return {
    baseUrl,
    appKey,
    appSecret,
    trackingId,
  };
}

export function getAliExpressConfigDiagnostic(
  config: AliExpressConfig,
): AliExpressConfigDiagnostic {
  return {
    baseUrl: config.baseUrl,
    appKeySuffix:
      config.appKey.length > 4 ? `…${config.appKey.slice(-4)}` : "…configured",
    hasAppSecret: config.appSecret.length > 0,
    hasTrackingId: config.trackingId.length > 0,
  };
}
