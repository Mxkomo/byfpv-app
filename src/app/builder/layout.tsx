import type { ReactNode } from "react";
import { BuilderSelectionProvider } from "./builder-selection-provider";

export default function BuilderLayout({ children }: { children: ReactNode }) {
  return <BuilderSelectionProvider>{children}</BuilderSelectionProvider>;
}
