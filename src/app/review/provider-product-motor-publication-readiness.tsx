import type { MotorStructuredSourcePublicationReadiness } from "@/server/provider-publication-readiness/motor-structured-source-readiness";
import { ReviewBadge } from "./review-ui-components";

export function ProviderProductMotorPublicationReadiness({
  readiness,
  revision,
}: Readonly<{
  readiness: MotorStructuredSourcePublicationReadiness;
  revision: number;
}>) {
  return (
    <section
      aria-label="Préparation technique Motor"
      className="flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <ReviewBadge
          tone={
            readiness.technicalStatus === "complete"
              ? "success"
              : "warning"
          }
        >
          {readiness.technicalStatus === "complete"
            ? "Technique complète"
            : "Technique incomplète"}
        </ReviewBadge>
        <span className="text-sm text-[var(--byfpv-muted)]">
          Source structurée Motor · révision {revision}
        </span>
      </div>

      <p className="text-sm font-semibold text-[var(--byfpv-muted)]" role="status">
        {readiness.status === "ready-for-publication-preparation"
          ? "La préparation globale peut commencer."
          : "La préparation globale reste bloquée."}
      </p>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {readiness.fields.map((field) => (
          <div
            key={field.name}
            className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4"
          >
            <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
              {field.label}
            </dt>
            <dd
              className={`mt-2 text-sm font-bold ${
                field.status === "present"
                  ? "text-[var(--byfpv-success)]"
                  : field.status === "invalid"
                    ? "text-[var(--byfpv-danger)]"
                    : "text-[var(--byfpv-accent-text)]"
              }`}
            >
              {field.status === "present"
                ? `✓ ${field.value ?? "Non communiqué"}`
                : field.status === "invalid"
                  ? "✕ Invalide"
                  : "✕ Manquant"}
            </dd>
            {field.status === "missing" && field.suggestedValue ? (
              <dd className="mt-2 text-xs leading-5 text-[var(--byfpv-muted)]">
                Suggestion locale à confirmer : {field.suggestedValue}
              </dd>
            ) : null}
          </div>
        ))}
      </dl>

      {readiness.blockers.length > 0 ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--byfpv-accent)] bg-[var(--byfpv-surface-raised)] p-4"
        >
          <h3 className="text-sm font-bold text-[var(--byfpv-text)]">
            Raisons bloquantes
          </h3>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--byfpv-muted)]">
            {readiness.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
