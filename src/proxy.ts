import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getSupabaseEnv } from "./lib/supabase/env";
import { updateSupabaseSession } from "./lib/supabase/middleware";
import { routing } from "./i18n/routing";
import { getLegacyBuilderCatalogRedirectPath } from "./features/catalog-filters/legacy-builder-catalog-redirect";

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

// Splits a leading locale segment off a pathname (e.g. "/en/builder/x" ->
// { prefix: "/en", rest: "/builder/x" }), so locale-prefixed requests are
// recognized the same way as unprefixed (default-locale) ones.
function splitLocalePrefix(pathname: string): { prefix: string; rest: string } {
  const segments = pathname.split("/").filter(Boolean);
  const [maybeLocale, ...others] = segments;

  if (maybeLocale && (routing.locales as readonly string[]).includes(maybeLocale)) {
    return { prefix: `/${maybeLocale}`, rest: `/${others.join("/")}` };
  }

  return { prefix: "", rest: pathname };
}

async function resolveComponentAliasRedirect(request: NextRequest) {
  const { prefix, rest } = splitLocalePrefix(request.nextUrl.pathname);
  const segments = rest.split("/").filter(Boolean);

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
  destination.pathname = `${prefix}/builder/components/${category}/${encodeURIComponent(component.slug)}`;

  return NextResponse.redirect(destination, 308);
}

const handleI18nRouting = createMiddleware(routing);

// Routes that intentionally live outside the [locale] segment: internal
// tooling (/review), machine endpoints (/api, /out) and the Supabase auth
// callback (its URL is registered in supabase/config.toml and in the
// hosted project's dashboard — it must not move). next-intl's rewrite
// must never touch these, or it tries to resolve them under [locale] and
// 404s.
const UNLOCALIZED_PATH_PREFIXES = [
  "/api",
  "/out",
  "/review",
  "/health",
  "/auth/callback",
  // Fichiers de métadonnées du site (src/app/robots.ts, src/app/sitemap.ts).
  "/robots.txt",
  "/sitemap.xml",
];

function isUnlocalizedPath(pathname: string) {
  return UNLOCALIZED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

// Images Open Graph générées par fichier (opengraph-image.tsx) : Next écrit
// dans og:image le chemin interne de la route, préfixe de locale compris
// ("/fr/community/<id>/opengraph-image"). Avec localePrefix "as-needed",
// next-intl redirigerait /fr/... vers l'URL sans préfixe — une redirection
// que certains robots de prévisualisation (Discord, WhatsApp…) ne suivent
// pas. Ces URL correspondent déjà à une vraie route [locale] : on les sert
// telles quelles.
const METADATA_IMAGE_PATH = /\/(opengraph|twitter)-image(?:\/[^/]*)?$/;

export function isMetadataImagePath(pathname: string) {
  return METADATA_IMAGE_PATH.test(pathname);
}

/** An unprefixed metadata image (e.g. /build/<id>/opengraph-image, the
 * og:image of every build shared before /build moved under [locale]) has no
 * route of its own: serve the default-locale one through an internal
 * rewrite, never a redirect preview bots may not follow. */
export function getUnprefixedMetadataImageRewritePath(pathname: string) {
  if (!isMetadataImagePath(pathname) || splitLocalePrefix(pathname).prefix) {
    return null;
  }

  return `/${routing.defaultLocale}${pathname}`;
}

async function handleProxyRequest(request: NextRequest): Promise<NextResponse> {
  const { rest } = splitLocalePrefix(request.nextUrl.pathname);

  // Ancien catalogue du Builder -> /components/<catégorie>, recherche et tri
  // gardés : un vrai 308 ici, avant tout rendu (une redirection depuis la
  // page arriverait après le début du streaming, en 200).
  const legacyCatalogPath = getLegacyBuilderCatalogRedirectPath(
    request.nextUrl.pathname,
    request.nextUrl.searchParams,
  );
  if (legacyCatalogPath) {
    return NextResponse.redirect(new URL(legacyCatalogPath, request.nextUrl.origin), 308);
  }

  if (rest.startsWith("/builder/components/")) {
    const redirect = await resolveComponentAliasRedirect(request);

    if (redirect) {
      return redirect;
    }
  }

  // Refresh the Supabase session against the request first — this mutates
  // request.cookies in place with any renewed tokens. Its own response is
  // only a carrier for the Set-Cookie headers merged in below; it must run
  // before locale routing, since either path may short-circuit with a
  // redirect otherwise leaving the session stale.
  const supabaseResponse = await updateSupabaseSession(request);

  const metadataImageRewritePath = getUnprefixedMetadataImageRewritePath(
    request.nextUrl.pathname,
  );

  if (metadataImageRewritePath) {
    const destination = request.nextUrl.clone();
    destination.pathname = metadataImageRewritePath;
    const response = NextResponse.rewrite(destination);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie);
    });
    return response;
  }

  if (
    isUnlocalizedPath(request.nextUrl.pathname) ||
    isMetadataImagePath(request.nextUrl.pathname)
  ) {
    return supabaseResponse;
  }

  const response = handleI18nRouting(request);

  supabaseResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie);
  });

  return response;
}

export function proxy(): NextResponse;
export function proxy(request: NextRequest): NextResponse | Promise<NextResponse>;
export function proxy(request?: NextRequest) {
  if (!request) {
    return NextResponse.next();
  }

  return handleProxyRequest(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
