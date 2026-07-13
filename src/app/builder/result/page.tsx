import { BuilderResultPage } from "./result-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";

export default async function BuilderResultRoute() {
  const catalogs = await loadBuilderCatalogs();

  return <BuilderResultPage catalogs={catalogs} />;
}
