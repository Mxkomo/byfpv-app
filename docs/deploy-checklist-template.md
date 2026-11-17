# Check-list de déploiement : <sujet> (préparée le AAAA-MM-JJ, rien n'est poussé)

Modèle de toute check-list `docs/deploy-checklist-AAAA-MM-JJ.md` : la copier,
remplir chaque section, garder les étapes **obligatoires** telles quelles.

## Ordre

1. **Migrations** (`supabase/migrations/…`), avec ce qui ne peut pas les faire
   échouer.
2. **Code** (commits), et pourquoi il passe avant ou après les données.
3. **Données** : `scripts/cloud/…sql`, chacun en **une seule instruction**
   exécutable telle quelle dans le SQL Editor (CTE avec `VALUES`, `update …
   returning`, `select` de contrôle ; ni `begin`/`commit`, ni table
   temporaire). Ce que le `select` final doit afficher.

## Vérifié avant de rendre la main

- Chaque script de données passé en local dans une transaction annulée, deux
  fois (le second passage dit « déjà fait »).
- …

## Après le déploiement

- [ ] Appliquer dans l'ordre ci-dessus ; noter la date et le résultat du
      `select` final de chaque script.
- [ ] **Obligatoire : contrôle de dérive local ↔ cloud des offres.**
      `npm run offers:cloud-drift` doit finir sans offre en dérive (code de
      sortie 0), ou chaque offre listée doit être expliquée ici (exportée par
      cette check-list, retirée en local, ou décision notée). Le même contrôle
      s'affiche en bandeau en haut de `/review`. Une offre acceptée en local
      et jamais exportée n'existe pas pour le site (2026-11-17 : 51 offres de
      variante acceptées les 5 et 6 novembre manquaient au cloud, l'export de
      l'étape 4 de `deploy-checklist-2026-11-05.md` n'ayant jamais été lancé).
- [ ] …

## Retour arrière

- …
