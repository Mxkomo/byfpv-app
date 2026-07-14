import { createHash } from "node:crypto";
import { ProductIngestionError } from "./product-ingestion-errors";

const SENSITIVE_PROVIDER_KEY_PATTERN =
  /secret|sign|token|tracking|app_key|authorization|cookie/i;
const MAX_PROVIDER_PAYLOAD_DEPTH = 20;
const MAX_PROVIDER_PAYLOAD_NODES = 20_000;
export const MAX_PROVIDER_PAYLOAD_BYTES = 256 * 1024;

type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function sanitizeValue(
  value: unknown,
  state: { nodes: number },
  depth: number,
): JsonValue {
  state.nodes += 1;

  if (state.nodes > MAX_PROVIDER_PAYLOAD_NODES || depth > MAX_PROVIDER_PAYLOAD_DEPTH) {
    throw new ProductIngestionError(
      "payload-too-large",
      "Payload fournisseur trop volumineux.",
    );
  }

  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, state, depth + 1));
  }

  if (isPlainObject(value)) {
    const sanitized: Record<string, JsonValue> = {};

    for (const [key, nestedValue] of Object.entries(value)) {
      if (SENSITIVE_PROVIDER_KEY_PATTERN.test(key)) {
        continue;
      }

      sanitized[key] = sanitizeValue(nestedValue, state, depth + 1);
    }

    return sanitized;
  }

  return null;
}

export function sanitizeProviderPayload(value: unknown): Record<string, unknown> {
  const sanitized = sanitizeValue(value, { nodes: 0 }, 0);

  if (!isPlainObject(sanitized)) {
    throw new ProductIngestionError(
      "invalid-input",
      "Payload fournisseur invalide.",
    );
  }

  assertProviderPayloadSize(sanitized);

  return sanitized;
}

function canonicalize(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => compareCanonicalKeys(left, right))
        .map(([key, nestedValue]) => [key, canonicalize(nestedValue)]),
    );
  }

  return value;
}

export function compareCanonicalKeys(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function stringifyCanonicalJson(payload: Record<string, unknown>) {
  return JSON.stringify(canonicalize(payload as JsonValue));
}

export function assertProviderPayloadSize(payload: Record<string, unknown>) {
  if (Buffer.byteLength(stringifyCanonicalJson(payload), "utf8") > MAX_PROVIDER_PAYLOAD_BYTES) {
    throw new ProductIngestionError(
      "payload-too-large",
      "Payload fournisseur trop volumineux.",
    );
  }
}

export function hashProviderPayload(payload: Record<string, unknown>) {
  return createHash("sha256")
    .update(stringifyCanonicalJson(payload))
    .digest("hex");
}
