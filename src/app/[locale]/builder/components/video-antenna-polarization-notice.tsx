import { useTranslations } from "next-intl";

/**
 * Non-blocking informational callout on the Builder Result page when a
 * video antenna is selected: the catalog only models the drone side (VTX +
 * antenna) — there's no goggles/receiver category — so antenna↔goggles
 * polarization (RHCP/LHCP/Linear) can never be an automatic compatibility
 * check, only a manual reminder (see the 2026-09-18 audit). Same visual
 * pattern as DigitalVtxSystemProprietaryWarning (another case where
 * pilot-side hardware isn't modeled in the catalog), but styled as
 * informational rather than danger — unlike that warning, this never
 * blocks or disables anything. An antenna published without polarization
 * (unknown on its source) gets the same reminder, saying it is unknown.
 */
export function VideoAntennaPolarizationNotice({
  polarization,
}: {
  polarization: string | null;
}) {
  const t = useTranslations("Builder.result");

  return (
    <div
      role="status"
      className="rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm font-semibold leading-6 text-amber-400"
    >
      {polarization === null ? t("polarizationUnknownNotice") : t("polarizationNotice", { polarization })}
    </div>
  );
}
