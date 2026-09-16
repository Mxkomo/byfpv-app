"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Link } from "../../../i18n/navigation";
import { isCommunityPostFlowActive } from "../community/community-post-flow-storage";

function subscribeToNothing() {
  return () => {};
}

function getServerSnapshot() {
  return false;
}

// Ne s'affiche que lorsque l'utilisateur vient de /community/new via
// "Créer une nouvelle configuration" (flag sessionStorage) — invisible pour
// tout le reste du trafic Builder normal. useSyncExternalStore (plutôt qu'un
// effet + setState) : sessionStorage n'existe pas côté serveur, et c'est le
// mécanisme React prévu pour lire un état externe sans avertissement
// d'hydratation ni cascade de rendus.
export function CommunityPostFlowBanner() {
  const isActive = useSyncExternalStore(
    subscribeToNothing,
    isCommunityPostFlowActive,
    getServerSnapshot,
  );

  // useTranslations() throws without a NextIntlClientProvider ancestor — only
  // called (via this child) when the banner actually needs to render, so
  // every other Builder render (isActive === false, i.e. almost all of them)
  // never touches next-intl context at all.
  return isActive ? <CommunityPostFlowBannerContent /> : null;
}

function CommunityPostFlowBannerContent() {
  const t = useTranslations("Community.new");

  return (
    <aside className="mx-auto mt-6 w-full max-w-7xl px-5 sm:px-8">
      <div className="flex flex-col items-start justify-between gap-3 rounded-[18px] border border-[var(--byfpv-accent)] bg-[var(--byfpv-surface)] p-4 shadow-lg sm:flex-row sm:items-center">
        <p className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("builderFlowBanner")}
        </p>
        <Link
          href="/community/new"
          className="byfpv-accent-button inline-flex min-h-10 shrink-0 items-center justify-center px-4 text-sm"
        >
          {t("builderFlowBannerCta")}
        </Link>
      </div>
    </aside>
  );
}
