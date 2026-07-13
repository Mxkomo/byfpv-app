import { notFound } from "next/navigation";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
} from "../../../../features/builder/builder-component-routes";
import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import { ComponentSelectionPage } from "../component-selection-page";

export const dynamicParams = false;

export function generateStaticParams() {
  return BUILDER_COMPONENT_ROUTE_SLUGS.map((componentType) => ({
    componentType,
  }));
}

export default async function BuilderComponentSelectionPage({
  params,
}: {
  params: Promise<{ componentType: string }>;
}) {
  const { componentType } = await params;
  const category = getBuilderComponentRoute(componentType);

  if (!category || !isBuilderComponentRouteSlug(componentType)) {
    notFound();
  }

  const catalogs = await loadBuilderCatalogs();

  return <ComponentSelectionPage componentType={componentType} catalogs={catalogs} />;
}
