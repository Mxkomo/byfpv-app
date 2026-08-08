import "server-only";

import { createPostgresBuilderPublicMarketOffersRepository } from "./postgres-builder-public-market-offers-repository";
import type { BuilderPublicMarketOffersRepository } from "./builder-public-market-offers";

type Runtime = {
  repository: BuilderPublicMarketOffersRepository;
};

declare global {
  var byfpvBuilderPublicMarketOffersRuntime: Runtime | undefined;
}

export function getBuilderPublicMarketOffersRuntime() {
  const current = globalThis.byfpvBuilderPublicMarketOffersRuntime;
  if (current) return current;
  const runtime: Runtime = {
    repository: createPostgresBuilderPublicMarketOffersRepository(),
  };
  globalThis.byfpvBuilderPublicMarketOffersRuntime = runtime;
  return runtime;
}
