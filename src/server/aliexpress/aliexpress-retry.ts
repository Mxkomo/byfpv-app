// "Api access frequency exceeds the limit" (ApiCallLimit) is a throttle: the
// call is retried after a pause, and the error never stands for a missing
// listing. Seen on 2026-11-05 even after 5–30 s without any call, on
// productdetail.get and link.generate (docs/aliexpress-sku-api-test-2026-11-05.md).
// Every other error goes straight to the caller.

import { isAliExpressCallLimitError } from "./aliexpress-errors";

export const ALIEXPRESS_CALL_LIMIT_PAUSES_MS = [10_000, 20_000, 40_000, 80_000] as const;

export async function withAliExpressCallLimitRetry<T>(
  call: () => Promise<T>,
  options: {
    pausesMs?: readonly number[];
    sleep?: (ms: number) => Promise<void>;
    onPause?: (ms: number, attempt: number) => void;
  } = {},
): Promise<T> {
  const pauses = options.pausesMs ?? ALIEXPRESS_CALL_LIMIT_PAUSES_MS;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (!isAliExpressCallLimitError(error) || attempt >= pauses.length) throw error;
      options.onPause?.(pauses[attempt]!, attempt + 1);
      await sleep(pauses[attempt]!);
    }
  }
}
