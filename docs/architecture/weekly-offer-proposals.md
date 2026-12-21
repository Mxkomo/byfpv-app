# Propositions d'offres hebdomadaires

Chaque lundi à 7 h UTC, l'Action `weekly-offer-proposals.yml` lit le cloud
(clé publique, lecture seule), cherche des annonces AliExpress pour les fiches
qui n'ont plus d'offre proposable et dépose un artefact `offer-proposals`
(JSON + résumé). Elle n'écrit rien dans le cloud et ne publie rien. En cas
d'échec, elle ouvre une issue « Propositions d'offres : échec » (e-mail
GitHub).

Une offre est proposable si elle est FR, chiffrée, pas déclarée retirée et
relue il y a moins de 7 jours (sinon le site la masque déjà).

## Marche à suivre, chaque semaine

1. Lire le résumé du run : GitHub → Actions → « Propositions hebdomadaires… »,
   ou `gh run list --workflow weekly-offer-proposals.yml -L 1`.
2. Télécharger le fichier :
   `gh run download --name offer-proposals --dir /tmp/offer-proposals`
3. Simuler puis importer en local (tout arrive « à valider ») :
   `npm run offers:import-proposals -- --file /tmp/offer-proposals/offer-proposals.json`
   puis la même commande avec `--apply`.
4. Valider / refuser dans `/review/offers` (et le contenu des lots
   hélices / moteurs).
5. Export SQL habituel, puis l'appliquer au cloud en dernière étape :
   `node --env-file=.env.local --import tsx scripts/export-catalog-cloud-sql.ts --out scripts/cloud/catalog-AAAA-MM-JJ.sql`

Une annonce déjà vue en local (en attente, acceptée ou refusée) n'est jamais
réimportée. Lancer l'Action à la main : `gh workflow run weekly-offer-proposals.yml`.

## Mise en place (une fois)

Secrets GitHub à ajouter en plus de ceux du rafraîchissement des prix :
`CLOUD_SUPABASE_URL` et `CLOUD_SUPABASE_PUBLISHABLE_KEY` (la clé publique
`sb_publishable_…`, jamais la clé service ni `DATABASE_URL`).
