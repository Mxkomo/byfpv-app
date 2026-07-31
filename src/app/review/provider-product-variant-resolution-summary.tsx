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

  return (
    <div className="mt-5 border-t border-zinc-100 pt-4">
      <h3 className="text-sm font-semibold text-zinc-950">
        Variantes fournisseur
      </h3>
      <p className="mt-1 text-sm font-medium text-zinc-700">{statusLabel}</p>
      {candidateLabels.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {candidateLabels.map((candidate) => (
            <li key={candidate}>{candidate}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ProviderProductHistoricalExtractionWarning({
  visible,
}: Readonly<{ visible: boolean }>) {
  if (!visible) {
    return null;
  }

  return (
    <p
      role="alert"
      className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950"
    >
      Extraction historique — variante fournisseur non résolue. Ces valeurs ne
      constituent pas une configuration technique publiable.
    </p>
  );
}
