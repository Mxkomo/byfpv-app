import { useTranslations } from "next-intl";

/**
 * Mandatory, visible callout for digital-vtx-system product pages (DJI O4,
 * Walksnail Avatar HD, HDZero sold as a kit): unlike every other component
 * category, this one has NO automatic receiver/goggles compatibility check
 * (see checkFrameDigitalVtxSystemCompatibility — mount pattern only). The
 * message is generated from system_brand rather than hard-coded so it names
 * the actual goggles ecosystem the buyer needs to already own or budget for.
 */
export function DigitalVtxSystemProprietaryWarning({
  systemBrand,
}: {
  systemBrand: string;
}) {
  const t = useTranslations("DigitalVtxSystem");

  return (
    <div
      role="alert"
      className="rounded-md border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-4 text-sm font-semibold leading-6 text-[var(--byfpv-danger)]"
    >
      {t("proprietarySystemWarning", { brand: systemBrand })}
    </div>
  );
}
