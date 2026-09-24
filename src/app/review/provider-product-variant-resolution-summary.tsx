export function ProviderProductVariantResolutionSummary({
  visible,
  statusLabel,
  candidates,
  providerProductId,
  candidateSelectionEnabled,
  resolveAction,
  cancelAction,
}: Readonly<{
  visible: boolean;
  statusLabel: string;
  candidates: readonly Readonly<{
    key: string;
    label: string;
    kvLabel: string;
    detailLabel: string;
    isSelected: boolean;
  }>[];
  providerProductId?: string;
  candidateSelectionEnabled?: boolean;
  resolveAction?: (formData: FormData) => void | Promise<void>;
  cancelAction?: (formData: FormData) => void | Promise<void>;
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
      {statusLabel === "Résolue" ? (
        <p className="mt-4 text-sm font-semibold text-[var(--byfpv-success)]">
          Variante sélectionnée
        </p>
      ) : null}
      {candidates.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {candidates.map((candidate) => (
            <li
              key={candidate.key}
              className={`rounded-xl border bg-[var(--byfpv-bg)] p-4 ${
                candidate.isSelected
                  ? "border-[var(--byfpv-success)]"
                  : "border-[var(--byfpv-border)]"
              }`}
            >
              <p className="text-lg font-bold text-[var(--byfpv-text)]">
                {candidate.kvLabel}
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--byfpv-muted)]">
                {candidate.detailLabel || "Détails non renseignés"}
              </p>
              {candidateSelectionEnabled && resolveAction && providerProductId ? (
                <form action={resolveAction} className="mt-4">
                  <input
                    type="hidden"
                    name="providerProductId"
                    value={providerProductId}
                  />
                  <input
                    type="hidden"
                    name="candidateKey"
                    value={candidate.key}
                  />
                  <button
                    type="submit"
                    disabled={candidate.isSelected}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-bold text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] disabled:cursor-not-allowed disabled:border-[var(--byfpv-success)] disabled:text-[var(--byfpv-success)]"
                  >
                    {candidate.isSelected
                      ? "Variante sélectionnée"
                      : "Choisir cette variante"}
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {statusLabel === "Résolue" && cancelAction && providerProductId ? (
        <form action={cancelAction} className="mt-4">
          <input
            type="hidden"
            name="providerProductId"
            value={providerProductId}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-danger)] px-4 py-2 text-sm font-bold text-[var(--byfpv-danger)] hover:bg-[var(--byfpv-surface-raised)]"
          >
            Annuler la résolution
          </button>
        </form>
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
