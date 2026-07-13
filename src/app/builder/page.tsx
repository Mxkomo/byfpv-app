import { BuilderDashboard } from "./builder-dashboard";
import { loadBuilderCatalogs } from "./load-builder-catalogs";

export default async function BuilderPage() {
  const catalogs = await loadBuilderCatalogs();

  return <BuilderDashboard catalogs={catalogs} />;
}
