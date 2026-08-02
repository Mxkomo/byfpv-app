import { describe, expect, it } from "vitest";
import queryFixture from "./fixtures/affiliate-product-query.success.json";
import detailFixture from "./fixtures/affiliate-product-detail.success.json";
import linkFixture from "./fixtures/affiliate-link-generate.success.json";
import {
  getAliExpressConfigDiagnostic,
  loadAliExpressConfig,
  type AliExpressConfig,
} from "./aliexpress-config";
import { AliExpressError } from "./aliexpress-errors";
import { ALIEXPRESS_OPERATIONS } from "./aliexpress-operations";
import { buildAliExpressSignedRequest } from "./aliexpress-request";
import {
  createAliExpressStringToSign,
  signAliExpressBusinessRequest,
} from "./aliexpress-signature";
import {
  parseAliExpressAffiliateLinks,
  parseAliExpressProductDetail,
  parseAliExpressProductRecords,
  parseAliExpressProductSummaries,
} from "./aliexpress-schemas";
import { createAliExpressHttpTransport } from "./aliexpress-transport";
import {
  createAliExpressClient,
  type AliExpressTransport,
} from "./aliexpress-client";

const config: AliExpressConfig = {
  baseUrl: "https://api-sg.aliexpress.com",
  appKey: "app-key-1234",
  appSecret: "test-secret",
  trackingId: "tracking-private",
};

const clock = {
  now: () => 1_700_000_000_000,
};

describe("AliExpress SKU response contract", () => {
  it("conserve un sku_id brut sans le présenter comme une variante résolue", () => {
    const records = parseAliExpressProductRecords(
      {
        resp_result: {
          resp_code: 200,
          result: {
            products: {
              product: [
                {
                  product_id: "1005005611180263",
                  product_title: "Motor 2207 2750KV / 1750KV",
                  sku_id: "300000000",
                  target_sale_price: "17.90",
                  target_sale_price_currency: "EUR",
                },
              ],
            },
          },
        },
      },
      ALIEXPRESS_OPERATIONS.searchProducts,
    );

    expect(records[0]?.rawProduct).toMatchObject({ sku_id: "300000000" });
    expect(records[0]?.normalized).not.toHaveProperty("variant");
    expect(records[0]?.normalized).not.toHaveProperty("skuId");
  });
});

function createTransport(response: unknown): AliExpressTransport {
  return {
    async request() {
      return response;
    },
  };
}

function createCapturingTransport(response: unknown) {
  const calls: Array<{
    operation: string;
    parameters: Record<string, string>;
  }> = [];
  const transport: AliExpressTransport = {
    async request(input) {
      calls.push({
        operation: input.operation,
        parameters: input.parameters,
      });

      return response;
    },
  };

  return { transport, calls };
}

describe("AliExpress configuration", () => {
  it("charge une configuration valide", () => {
    expect(
      loadAliExpressConfig({
        ALIEXPRESS_API_BASE_URL: "https://api-sg.aliexpress.com",
        ALIEXPRESS_APP_KEY: "key",
        ALIEXPRESS_APP_SECRET: "secret",
        ALIEXPRESS_TRACKING_ID: "tracking",
      }),
    ).toEqual({
      baseUrl: "https://api-sg.aliexpress.com",
      appKey: "key",
      appSecret: "secret",
      trackingId: "tracking",
    });
  });

  it("refuse une variable obligatoire absente", () => {
    expect(() =>
      loadAliExpressConfig({
        ALIEXPRESS_APP_KEY: "key",
        ALIEXPRESS_APP_SECRET: "secret",
      }),
    ).toThrow(AliExpressError);
  });

  it("refuse une URL non HTTPS", () => {
    for (const value of [
      "http://api-sg.aliexpress.com",
      "https://user:password@api-sg.aliexpress.com",
      "https://api-sg.aliexpress.com/custom-path",
      "https://api-sg.aliexpress.com?secret=value",
      "https://api-sg.aliexpress.com#fragment",
    ]) {
      expect(() =>
        loadAliExpressConfig({
          ALIEXPRESS_API_BASE_URL: value,
          ALIEXPRESS_APP_KEY: "key",
          ALIEXPRESS_APP_SECRET: "secret",
          ALIEXPRESS_TRACKING_ID: "tracking",
        }),
      ).toThrow(AliExpressError);
    }
  });

  it("produit un diagnostic masqué", () => {
    expect(getAliExpressConfigDiagnostic(config)).toEqual({
      baseUrl: "https://api-sg.aliexpress.com",
      appKeySuffix: "…1234",
      hasAppSecret: true,
      hasTrackingId: true,
    });
    expect(
      getAliExpressConfigDiagnostic({
        ...config,
        appKey: "key",
      }).appKeySuffix,
    ).toBe("…configured");
  });

  it("n’inclut pas le secret dans les erreurs", () => {
    const secret = "very-private-secret";

    try {
      loadAliExpressConfig({
        ALIEXPRESS_APP_KEY: "key",
        ALIEXPRESS_APP_SECRET: secret,
      });
    } catch (error) {
      expect(String(error)).not.toContain(secret);
    }
  });
});

