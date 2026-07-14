import "server-only";

import { loadAliExpressConfig } from "./aliexpress-config";

export function loadAliExpressConfigFromProcessEnv() {
  return loadAliExpressConfig(process.env);
}
