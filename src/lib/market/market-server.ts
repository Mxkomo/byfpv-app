import "server-only";

import { cookies } from "next/headers";
import {
  MARKET_COOKIE_NAME,
  resolveMarketCountryCodePreference,
} from "./market-context";

export async function getActiveMarketCountryCode() {
  const cookieStore = await cookies();

  return resolveMarketCountryCodePreference(
    cookieStore.get(MARKET_COOKIE_NAME)?.value,
  );
}