describe("AliExpress signature", () => {
  it("produit un vecteur HMAC-SHA256 déterministe", () => {
    const signature = signAliExpressBusinessRequest({
      appSecret: "test-secret",
      parameters: {
        app_key: "123",
        method: "example.method",
        sign_method: "sha256",
        timestamp: "1700000000000",
        keywords: "fpv",
      },
    });

    expect(signature).toBe(
      "E0C3961F6EF7C9BE741EB7B2EEEE9F89983E307649A8956FB221CFA15DAACA8D",
    );
  });

  it("trie les paramètres en ordre ASCII", () => {
    expect(
      createAliExpressStringToSign({
        timestamp: "1700000000000",
        app_key: "123",
        keywords: "fpv",
      }),
    ).toBe("app_key123keywordsfpvtimestamp1700000000000");
  });

  it("inclut method dans la chaîne à signer", () => {
    expect(
      createAliExpressStringToSign({
        app_key: "123",
        method: "example.method",
      }),
    ).toContain("methodexample.method");
  });

  it("exclut sign de la chaîne à signer", () => {
    expect(
      createAliExpressStringToSign({
        app_key: "123",
        sign: "SHOULD_NOT_BE_SIGNED",
      }),
    ).toBe("app_key123");
  });

  it("ne mute pas les paramètres", () => {
    const parameters = {
      app_key: "123",
      keywords: "fpv",
    };
    const snapshot = structuredClone(parameters);

    signAliExpressBusinessRequest({ parameters, appSecret: "secret" });

    expect(parameters).toEqual(snapshot);
  });

  it("signe les caractères Unicode en UTF-8", () => {
    const ascii = signAliExpressBusinessRequest({
      parameters: { keywords: "fpv" },
      appSecret: "secret",
    });
    const unicode = signAliExpressBusinessRequest({
      parameters: { keywords: "émetteur fpv" },
      appSecret: "secret",
    });

    expect(unicode).not.toBe(ascii);
  });

  it("change lorsque le timestamp change", () => {
    const first = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: { keywords: "fpv" },
      clock: { now: () => 1 },
    });
    const second = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: { keywords: "fpv" },
      clock: { now: () => 2 },
    });

    expect(first.body.get("sign")).not.toBe(second.body.get("sign"));
    expect(first.url).toBe("https://api-sg.aliexpress.com/sync");
    expect(first.body.has("access_token")).toBe(false);
    expect(first.body.has("app_signature")).toBe(false);
    for (const key of ["app_key", "method", "sign_method", "timestamp", "sign"]) {
      expect(() =>
        buildAliExpressSignedRequest({
          config,
          operation: ALIEXPRESS_OPERATIONS.searchProducts,
          parameters: { [key]: "forbidden" },
          clock,
        }),
      ).toThrow(AliExpressError);
    }

    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1]) {
      expect(() =>
        buildAliExpressSignedRequest({
          config,
          operation: ALIEXPRESS_OPERATIONS.searchProducts,
          parameters: { keywords: "fpv" },
          clock: { now: () => value },
        }),
      ).toThrow(AliExpressError);
    }
  });
});

