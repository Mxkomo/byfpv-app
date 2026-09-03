import type { Metadata } from "next";
import { Link } from "../../../i18n/navigation";
import { LegalPageSection } from "../../legal-page-section";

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
            ByFPV collecte uniquement les données nécessaires au
            fonctionnement du service :
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Adresse email et mot de passe (hashé) lors de la création d’un
              compte
            </li>
            <li>Pseudo, style de vol et pays si renseignés dans le profil</li>
            <li>Configurations de drones sauvegardées</li>
          </ul>
        </LegalPageSection>

        <LegalPageSection title="Utilisation des données">
          <p>Ces données sont utilisées uniquement pour :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Permettre la connexion à ton compte</li>
            <li>
              Sauvegarder et synchroniser tes configurations entre appareils
            </li>
            <li>
              Personnaliser ton expérience (pseudo affiché dans l’interface)
            </li>
          </ul>
        </LegalPageSection>

        <LegalPageSection title="Conservation des données">
          <p>
            Tes données sont conservées tant que ton compte est actif. Tu
            peux demander la suppression de ton compte et de toutes tes
            données à tout moment en écrivant à{" "}
            <a
              href="mailto:contact@byfpv.app"
              className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
            >
              contact@byfpv.app
            </a>
            .
          </p>
        </LegalPageSection>

        <LegalPageSection title="Tes droits">
          <p>Conformément au RGPD, tu disposes des droits suivants :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Droit d’accès à tes données</li>
            <li>Droit de rectification</li>
            <li>Droit à l’effacement (« droit à l’oubli »)</li>
            <li>Droit à la portabilité</li>
          </ul>
          <p>
            Pour exercer ces droits :{" "}
            <a
              href="mailto:contact@byfpv.app"
              className="text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
            >
              contact@byfpv.app
            </a>
          </p>
        </LegalPageSection>

        <LegalPageSection title="Stockage local">
          <p>
            Si tu utilises le configurateur sans créer de compte, tes
            configurations de drones sont sauvegardées uniquement dans le
            stockage local de ton navigateur (localStorage) et ne sont
            jamais transmises à nos serveurs. Si tu es connecté, tes
            configurations sauvegardées sont également synchronisées avec
            nos serveurs pour être retrouvées sur tous tes appareils.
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
