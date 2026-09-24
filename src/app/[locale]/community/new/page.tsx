import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../i18n/alternates";
import { redirect } from "../../../../i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../../builder/load-builder-catalogs";
import { listOwnCommunityEligibleBuilds } from "../community-actions";
import { NewCommunityPostForm } from "./new-community-post-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Community.new");

  return {
    title: t("metaTitle"),
    alternates: getLocalizedAlternates(await getLocale(), "/community/new"),
  };
}

export default async function NewCommunityPostPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const locale = await getLocale();
    redirect({ href: "/auth", locale });
    return;
  }

  const t = await getTranslations("Community.new");
  const [builds, catalogs] = await Promise.all([
    listOwnCommunityEligibleBuilds(),
    loadBuilderCatalogs(),
  ]);

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container mx-auto flex max-w-2xl flex-col gap-8">
        <header>
          <h1 className="text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            {t("subtitle")}
          </p>
        </header>

        <NewCommunityPostForm builds={builds} catalogs={catalogs} />
      </section>
    </main>
  );
}
