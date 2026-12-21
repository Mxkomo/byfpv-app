// Loaded by every Vitest config (see src/lib/affiliate-link-guard.ts and
// src/lib/affiliate-link-guard.test.ts, which fails if a config forgets it):
// no test ever follows a real AliExpress affiliate link or product page.
import { installAliExpressFetchGuard } from "../../src/lib/affiliate-link-guard";

installAliExpressFetchGuard();
