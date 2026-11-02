"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";

export type SelectionGroupKey = "compatible" | "review" | "incompatible";

export type SelectionGroupItem = { key: string; group: SelectionGroupKey; card: ReactNode };

const DOT: Record<SelectionGroupKey, string> = {
  compatible: "bg-[var(--byfpv-success)]",
  review: "bg-amber-400",
  incompatible: "bg-[var(--byfpv-danger)]",
};

function Grid({ id, children, hidden = false }: { id?: string; children: ReactNode; hidden?: boolean }) {
  return (
    <div id={id} hidden={hidden} className="grid gap-4 md:grid-cols-2">
      {children}
    </div>
  );
}

/** Résultats d'une page de sélection du Builder : compatibles, puis « à
 * vérifier » (avertissement, adaptateur, donnée manquante), puis les
 * incompatibles regroupés en fin de liste et repliés. Sans verdict (étape
 * précédente manquante), une seule liste sans groupe. */
export function SelectionResultGroups({
  items,
  hasVerdict,
}: {
  items: readonly SelectionGroupItem[];
  hasVerdict: boolean;
}) {
  const t = useTranslations("CatalogFilters.groups");
  const [showIncompatible, setShowIncompatible] = useState(false);
  const incompatibleGridId = useId();

  if (!hasVerdict) {
    return <Grid>{items.map((item) => <div key={item.key} className="contents">{item.card}</div>)}</Grid>;
  }

  return (
    <div className="flex flex-col gap-8">
      {(["compatible", "review", "incompatible"] as const).map((group) => {
        const groupItems = items.filter((item) => item.group === group);
        if (groupItems.length === 0) return null;
        const headingId = `${incompatibleGridId}-${group}`;
        const heading = (
          <>
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[group]}`} />
            <span>
              {t(group)} <span className="font-normal text-[var(--byfpv-muted)]">· {groupItems.length}</span>
            </span>
          </>
        );
        const cards = groupItems.map((item) => (
          <div key={item.key} className="contents">
            {item.card}
          </div>
        ));

        if (group === "incompatible") {
          return (
            <section key={group} aria-labelledby={headingId} className="flex flex-col gap-3">
              <h2 id={headingId} className="flex items-center gap-2 text-base font-bold text-[var(--byfpv-text)]">
                {heading}
              </h2>
              <p className="text-sm text-[var(--byfpv-muted)]">{t("incompatibleHint")}</p>
              <button
                type="button"
                aria-expanded={showIncompatible}
                aria-controls={incompatibleGridId}
                onClick={() => setShowIncompatible((current) => !current)}
                className="min-h-11 w-full rounded-xl border border-dashed border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] px-4 text-left text-sm font-semibold text-[var(--byfpv-accent-text)] hover:border-[var(--byfpv-accent)]"
              >
                {showIncompatible
                  ? t("hideIncompatible", { count: groupItems.length })
                  : t("showIncompatible", { count: groupItems.length })}
              </button>
              <Grid id={incompatibleGridId} hidden={!showIncompatible}>
                {cards}
              </Grid>
            </section>
          );
        }

        return (
          <section key={group} aria-labelledby={headingId} className="flex flex-col gap-3">
            <h2 id={headingId} className="flex items-center gap-2 text-base font-bold text-[var(--byfpv-text)]">
              {heading}
            </h2>
            <p className="text-sm text-[var(--byfpv-muted)]">{t(`${group}Hint`)}</p>
            <Grid>{cards}</Grid>
          </section>
        );
      })}
    </div>
  );
}
