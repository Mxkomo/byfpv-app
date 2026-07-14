import type { AliExpressConfig } from "./aliexpress-config";
import { createAliExpressError } from "./aliexpress-errors";
import { ALIEXPRESS_API_PATH, ALIEXPRESS_SIGN_METHOD, type AliExpressOperation } from "./aliexpress-operations";
import { signAliExpressBusinessRequest, type AliExpressSignableParameters } from "./aliexpress-signature";

export type AliExpressClock = {
  now(): number;
};

export type AliExpressBusinessParameters = Record<string, string>;

export type AliExpressSignedRequest = {
  url: string;
  body: URLSearchParams;
};

const RESERVED_SYSTEM_PARAMETER_KEYS = new Set([
  "app_key",
  "method",
  "sign_method",
  "timestamp",
  "sign",
]);

function assertBusinessParametersDoNotOverrideSystemParameters(
  parameters: AliExpressBusinessParameters,
) {
  const reservedKey = Object.keys(parameters).find((key) =>
    RESERVED_SYSTEM_PARAMETER_KEYS.has(key),
  );

  if (reservedKey) {
    throw createAliExpressError({
      category: "configuration",
      message: "Paramètre métier AliExpress réservé interdit.",
    });
  }
}

function getAliExpressTimestamp(clock: AliExpressClock): string {
  const value = clock.now();
  const timestamp = Math.trunc(value);

  if (!Number.isFinite(value) || !Number.isInteger(timestamp) || timestamp <= 0) {
    throw createAliExpressError({
      category: "configuration",
      message: "Timestamp AliExpress invalide.",
    });
  }

  return String(timestamp);
}

export function buildAliExpressSignedRequest({
  config,
  operation,
  parameters,
  clock,
}: {
  config: AliExpressConfig;
  operation: AliExpressOperation;
  parameters: AliExpressBusinessParameters;
  clock: AliExpressClock;
}): AliExpressSignedRequest {
  assertBusinessParametersDoNotOverrideSystemParameters(parameters);

  const timestamp = getAliExpressTimestamp(clock);
  const unsignedParameters: AliExpressSignableParameters = {
    app_key: config.appKey,
    method: operation,
    sign_method: ALIEXPRESS_SIGN_METHOD,
    timestamp,
  };

  for (const [key, value] of Object.entries(parameters)) {
    unsignedParameters[key] = value;
  }

  const sign = signAliExpressBusinessRequest({
    parameters: unsignedParameters,
    appSecret: config.appSecret,
  });
  const body = new URLSearchParams();

  for (const key of Object.keys(unsignedParameters)) {
    const value = unsignedParameters[key];

    if (value !== null && value !== undefined) {
      body.set(key, String(value));
    }
  }

  body.set("sign", sign);

  return {
    url: new URL(ALIEXPRESS_API_PATH, config.baseUrl).toString(),
    body,
  };
}
