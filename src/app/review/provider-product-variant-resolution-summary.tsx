export function ProviderProductVariantResolutionSummary({
  visible,
  statusLabel,
  candidateLabels,
}: Readonly<{
  visible: boolean;
  statusLabel: string;
  candidateLabels: readonly string[];
}>) {
  if (!visible) {
    return null;
  }

  const isAmbiguous = statusLabel === "Ambiguë";

  return (
    <section
      aria-labelledby="provider-variants-title"
      className={`mt-5 rounded-2xl border p-5 ${
        isAmbiguous
          ? "border-amber-400/50 bg-amber-400/10"
          : "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3
          id="provider-variants-title"
          className="text-base font-bold text-[var(--byfpv-text)]"
        >
          Variantes fournisseur
        </h3>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            isAmbiguous
              ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
              : "border-[var(--byfpv-border)] text-[var(--byfpv-muted)]"
          }`}
        >
          {statusLabel}
        </span>
      </div>
      {isAmbiguous ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-amber-200">
          <span aria-hidden="true">⚠ </span>
          Plusieurs variantes techniques détectées
        </p>
      ) : null}
      {candidateLabels.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {candidateLabels.map((candidate) => (
            <li
              key={candidate}
              className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] px-4 py-3 text-sm font-semibold text-[var(--byfpv-text)]"
            >
              {candidate}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function ProviderProductHistoricalExtractionWarning({
  visible,
}: Readonly<{ visible: boolean }>) {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-400/50 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100"
    >
      <p className="font-bold text-amber-200">
        <span aria-hidden="true">⚠ </span>
        Extraction historique — variante fournisseur non résolue.
      </p>
      <p className="mt-1">
        Ces valeurs ne constituent pas une configuration technique publiable.
      </p>
    </div>
  );
}
