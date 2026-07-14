import { BuilderComponentComparisonPage } from "./builder-component-comparison-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";

export default async function BuilderCompareRoutePage() {
  const catalogs = await loadBuilderCatalogs();

  return <BuilderComponentComparisonPage catalogs={catalogs} />;
}
