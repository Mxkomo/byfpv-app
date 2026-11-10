import type { MDXContent } from "mdx/types";
import type { GuideLocale } from "./guides";

// One loader per guide and language: static import paths, so the bundler
// compiles every MDX file and nothing is read from disk at request time.
const GUIDE_CONTENT: Readonly<Record<string, Record<GuideLocale, () => Promise<{ default: MDXContent }>>>> = {
  "antenna-connectors": {
    fr: () => import("../../content/guides/antenna-connectors.fr.mdx"),
    en: () => import("../../content/guides/antenna-connectors.en.mdx"),
  },
  "video-systems": {
    fr: () => import("../../content/guides/video-systems.fr.mdx"),
    en: () => import("../../content/guides/video-systems.en.mdx"),
  },
};

export async function loadGuideContent(id: string, locale: GuideLocale): Promise<MDXContent | null> {
  const load = GUIDE_CONTENT[id]?.[locale];
  return load ? (await load()).default : null;
}
