import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--byfpv-border)] bg-[var(--byfpv-surface)]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-1 px-4 py-3 text-center text-xs text-[var(--byfpv-muted)] sm:px-6">
        <p>
          Ce site contient des liens affiliés AliExpress.{" "}
          <Link
            href="/mentions-legales"
            className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
          >
            En savoir plus
          </Link>
        </p>
        <p>
          <Link
            href="/mentions-legales"
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            Mentions légales
          </Link>
          {" · "}
          <Link
            href="/confidentialite"
            className="underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            Politique de confidentialité
          </Link>
        </p>
      </div>
    </footer>
  );
}
