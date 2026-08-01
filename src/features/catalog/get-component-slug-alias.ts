import { isBuilderComponentRouteSlug } from "../builder/builder-component-routes";
import { createClient } from "../../lib/supabase/server";

type AliasRow = {
  component_id: string;
};

type ComponentRow = {
  slug: string;
};

export async function resolveActiveComponentSlugAlias(
  categorySlug: string,
  aliasSlug: string,
) {
  const supabase = await createClient();
  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", categorySlug)
    .maybeSingle<{ id: string }>();

  if (categoryError || !category) {
    return null;
  }

  const { data: alias, error: aliasError } = await supabase
    .from("component_slug_aliases")
    .select("component_id")
    .eq("alias_slug", aliasSlug)
    .maybeSingle<AliasRow>();

  if (aliasError || !alias) {
    return null;
  }

  const { data: component, error: componentError } = await supabase
    .from("components")
    .select("slug")
    .eq("id", alias.component_id)
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .maybeSingle<ComponentRow>();

  if (componentError || !component || component.slug === aliasSlug) {
    return null;
  }

  return component.slug;
}

export function createActiveComponentSlugAliasRedirectPath({
  categorySlug,
  requestedSlug,
  canonicalSlug,
}: {
  categorySlug: string;
  requestedSlug: string;
  canonicalSlug: string | null;
}) {
  if (
    !isBuilderComponentRouteSlug(categorySlug) ||
    !canonicalSlug ||
    canonicalSlug === requestedSlug
  ) {
    return null;
  }

  return `/builder/components/${categorySlug}/${encodeURIComponent(canonicalSlug)}`;
}
