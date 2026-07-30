import type { ReactNode } from "react";
import { BuilderSelectionProvider } from "./builder-selection-provider";
import { SavedBuilderConfigurationsProvider } from "./saved-builder-configurations-provider";
import { loadBuilderCatalogs } from "./load-builder-catalogs";

export default async function BuilderLayout({ children }: { children: ReactNode }) {
  const catalogs = await loadBuilderCatalogs();

  return (
    <BuilderSelectionProvider catalogs={catalogs}>
      <SavedBuilderConfigurationsProvider catalogs={catalogs}>
        {children}
      </SavedBuilderConfigurationsProvider>
    </BuilderSelectionProvider>
  );
}
