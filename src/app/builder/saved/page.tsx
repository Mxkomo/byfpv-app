import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { SavedBuilderConfigurationsPage } from "./saved-builder-configurations-page";

export default async function SavedBuilderConfigurationsRoute() {
  const catalogs = await loadBuilderCatalogs();

  return <SavedBuilderConfigurationsPage catalogs={catalogs} />;
}
