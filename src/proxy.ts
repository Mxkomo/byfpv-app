import { NextResponse, type NextRequest } from "next/server";
import { BUILDER_COMPONENT_SELECTION_PATHS } from "./features/builder/builder-component-routes";

const builderSelectionPaths = new Set<string>(BUILDER_COMPONENT_SELECTION_PATHS);

export function proxy(request: NextRequest) {
  if (!builderSelectionPaths.has(request.nextUrl.pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: "/builder/select/:componentType*",
};
