import { createAliExpressError } from "./aliexpress-errors";

export type AliExpressFetch = (
  input: string,
  init: RequestInit,
) => Promise<Response>;

export type AliExpressHttpTransport = {
  postForm(input: {
    operation: string;
    url: string;
    body: URLSearchParams;
  }): Promise<unknown>;
};

const DEFAULT_TIMEOUT_MS = 10_000;

// A sku_id is a 17-digit JSON number (12000046065600385), beyond what a
// JavaScript number holds exactly: it is read as text before parsing.
export function parseAliExpressJson(text: string): unknown {
  return JSON.parse(text.replace(/("sku_id"\s*:\s*)(\d{16,})/g, '$1"$2"'));
}

const MAX_ERROR_BODY_CHARS = 500;

async function readTruncatedBody(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, MAX_ERROR_BODY_CHARS);
  } catch {
    return "";
  }
}

export function createAliExpressHttpTransport({
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  fetchImpl?: AliExpressFetch;
  timeoutMs?: number;
} = {}): AliExpressHttpTransport {
  return {
    async postForm({ operation, url, body }) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          },
          body,
          signal: controller.signal,
        });

        if (!response.ok) {
          await readTruncatedBody(response);

          throw createAliExpressError({
            category: "http",
            operation,
            httpStatus: response.status,
            message: "Erreur HTTP AliExpress.",
          });
        }

        try {
          return parseAliExpressJson(await response.text());
        } catch {
          throw createAliExpressError({
            category: "invalid-response",
            operation,
            message: "Réponse AliExpress JSON invalide.",
          });
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          throw createAliExpressError({
            category: "timeout",
            operation,
            message: "Délai AliExpress dépassé.",
          });
        }

        if (error && typeof error === "object" && "category" in error) {
          throw error;
        }

        throw createAliExpressError({
          category: "network",
          operation,
          message: "Erreur réseau AliExpress.",
        });
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
