import type { ReactNode } from "react";
import { BuilderComparisonTray } from "./builder-comparison-entrypoints";
import { BuilderLayoutSurface } from "./builder-layout-surface";
import { BuilderSelectionProvider } from "./builder-selection-provider";
import { SavedBuilderConfigurationsProvider } from "./saved-builder-configurations-provider";
import { loadBuilderCatalogs } from "./load-builder-catalogs";

// BuilderComparisonSelectionProvider now lives in the root layout (src/app/
// layout.tsx) so the comparison cart (and its header badge) is available
// site-wide — /components, the homepage — not just under /builder.
export default async function BuilderLayout({ children }: { children: ReactNode }) {
  const catalogs = await loadBuilderCatalogs();

  return (
    <BuilderSelectionProvider catalogs={catalogs}>
      <SavedBuilderConfigurationsProvider catalogs={catalogs}>
        <BuilderLayoutSurface
          tray={<BuilderComparisonTray catalogs={catalogs} />}
        >
          {children}
        </BuilderLayoutSurface>
      </SavedBuilderConfigurationsProvider>
    </BuilderSelectionProvider>
  );
}
