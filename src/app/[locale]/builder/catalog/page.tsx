import { BuilderCatalogPage } from "./builder-catalog-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";

export default async function BuilderCatalogRoutePage() {
  const catalogs = await loadBuilderCatalogs();

  return <BuilderCatalogPage catalogs={catalogs} />;
}