describe("AliExpress transport and errors", () => {
  it("parse une réponse JSON réussie", async () => {
    const transport = createAliExpressHttpTransport({
      fetchImpl: async () => Response.json({ code: "0" }),
    });

    await expect(
      transport.postForm({
        operation: "operation",
        url: "https://api-sg.aliexpress.com/sync",
        body: new URLSearchParams(),
      }),
    ).resolves.toEqual({ code: "0" });
  });

  it("retourne une erreur timeout", async () => {
    const transport = createAliExpressHttpTransport({
      timeoutMs: 1,
      fetchImpl: async (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    });

    await expect(
      transport.postForm({
        operation: "operation",
        url: "https://api-sg.aliexpress.com/sync",
        body: new URLSearchParams(),
      }),
    ).rejects.toMatchObject({ category: "timeout" });
  });

  it("retourne une erreur réseau", async () => {
    const transport = createAliExpressHttpTransport({
      fetchImpl: async () => {
        throw new Error("socket closed");
      },
    });

    await expect(
      transport.postForm({
        operation: "operation",
        url: "https://api-sg.aliexpress.com/sync",
        body: new URLSearchParams(),
      }),
    ).rejects.toMatchObject({ category: "network" });
  });

  it("retourne une erreur HTTP non JSON tronquée", async () => {
    const fakeSecret = "fake-secret-in-body";
    const fakeSignature = "fake-signature-in-body";
    const fakeTrackingId = "fake-tracking-in-body";
    const transport = createAliExpressHttpTransport({
      fetchImpl: async () =>
        new Response(
          `${fakeSecret}${fakeSignature}${fakeTrackingId}${"x".repeat(800)}`,
          {
          status: 500,
          },
        ),
    });

    await expect(
      transport.postForm({
        operation: "operation",
        url: "https://api-sg.aliexpress.com/sync",
        body: new URLSearchParams(),
      }),
    ).rejects.toMatchObject({
      category: "http",
      httpStatus: 500,
      message: "Erreur HTTP AliExpress.",
    });

    try {
      await transport.postForm({
        operation: "operation",
        url: "https://api-sg.aliexpress.com/sync",
        body: new URLSearchParams(),
      });
    } catch (error) {
      const safeDetails = (error as AliExpressError).toSafeDetails();

      expect(safeDetails.message).not.toContain(fakeSecret);
      expect(safeDetails.message).not.toContain(fakeSignature);
      expect(safeDetails.message).not.toContain(fakeTrackingId);
    }
  });

  it("retourne une erreur API distante structurée", () => {
    const remoteSecretMessage = "remote secret message";

    expect(() =>
      parseAliExpressProductSummaries(
        {
          aliexpress_affiliate_product_query_response: {
            request_id: "EXAMPLE",
            resp_result: {
              resp_code: 400,
              resp_msg: "remote secret failure",
            },
          },
        },
        "operation",
      ),
    ).toThrow(AliExpressError);

    try {
      parseAliExpressProductSummaries(
        {
          aliexpress_affiliate_product_query_response: {
            request_id: "EXAMPLE",
            resp_result: {
              resp_code: 400,
              resp_msg: "remote secret failure",
            },
          },
        },
        "operation",
      );
    } catch (error) {
      expect(error).toMatchObject({
        category: "remote-api",
        remoteCode: "400",
        remoteMessage: "remote secret failure",
        requestId: "EXAMPLE",
        message: "Erreur API AliExpress distante.",
      });
      expect(String(error)).not.toContain("remote secret failure");
    }

    expect(() =>
      parseAliExpressAffiliateLinks(
        {
          error_response: {
            code: "LINK_ERROR_CODE",
            msg: remoteSecretMessage,
            request_id: "LINK_REQUEST",
          },
        },
        ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
      ),
    ).toThrow(AliExpressError);

    try {
      parseAliExpressAffiliateLinks(
        {
          error_response: {
            code: "LINK_ERROR_CODE",
            msg: remoteSecretMessage,
            request_id: "LINK_REQUEST",
          },
        },
        ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
      );
    } catch (error) {
      expect(error).toMatchObject({
        category: "remote-api",
        operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
        remoteCode: "LINK_ERROR_CODE",
        remoteMessage: remoteSecretMessage,
        requestId: "LINK_REQUEST",
        message: "Erreur API AliExpress distante.",
      });
      expect(String(error)).not.toContain(remoteSecretMessage);
      expect((error as AliExpressError).toSafeDetails().message).not.toContain(
        remoteSecretMessage,
      );
    }

    expect(() =>
      parseAliExpressProductSummaries(
        {
          error_response: {
            type: "ISV",
            code: "EXAMPLE_CODE",
            msg: remoteSecretMessage,
            request_id: "EXAMPLE",
            _trace_id_: "TRACE",
          },
        },
        ALIEXPRESS_OPERATIONS.searchProducts,
      ),
    ).toThrow(AliExpressError);

    try {
      parseAliExpressProductSummaries(
        {
          error_response: {
            type: "ISV",
            code: "EXAMPLE_CODE",
            msg: remoteSecretMessage,
            request_id: "EXAMPLE",
            _trace_id_: "TRACE",
          },
        },
        ALIEXPRESS_OPERATIONS.searchProducts,
      );
    } catch (error) {
      const safeDetails = (error as AliExpressError).toSafeDetails();

      expect(error).toMatchObject({
        category: "remote-api",
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        remoteCode: "EXAMPLE_CODE",
        remoteMessage: remoteSecretMessage,
        requestId: "EXAMPLE",
        message: "Erreur API AliExpress distante.",
      });
      expect(String(error)).not.toContain(remoteSecretMessage);
      expect((error as AliExpressError).message).not.toContain(remoteSecretMessage);
      expect(safeDetails).not.toMatchObject({
        message: expect.stringContaining(remoteSecretMessage),
      });
      expect(safeDetails).not.toHaveProperty("_trace_id_");
    }
  });

  it("traite une recherche à zéro résultat (resp_code 405) comme un résultat vide, pas une erreur", () => {
    const emptyResultResponse = {
      aliexpress_affiliate_product_query_response: {
        request_id: "EMPTY-RESULT",
        resp_result: {
          resp_code: 405,
          resp_msg: "The result is empty",
        },
      },
    };

    expect(
      parseAliExpressProductSummaries(
        emptyResultResponse,
        ALIEXPRESS_OPERATIONS.searchProducts,
      ),
    ).toEqual([]);
    expect(
      parseAliExpressProductRecords(
        emptyResultResponse,
        ALIEXPRESS_OPERATIONS.searchProducts,
      ),
    ).toEqual([]);
  });

  it("continue de lever une erreur claire pour un resp_code distant inconnu", () => {
    expect(() =>
      parseAliExpressProductSummaries(
        {
          aliexpress_affiliate_product_query_response: {
            request_id: "UNKNOWN-CODE",
            resp_result: {
              resp_code: 999,
              resp_msg: "Unexpected remote failure",
            },
          },
        },
        ALIEXPRESS_OPERATIONS.searchProducts,
      ),
    ).toThrow(AliExpressError);

    try {
      parseAliExpressProductSummaries(
        {
          aliexpress_affiliate_product_query_response: {
            request_id: "UNKNOWN-CODE",
            resp_result: {
              resp_code: 999,
              resp_msg: "Unexpected remote failure",
            },
          },
        },
        ALIEXPRESS_OPERATIONS.searchProducts,
      );
    } catch (error) {
      expect(error).toMatchObject({
        category: "remote-api",
        remoteCode: "999",
        remoteMessage: "Unexpected remote failure",
        requestId: "UNKNOWN-CODE",
        message: "Erreur API AliExpress distante.",
      });
    }
  });

  it("le détail produit avec un résultat vide continue de lever une erreur claire, pas de régression", () => {
    expect(() =>
      parseAliExpressProductDetail(
        {
          aliexpress_affiliate_productdetail_get_response: {
            request_id: "EMPTY-DETAIL",
            resp_result: {
              resp_code: 405,
              resp_msg: "The result is empty",
            },
          },
        },
        ALIEXPRESS_OPERATIONS.getProductDetail,
      ),
    ).toThrow("Réponse AliExpress détail sans produit.");
  });

  it("retourne une erreur de réponse Zod invalide", () => {
    expect(() => parseAliExpressProductSummaries({ code: "0" }, "operation"))
      .toThrow(AliExpressError);
  });

  it("refuse explicitement un produit sans identifiant externe", () => {
    expect(() =>
      parseAliExpressProductSummaries(
        {
          code: "0",
          resp_result: {
            resp_code: "200",
            result: {
              products: [{ product_title: "FPV motor without id" }],
            },
          },
        },
        ALIEXPRESS_OPERATIONS.searchProducts,
      ),
    ).toThrow("Produit AliExpress sans identifiant");
  });
});

describe("AliExpress client", () => {
  it("normalise une recherche", async () => {
    const response = structuredClone(queryFixture);
    const liveProducts =
      response.aliexpress_affiliate_product_query_response.resp_result.result.products
        .product;

    (liveProducts[1] as { product_title?: string }).product_title = undefined;

    const { transport, calls } = createCapturingTransport(response);
    const client = createAliExpressClient({ config, transport, clock });
    const products = await client.searchProducts({
      keywords: "  fpv motor  ",
      page: 1,
      pageSize: 2,
      targetCurrency: "EUR",
    });

    expect(calls[0]?.operation).toBe(ALIEXPRESS_OPERATIONS.searchProducts);
    expect(
      response.aliexpress_affiliate_product_query_response.resp_result.resp_code,
    ).toBe(200);
    expect(
      response.aliexpress_affiliate_product_query_response.resp_result.result
        .current_record_count,
    ).toBe(2);
    expect(calls[0]?.parameters.keywords).toBe("fpv motor");
    expect(calls[0]?.parameters.page_size).toBe("2");
    expect(products[0]).toMatchObject({
      externalId: "1005000000000001",
      price: { amount: "12.34", currency: "EUR" },
    });
    expect(products[1]?.price).toEqual({ amount: "21.00", currency: "EUR" });
    expect(products[1]?.title).toBeNull();
    expect(
      parseAliExpressProductSummaries(
        {
          code: "0",
          resp_result: {
            result: {
              products: [
                {
                  product_id: "documented-product",
                  product_title: "Documented direct product",
                },
              ],
            },
          },
        },
        "operation",
      )[0]?.externalId,
    ).toBe("documented-product");
  });

  it("normalise un détail avec product_ids", async () => {
    const response = structuredClone(detailFixture);
    const { transport, calls } = createCapturingTransport(detailFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const detail = await client.getProductDetail({
      productId: "1005000000000001",
      shipToCountry: "FR",
    });

    expect(calls[0]?.operation).toBe(ALIEXPRESS_OPERATIONS.getProductDetail);
    expect(calls[0]?.parameters.product_ids).toBe("1005000000000001");
    expect(calls[0]?.parameters.country).toBe("FR");
    expect(
      response.aliexpress_affiliate_productdetail_get_response.resp_result.resp_code,
    ).toBe(200);
    expect(
      response.aliexpress_affiliate_productdetail_get_response.resp_result.result
        .current_record_count,
    ).toBe(1);
    expect(
      response.aliexpress_affiliate_productdetail_get_response.resp_result.result
        .products.product[0]?.product_id,
    ).toBe(1005000000000001);
    expect(detail.externalId).toBe("1005000000000001");
    expect(detail.price).toEqual({ amount: "12.34", currency: "EUR" });
    expect(detail.imageUrl).toMatch(/^https?:\/\//);
    expect(detail.productUrl).toMatch(/^https?:\/\//);
    expect(detail.description).toBeNull();
    await expect(
      createAliExpressClient({
        config,
        transport: createTransport({
          code: "0",
          resp_result: {
            result: {
              products: [
                {
                  product_id: "documented-detail-product",
                  product_title: "Documented direct detail product",
                },
              ],
            },
          },
        }),
        clock,
      }).getProductDetail({ productId: "documented-detail-product" }),
    ).resolves.toMatchObject({
      externalId: "documented-detail-product",
      description: null,
    });
  });

  it("normalise les liens avec source_values et tracking serveur", async () => {
    const response = structuredClone(linkFixture);
    const { transport, calls } = createCapturingTransport(linkFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const links = await client.generateAffiliateLinks({
      sourceUrls: [
        "https://www.aliexpress.com/item/1005000000000001.html",
        "https://www.aliexpress.com/item/1005000000000002.html",
      ],
    });

    expect(calls[0]?.operation).toBe(ALIEXPRESS_OPERATIONS.generateAffiliateLinks);
    expect(calls[0]?.parameters.promotion_link_type).toBe("0");
    expect(calls[0]?.parameters.tracking_id).toBe(config.trackingId);
    expect(calls[0]?.parameters.source_values).toContain(",");
    expect(
      response.aliexpress_affiliate_link_generate_response.resp_result.resp_code,
    ).toBe(200);
    expect(
      response.aliexpress_affiliate_link_generate_response.resp_result.result
        .total_result_count,
    ).toBe(2);
    expect(
      response.aliexpress_affiliate_link_generate_response.resp_result.result
        .promotion_links.promotion_link[0]?.source_value,
    ).toBe("https://www.aliexpress.com/item/1005000000000001.html");
    expect(links[0]).toEqual({
      sourceUrl: "https://www.aliexpress.com/item/1005000000000001.html",
      affiliateUrl: "https://s.click.aliexpress.com/e/_ANONYMIZED1",
    });
    expect(links).toHaveLength(2);
    expect(links).not.toContainEqual(expect.objectContaining({ trackingId: "REDACTED" }));
    expect(links[0]?.sourceUrl).toMatch(/^https?:\/\//);
    expect(links[0]?.affiliateUrl).toMatch(/^https?:\/\//);
    expect(
      parseAliExpressAffiliateLinks(
        {
          code: "0",
          resp_result: {
            result: {
              promotion_links: [
                {
                  source_value: "https://www.aliexpress.com/item/direct.html",
                  promotion_link: "https://s.click.aliexpress.com/e/_DIRECT",
                },
              ],
            },
          },
        },
        "operation",
      )[0],
    ).toEqual({
      sourceUrl: "https://www.aliexpress.com/item/direct.html",
      affiliateUrl: "https://s.click.aliexpress.com/e/_DIRECT",
    });
  });

  it("refuse une recherche invalide", async () => {
    const client = createAliExpressClient({
      config,
      transport: createTransport(queryFixture),
      clock,
    });

    await expect(
      client.searchProducts({ keywords: " ", page: 1, pageSize: 1 }),
    ).rejects.toMatchObject({ category: "configuration" });
  });

  it("refuse un productId invalide", async () => {
    const client = createAliExpressClient({
      config,
      transport: createTransport(detailFixture),
      clock,
    });

    await expect(client.getProductDetail({ productId: " " })).rejects.toMatchObject({
      category: "configuration",
    });
  });

  it("refuse une URL source invalide ou plus de 50 URLs", async () => {
    const client = createAliExpressClient({
      config,
      transport: createTransport(linkFixture),
      clock,
    });

    await expect(
      client.generateAffiliateLinks({ sourceUrls: ["ftp://example.invalid/item"] }),
    ).rejects.toMatchObject({ category: "configuration" });
    expect(
      parseAliExpressProductSummaries(
        {
          code: "0",
          resp_result: {
            result: {
              products: [
                {
                  product_id: "product-with-invalid-url",
                  product_main_image_url: "data:text/plain,unsafe",
                  product_detail_url: "javascript:alert(1)",
                },
              ],
            },
          },
        },
        "operation",
      )[0],
    ).toMatchObject({
      imageUrl: null,
      productUrl: null,
    });
    expect(() =>
      parseAliExpressAffiliateLinks(
        {
          code: "0",
          resp_result: {
            result: {
              promotion_links: [
                {
                  source_value: "https://www.aliexpress.com/item/1.html",
                  promotion_link: "javascript:alert(1)",
                },
              ],
            },
            resp_code: "200",
          },
        },
        "operation",
      ),
    ).toThrow(AliExpressError);
    await expect(
      client.generateAffiliateLinks({
        sourceUrls: Array.from(
          { length: 51 },
          (_, index) => `https://example.invalid/${index}`,
        ),
      }),
    ).rejects.toMatchObject({ category: "configuration" });
  });
});
