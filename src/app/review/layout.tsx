import type { ReactNode } from "react";

export default function ReviewLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="review-layout-surface"
      className="byfpv-builder-page min-h-screen overflow-x-clip bg-[var(--byfpv-bg)]"
    >
      {children}
    </div>
  );
}
