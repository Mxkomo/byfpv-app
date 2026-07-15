"use client";

import { usePathname } from "next/navigation";

export function MarketReturnPathInput() {
  const pathname = usePathname();

  return <input type="hidden" name="returnTo" value={pathname || "/"} />;
}
