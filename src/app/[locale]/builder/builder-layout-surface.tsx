import type { ReactNode } from "react";

export function BuilderLayoutSurface({
  children,
  tray,
}: {
  children: ReactNode;
  tray: ReactNode;
}) {
  return (
    <div className="byfpv-builder-page min-h-screen overflow-x-clip">
      {children}
      {tray}
    </div>
  );
}
