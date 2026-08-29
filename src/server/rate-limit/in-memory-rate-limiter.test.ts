import { describe, expect, it } from "vitest";
import { createInMemoryRateLimiter } from "./in-memory-rate-limiter";

describe("createInMemoryRateLimiter", () => {
  it("allows requests under the limit", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 3,
    });

    expect(limiter.consume("a", 0)).toEqual({ allowed: true });
    expect(limiter.consume("a", 10)).toEqual({ allowed: true });
    expect(limiter.consume("a", 20)).toEqual({ allowed: true });
  });

  it("blocks the request once the limit is reached within the window", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
    });

    limiter.consume("a", 0);
    limiter.consume("a", 10);
    const result = limiter.consume("a", 20);

    expect(result.allowed).toBe(false);
  });

  it("computes retryAfterMs from the oldest active hit in the window", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });

    limiter.consume("a", 1000);
    const result = limiter.consume("a", 1500);

    expect(result).toEqual({ allowed: false, retryAfterMs: 60_000 - 500 });
  });

  it("allows again once the window has fully slid past the oldest hit", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });

    limiter.consume("a", 0);
    expect(limiter.consume("a", 30_000).allowed).toBe(false);
    expect(limiter.consume("a", 60_001).allowed).toBe(true);
  });

  it("tracks separate keys independently", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 1,
    });

    limiter.consume("a", 0);

    expect(limiter.consume("a", 10).allowed).toBe(false);
    expect(limiter.consume("b", 10).allowed).toBe(true);
  });

  it("does not let a burst permanently keep a key blocked once requests age out", () => {
    const limiter = createInMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
    });

    limiter.consume("a", 0);
    limiter.consume("a", 100);
    expect(limiter.consume("a", 200).allowed).toBe(false);

    expect(limiter.consume("a", 60_101).allowed).toBe(true);
  });
});
