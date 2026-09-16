import type { ReactNode } from "react";
import { CommunityPostFlowBanner } from "./community-post-flow-banner";

export function BuilderLayoutSurface({
  children,
  tray,
}: {
  children: ReactNode;
  tray: ReactNode;
}) {
  return (
    <div className="byfpv-builder-page min-h-screen overflow-x-clip">
      <CommunityPostFlowBanner />
      {children}
      {tray}
    </div>
  );
}
