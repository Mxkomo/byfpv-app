import type { ReactNode } from "react";
import { BuilderComparisonTray } from "./builder-comparison-entrypoints";
import { BuilderComparisonSelectionProvider } from "./builder-comparison-selection-provider";
import { BuilderLayoutSurface } from "./builder-layout-surface";
import { BuilderSelectionProvider } from "./builder-selection-provider";
import { SavedBuilderConfigurationsProvider } from "./saved-builder-configurations-provider";
import { loadBuilderCatalogs } from "./load-builder-catalogs";

export default async function BuilderLayout({ children }: { children: ReactNode }) {
  const catalogs = await loadBuilderCatalogs();

  return (
    <BuilderComparisonSelectionProvider>
      <BuilderSelectionProvider catalogs={catalogs}>
        <SavedBuilderConfigurationsProvider catalogs={catalogs}>
          <BuilderLayoutSurface
            tray={<BuilderComparisonTray catalogs={catalogs} />}
          >
            {children}
          </BuilderLayoutSurface>
        </SavedBuilderConfigurationsProvider>
      </BuilderSelectionProvider>
    </BuilderComparisonSelectionProvider>
  );
}
