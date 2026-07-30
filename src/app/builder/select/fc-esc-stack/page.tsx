import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import { FcEscStackSelectionPage } from "./stack-selection-page";

export default async function FcEscStackSelectionRoute() {
  const catalogs = await loadBuilderCatalogs();
  return <FcEscStackSelectionPage catalogs={catalogs} />;
}
