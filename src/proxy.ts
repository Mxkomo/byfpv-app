import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSupabaseEnv } from "./lib/supabase/env";

type ComponentAliasRouteRow = {
  components:
    | {
        slug: string;
        catalog_status: string;
        component_categories: { slug: string } | Array<{ slug: string }>;
      }
    | Array<{
        slug: string;
        catalog_status: string;
        component_categories: { slug: string } | Array<{ slug: string }>;
      }>;
};

function first<T>(value: T | T[]) {
  return Array.isArray(value) ? value[0] : value;
}

async function resolveComponentAliasRedirect(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);

  if (
    segments.length !== 4 ||
    segments[0] !== "builder" ||
    segments[1] !== "components"
  ) {
    return null;
  }

  const category = decodeURIComponent(segments[2] ?? "");
  const requestedSlug = decodeURIComponent(segments[3] ?? "");
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("component_slug_aliases")
    .select(
      "components!inner(slug, catalog_status, component_categories!inner(slug))",
    )
    .eq("alias_slug", requestedSlug)
    .maybeSingle<ComponentAliasRouteRow>();

  if (error || !data) {
    return null;
  }

  const component = first(data.components);
  const componentCategory = component
    ? first(component.component_categories)
    : null;

  if (
    !component ||
    !componentCategory ||
    component.catalog_status !== "active" ||
    componentCategory.slug !== category ||
    component.slug === requestedSlug
  ) {
    return null;
  }

  const destination = request.nextUrl.clone();
  destination.pathname = `/builder/components/${category}/${encodeURIComponent(component.slug)}`;

  return NextResponse.redirect(destination, 308);
}

export function proxy(): NextResponse;
export function proxy(request: NextRequest): NextResponse | Promise<NextResponse>;
export function proxy(request?: NextRequest) {
  if (request?.nextUrl.pathname.startsWith("/builder/components/")) {
    return resolveComponentAliasRedirect(request).then(
      (redirect) => redirect ?? NextResponse.next(),
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/builder/select/:componentType*",
    "/builder/components/:category/:slug",
  ],
};
