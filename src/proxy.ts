import { NextResponse } from "next/server";

/**
 * Le proxy ne porte aucune règle métier de catalogue. Les segments connus,
 * les produits Builder natifs et les véritables 404 appartiennent aux pages
 * App Router qui disposent de leur contexte complet.
 */
export function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: "/builder/select/:componentType*",
};
