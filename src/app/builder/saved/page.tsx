import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { SavedBuilderConfigurationsPage } from "./saved-builder-configurations-page";

export const metadata: Metadata = {
  title: "Mes configurations — ByFPV",
  alternates: { canonical: "/builder/saved" },
};

export default async function SavedBuilderConfigurationsRoute() {
  const [catalogs, supabase] = await Promise.all([
    loadBuilderCatalogs(),
    createClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <SavedBuilderConfigurationsPage catalogs={catalogs} isSignedIn={user !== null} />
  );
}
