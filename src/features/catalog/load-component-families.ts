import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { createClient } from "../../lib/supabase/server";
import type { ComponentFamily } from "./component-families";

type FamilyRow = {
  id: string;
  slug: string;
  brand: string;
  name: string;
  description: string | null;
  image_url: string | null;
  updated_at: string;
  component_categories: { slug: string } | Array<{ slug: string }> | null;
};

type MemberRow = {
  slug: string;
  family_id: string;
};

function first<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Families with their active variants. Never fails a page: on any read
 * error (e.g. a database without migration 20261031120000) it logs and
 * returns no family, so every component page renders as a standalone
 * product — exactly the pre-family behavior. */
export const loadComponentFamilies = cache(async (): Promise<ComponentFamily[]> => {
  try {
    const supabase = await createClient();
    const [families, members] = await Promise.all([
      supabase
        .from("component_families")
        .select("id, slug, brand, name, description, image_url, updated_at, component_categories!inner(slug)")
        .order("slug", { ascending: true }),
      supabase
        .from("components")
        .select("slug, family_id")
        .eq("catalog_status", "active")
        .not("family_id", "is", null),
    ]);

    if (families.error || members.error) {
      console.error("[component-families] read failed", families.error ?? members.error);
      return [];
    }

    const memberSlugsByFamily = new Map<string, string[]>();
    for (const member of (members.data ?? []) as MemberRow[]) {
      const slugs = memberSlugsByFamily.get(member.family_id) ?? [];
      slugs.push(member.slug);
      memberSlugsByFamily.set(member.family_id, slugs);
    }

    return ((families.data ?? []) as FamilyRow[]).flatMap((row) => {
      const category = first(row.component_categories);
      const memberSlugs = memberSlugsByFamily.get(row.id) ?? [];
      if (!category || memberSlugs.length === 0) return [];
      return [
        {
          id: row.id,
          categorySlug: category.slug,
          brand: row.brand,
          name: row.name,
          slug: row.slug,
          description: row.description,
          imageUrl: row.image_url,
          updatedAt: row.updated_at,
          memberSlugs,
        },
      ];
    });
  } catch (error) {
    // Les signaux internes de Next (rendu dynamique, redirection…) ne sont
    // pas des échecs de lecture : on les relance, sinon le build les journalise
    // comme une erreur et la page perdrait ses familles sans raison.
    unstable_rethrow(error);
    console.error("[component-families] read failed", error);
    return [];
  }
});
