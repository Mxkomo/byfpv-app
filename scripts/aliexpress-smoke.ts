import { describe, expect, it } from "vitest";
import {
  createAliExpressClient,
  type AliExpressTransport,
} from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import { buildAliExpressSignedRequest } from "../src/server/aliexpress/aliexpress-request";
import { createAliExpressHttpTransport } from "../src/server/aliexpress/aliexpress-transport";

type AliExpressResponseShape =
  | { type: "redacted" }
  | { type: "null" }
  | { type: "array"; length: number; firstItem?: AliExpressResponseShape }
  | { type: "object"; keys: Record<string, AliExpressResponseShape> }
  | {
      type: "string";
      jsonType?: AliExpressResponseShape["type"];
      jsonKeys?: string[];
    }
  | { type: "number" }
  | { type: "boolean" };

const MAX_RESPONSE_SHAPE_DEPTH = 7;
const SENSITIVE_KEY_PATTERN = /secret|sign|token|tracking|app_key|authorization|cookie/i;

function truncate(value: string, maxLength = 80) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

function hostname(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).hostname;
  } catch {
    return null;
  }
}

function getJsonStringShape(value: string): Pick<
  Extract<AliExpressResponseShape, { type: "string" }>,
  "jsonType" | "jsonKeys"
> {
  try {
    const parsed = JSON.parse(value) as unknown;
    const type = getShapeType(parsed);

    return {
      jsonType: type,
      jsonKeys:
        type === "object" && parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? Object.keys(parsed)
          : undefined,
    };
  } catch {
    return {};
  }
}

function getShapeType(value: unknown): AliExpressResponseShape["type"] {
  if (value === null) {
    return "null";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  return typeof value as AliExpressResponseShape["type"];
}

function describeAliExpressResponseShape(
  value: unknown,
  depth = 0,
): AliExpressResponseShape {
  const type = getShapeType(value);

  if (type === "null" || type === "number" || type === "boolean") {
    return { type };
  }

  if (type === "string") {
    return {
      type,
      ...(depth < MAX_RESPONSE_SHAPE_DEPTH ? getJsonStringShape(value as string) : {}),
    };
  }

  if (type === "array") {
    const items = value as unknown[];
    const shape: Extract<AliExpressResponseShape, { type: "array" }> = {
      type,
      length: items.length,
    };

    if (items.length > 0 && depth < MAX_RESPONSE_SHAPE_DEPTH) {
      shape.firstItem = describeAliExpressResponseShape(items[0], depth + 1);
    }

    return shape;
  }

  if (type === "object" && value && typeof value === "object") {
    if (depth >= MAX_RESPONSE_SHAPE_DEPTH) {
      return { type, keys: {} };
    }

    const keys: Record<string, AliExpressResponseShape> = {};

    for (const [key, nestedValue] of Object.entries(value)) {
      keys[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? { type: "redacted" }
        : describeAliExpressResponseShape(nestedValue, depth + 1);
    }

    return { type, keys };
  }

  return { type: "string" };
}

function createDiagnosticSmokeTransport(): AliExpressTransport {
  const httpTransport = createAliExpressHttpTransport();

  return {
    async request({ operation, parameters, config, clock }) {
      const request = buildAliExpressSignedRequest({
        config,
        operation,
        parameters,
        clock,
      });
      const response = await httpTransport.postForm({
        operation,
        url: request.url,
        body: request.body,
      });

      if (process.env.ALIEXPRESS_SMOKE_DEBUG_SHAPE === "1") {
        console.info(
          JSON.stringify(describeAliExpressResponseShape(response), null, 2),
        );
      }

      return response;
    },
  };
}

describe("AliExpress live smoke test", () => {
  it("runs search, detail and affiliate link generation only when explicitly enabled", async () => {
    if (process.env.ALIEXPRESS_LIVE_SMOKE !== "1") {
      console.info("AliExpress smoke skipped: set ALIEXPRESS_LIVE_SMOKE=1.");
      return;
    }

    const keyword = process.env.ALIEXPRESS_SMOKE_KEYWORD?.trim();

    if (!keyword) {
      throw new Error("ALIEXPRESS_SMOKE_KEYWORD is required for the live smoke test.");
    }

    const config = loadAliExpressConfig(process.env);
    const client = createAliExpressClient({
      config,
      transport: createDiagnosticSmokeTransport(),
    });

    try {
      const products = await client.searchProducts({
        keywords: keyword,
        page: 1,
        pageSize: 5,
      });
      const firstProduct = products.find((product) => product.productUrl);

      if (!firstProduct?.productUrl) {
        throw new Error("AliExpress smoke search did not return a product URL.");
      }

      const detail = await client.getProductDetail({
        productId: firstProduct.externalId,
      });
      const links = await client.generateAffiliateLinks({
        sourceUrls: [firstProduct.productUrl],
      });
      const firstLink = links[0];

      expect(firstLink?.affiliateUrl).toMatch(/^https?:\/\//);
      console.info({
        operation: "search/detail/link",
        productId: firstProduct.externalId,
        title: firstProduct.title ? truncate(firstProduct.title) : null,
        currency: firstProduct.price?.currency ?? null,
        amount: firstProduct.price?.amount ?? null,
        productHost: hostname(detail.productUrl),
        affiliateHost: hostname(firstLink?.affiliateUrl ?? null),
      });
    } catch (error) {
      if (error instanceof AliExpressError) {
        console.info(
          JSON.stringify(
            {
              aliExpressError: error.toSafeDetails(),
            },
            null,
            2,
          ),
        );
      }

      throw error;
    }
  });
});
