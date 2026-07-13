import type { ReactNode } from "react";
import { BuilderSelectionProvider } from "./builder-selection-provider";
import { SavedBuilderConfigurationsProvider } from "./saved-builder-configurations-provider";

export default function BuilderLayout({ children }: { children: ReactNode }) {
  return (
    <BuilderSelectionProvider>
      <SavedBuilderConfigurationsProvider>
        {children}
      </SavedBuilderConfigurationsProvider>
    </BuilderSelectionProvider>
  );
}
