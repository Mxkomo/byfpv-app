import { getTranslations } from "next-intl/server";
import { Link } from "../../../../../../i18n/navigation";
import { createBuilderComponentDetailPath } from "../../../builder-component-detail";
import type {
  ComponentFamilyAxisOption,
  ComponentFamilyAxisSelector,
  ComponentFamilyVariant,
} from "@/features/catalog/component-families";

// Sélecteur de variante d'une famille : une rangée par axe qui varie
// (connecteur, polarisation, longueur ; KV, sens de rotation…). Chaque valeur
// est un lien vers la page de la variante correspondante — rendu serveur,
// aucun état client. Une valeur qui n'existe pas avec les autres choix
// actuels est grisée et mène à la variante la plus proche.
export async function ComponentFamilyVariantSelector({
  categorySlug,
  selectors,
  variants,
  selectedModel,
}: {
  categorySlug: string;
  selectors: readonly ComponentFamilyAxisSelector[];
  variants: readonly ComponentFamilyVariant[];
  selectedModel: string;
}) {
  const t = await getTranslations("Builder.detail");
  const tSpecValue = await getTranslations("SpecValue");
  const modelBySlug = new Map(variants.map((variant) => [variant.slug, variant.model]));

  const formatValue = (
    selector: ComponentFamilyAxisSelector,
    option: ComponentFamilyAxisOption,
  ) => {
    if (option.value === null) return tSpecValue("notSpecified");
    if (selector.axis.unit === "mm") return t("variantValueMm", { value: option.value });
    if (selector.axis.unit === "kv") return t("variantValueKv", { value: option.value });
    return String(option.value);
  };

  return (
    <section
      aria-labelledby="family-variants-heading"
      className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5"
    >
      <h2
        id="family-variants-heading"
        className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]"
      >
        {t("variants")}
      </h2>
      <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
        {t("variantLabel", { model: selectedModel })}
      </p>

      <div className="mt-5 flex flex-col gap-4">
        {selectors.map((selector) => (
          <div key={selector.axis.key} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
              {t(`variantAxis.${selector.axis.key}`)}
            </p>
            <ul className="flex flex-wrap gap-2">
              {selector.options.map((option) => {
                const label = formatValue(selector, option);
                const href = createBuilderComponentDetailPath(categorySlug, option.targetSlug);
                const unavailableHint = option.isAvailableWithSelection
                  ? undefined
                  : t("variantUnavailable", {
                      value: label,
                      model: modelBySlug.get(option.targetSlug) ?? option.targetSlug,
                    });

                return (
                  <li key={String(option.value)}>
                    {option.isSelected || !href ? (
                      <span
                        aria-current="true"
                        className="inline-flex min-h-9 items-center rounded-md border-2 border-[var(--byfpv-accent)] bg-[var(--byfpv-surface)] px-3 text-sm font-bold text-[var(--byfpv-text)]"
                      >
                        {label}
                      </span>
                    ) : (
                      <Link
                        href={href}
                        title={unavailableHint}
                        data-available={option.isAvailableWithSelection ? "true" : "false"}
                        className={
                          option.isAvailableWithSelection
                            ? "inline-flex min-h-9 items-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] px-3 text-sm font-semibold text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                            : "inline-flex min-h-9 items-center rounded-md border border-dashed border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] opacity-60 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                        }
                      >
                        {label}
                        {unavailableHint ? <span className="sr-only"> — {unavailableHint}</span> : null}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
