import { createHmac } from "node:crypto";

export type AliExpressSignableValue =
  | string
  | number
  | boolean
  | null
  | undefined;

export type AliExpressSignableParameters = Record<string, AliExpressSignableValue>;

function normalizeSignableValue(value: Exclude<AliExpressSignableValue, null | undefined>) {
  return String(value);
}

export function createAliExpressStringToSign(
  parameters: AliExpressSignableParameters,
): string {
  return Object.keys(parameters)
    .filter((key) => key !== "sign" && parameters[key] !== null && parameters[key] !== undefined)
    .sort()
    .map((key) => `${key}${normalizeSignableValue(parameters[key] as Exclude<AliExpressSignableValue, null | undefined>)}`)
    .join("");
}

export function signAliExpressBusinessRequest({
  parameters,
  appSecret,
}: {
  parameters: AliExpressSignableParameters;
  appSecret: string;
}): string {
  const stringToSign = createAliExpressStringToSign(parameters);

  return createHmac("sha256", appSecret)
    .update(stringToSign, "utf8")
    .digest("hex")
    .toUpperCase();
}
