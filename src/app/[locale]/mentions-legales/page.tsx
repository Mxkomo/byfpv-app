import type { Metadata } from "next";
import { Link } from "../../../i18n/navigation";
import { LegalPageSection } from "../../legal-page-section";

export const metadata: Metadata = {
  title: "Mentions légales | ByFPV",
  description: "Mentions légales du site ByFPV.",
  robots: { index: false, follow: true },
};

export default function MentionsLegalesPage() {
  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/"
            className="text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline"
          >
            Retour à l’accueil
          </Link>
          <h1 className="mt-4 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            Mentions légales
          </h1>
        </header>

        <LegalPageSection title="Éditeur du site">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">Nom</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                ByFPV
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">Contact</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                <a
                  href="mailto:contact@byfpv.app"
                  className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
                >
                  contact@byfpv.app
                </a>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-[var(--byfpv-muted)]">Nature</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                Site édité à titre personnel, non commercial
              </dd>
            </div>
          </dl>
        </LegalPageSection>

        <LegalPageSection title="Hébergement">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">Hébergeur</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                Vercel Inc.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--byfpv-muted)]">Site</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                <a
                  href="https://vercel.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
                >
                  vercel.com
                </a>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-[var(--byfpv-muted)]">Adresse</dt>
              <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                440 N Barranca Ave #4133, Covina, CA 91723, États-Unis
              </dd>
            </div>
          </dl>
        </LegalPageSection>

        <LegalPageSection title="Liens affiliés">
          <p>
            Ce site participe au programme d’affiliation AliExpress. Certains
            liens présents sur ce site sont des liens affiliés : si vous
            achetez un produit via ces liens, nous pouvons percevoir une
            commission, sans coût supplémentaire pour vous. Cela nous permet
            de maintenir et améliorer le service gratuitement.
          </p>
        </LegalPageSection>

        <LegalPageSection title="Propriété intellectuelle">
          <p>
            Le contenu de ce site (textes, données techniques, organisation
            du catalogue) est la propriété de ByFPV. Les marques et noms de
            produits mentionnés appartiennent à leurs propriétaires
            respectifs.
          </p>
        </LegalPageSection>
      </section>
    </main>
  );
}
