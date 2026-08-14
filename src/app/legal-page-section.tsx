import type { ReactNode } from "react";

export function LegalPageSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5 sm:p-6">
      <h2
        className="text-xl font-bold"
        style={{ color: "var(--byfpv-accent)" }}
      >
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-6 text-[var(--byfpv-muted)]">
        {children}
      </div>
    </section>
  );
}
