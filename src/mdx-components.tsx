import type { MDXComponents } from "mdx/types";

// Required by @next/mdx in the App Router. The guides pass their own
// components (localized links, styled tables) where they render.
export function useMDXComponents(components: MDXComponents = {}): MDXComponents {
  return components;
}
