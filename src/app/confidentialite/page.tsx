import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageSection } from "../legal-page-section";

export const metadata: Metadata = {
  title: "Politique de confidentialité | ByFPV",
  description: "Politique de confidentialité du site ByFPV.",
  robots: { index: false, follow: true },
};

export default function ConfidentialitePage() {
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
            Politique de confidentialité
          </h1>
        </header>

        <LegalPageSection title="Données collectées">
          <p>
            ByFPV ne collecte aucune donnée personnelle. Aucun compte
            utilisateur n’est requis pour utiliser le service.
          </p>
        </LegalPageSection>

        <LegalPageSection title="Stockage local">
          <p>
            Pour améliorer votre expérience, le site utilise le stockage
            local de votre navigateur (localStorage) pour sauvegarder vos
            configurations de drones. Ces données restent sur votre appareil
            et ne sont jamais transmises à nos serveurs.
          </p>
        </LegalPageSection>

        <LegalPageSection title="Cookies">
          <p>
            Ce site n’utilise pas de cookies de tracking ou publicitaires.
            Vercel, notre hébergeur, peut collecter des données d’accès
            anonymisées à des fins de performance. Consultez la politique de
            confidentialité de Vercel pour plus d’informations.
          </p>
        </LegalPageSection>

        <LegalPageSection title="Contact">
          <p>
            Pour toute question :{" "}
            <a
              href="mailto:contact@byfpv.app"
              className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
            >
              contact@byfpv.app
            </a>
          </p>
        </LegalPageSection>
      </section>
    </main>
  );
}
