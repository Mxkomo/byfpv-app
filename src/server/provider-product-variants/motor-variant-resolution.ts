import type { FpvProductCategory } from "../product-classification/fpv-product-classifier";
import type {
  MotorVariantCandidate,
  ProviderProductVariantResolution,
  ProviderProductVariantResolutionStatus,
} from "./provider-product-variant-types";

export const MOTOR_VARIANT_ANALYZER_VERSION = "motor-variants-v1";

export type MotorVariantAnalysis = Readonly<{
  status: ProviderProductVariantResolutionStatus;
  candidates: readonly MotorVariantCandidate[];
  detectedKvValues: readonly number[];
  detectedMotorSizes: readonly string[];
}>;

export function shouldPreserveManualMotorVariantResolution(
  current: ProviderProductVariantResolution | null,
) {
  return (
    current?.status === "resolved" &&
    current.resolutionOrigin === "review-manual-resolution"
  );
}

function uniqueInOrder<T>(values: readonly T[]) {
  return [...new Set(values)];
}

function findMotorSizes(text: string) {
  return uniqueInOrder(
    Array.from(text.matchAll(/\b([1-5]\d)(0[2-9]|[12]\d)\b/g))
      .map((match) => match[0])
      .filter((value) => {
        const diameter = Number(value.slice(0, 2));
        const height = Number(value.slice(2));
        return diameter >= 10 && diameter <= 50 && height >= 2 && height <= 29;
      }),
  );
}

function findKvCandidates(text: string, motorSize: string | null) {
  const candidates = Array.from(
    text.matchAll(/\b(\d{3,5})\s*kv\b(?:\s*[-–—/]?\s*(\d{1,2})\s*s\b)?/gi),
  ).map((match) => ({
    kv: Number(match[1]),
    batteryCells: match[2] ? Number(match[2]) : null,
    motorSize,
  }));
  const unique = new Map<string, MotorVariantCandidate>();

  for (const candidate of candidates) {
    const key = `${candidate.kv}:${candidate.batteryCells ?? ""}:${candidate.motorSize ?? ""}`;
    if (!unique.has(key)) {
      unique.set(key, candidate);
    }
  }

  return [...unique.values()];
}

export function analyzeMotorProviderVariants(input: Readonly<{
  category: FpvProductCategory;
  title: string | null;
}>): MotorVariantAnalysis {
  if (input.category !== "motor") {
    return {
      status: "not-required",
      candidates: [],
      detectedKvValues: [],
      detectedMotorSizes: [],
    };
  }

  const text = input.title ?? "";
  const detectedMotorSizes = findMotorSizes(text);
  const motorSize = detectedMotorSizes.length === 1 ? detectedMotorSizes[0] : null;
  const candidates = findKvCandidates(text, motorSize ?? null);
  const detectedKvValues = uniqueInOrder(
    candidates.map((candidate) => candidate.kv).filter((kv): kv is number => kv !== null),
  );

  if (detectedKvValues.length > 1 || detectedMotorSizes.length > 1) {
    return {
      status: "ambiguous",
      candidates,
      detectedKvValues,
      detectedMotorSizes,
    };
  }

  if (detectedKvValues.length === 0) {
    return {
      status: "unavailable",
      candidates: [],
      detectedKvValues: [],
      detectedMotorSizes,
    };
  }

  return {
    status: "not-required",
    candidates,
    detectedKvValues,
    detectedMotorSizes,
  };
}

export function isMotorVariantResolutionPublishable(
  status: ProviderProductVariantResolutionStatus,
) {
  return status === "not-required" || status === "resolved";
}
