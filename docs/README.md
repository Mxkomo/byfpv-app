# Documentation

Le code est décrit dans [`ARCHITECTURE.md`](../ARCHITECTURE.md), et les choix
de conception dans [`decisions/`](decisions/). Ce dossier rassemble les
rapports écrits pendant le projet. Chacun est daté et décrit l'état du moment.

Les scripts de données ponctuels (`scripts/cloud/`, `scripts/session-*.sql`)
et les check-lists de déploiement datées ne sont pas publiés. Certains
rapports les citent par leur nom. Le jeu d'évaluation de l'extraction
(`experiments/densification-extraction/dataset.json`, `results/`) n'est pas
publié non plus : une partie vient de pages dont les conditions d'utilisation
interdisent la collecte automatique. Les rapports donnent les mesures. Leurs
exemples tirés de ces pages sont remplacés par la seule forme de la ligne
(`<poids>`, `<a>`…).

## Conception

- [Pipeline d'ajout de composants à grande échelle](component-scale-pipeline-design.md)
- [Revue semi-automatique](review-semi-automatic-design-2026-10-04.md) et ses pilotes ([moteurs](review-semi-automatic-pilot-2026-10.md), [antennes](review-semi-automatic-pilot-antennes-2026-10.md))
- [Publication revue → catalogue](review-candidate-publication-2026-10-07.md)
- [Refonte des filtres](filters-redesign-2026-11-02.md), avec sa [maquette statique](design/filters-2026-11-02/index.html)
- [Familles de produits](product-families-2026-10-31.md)
- [Modèle de check-list de déploiement](deploy-checklist-template.md)

## Extraction par modèle de langage : mesures

- [Prototype et jeu d'évaluation](densification-extraction-prototype-2026-10-04.md)
- [Parseurs de citation, garde-fous, mesure sur 100 composants](densification-extraction-eval-100-2026-10-04.md)
- [Second jeu tenu à l'écart](densification-extraction-heldout2-2026-10-04.md)
- [Bande des antennes en plage MHz](densification-antenna-frequency-range-2026-10-06.md)
- [Sources au texte anormalement court](source-pages-short-text-2026-10-05.md)

## Audits et lots de revue

- [Fiches en désaccord avec leur source](catalog-source-discrepancies-audit-2026-10-04.md)
- [Valeurs sourcées uniquement par des domaines exclus](sources-exclues-a-ressourcer-2026-11-04.md)
- [Lot antennes MMCX](review-lot-antennes-mmcx-2026-10.md), [segment tinywhoop 1S](review-lot-tinywhoop-1s-2026-11.md)
- [Test de charge du catalogue](catalog-load-test-2026-09-27.md)

## Offres et API AliExpress

- [Test de l'Advanced API](aliexpress-advanced-api-test-2026-10-12.md), [test de l'API SKU](aliexpress-sku-api-test-2026-11-05.md)
- [Offres manquantes du catalogue](offer-matching-catalog-2026-10-08.md), [corrections](offer-matching-corrections-2026-10-13.md)

## Imports bloqués faute de source fiable

- [Batterie 6S](battery-import-blocked-missing-specs.md), [caméra FPV](fpv-camera-import-blocked-missing-specs.md), [hélice 5 pouces](propeller-import-blocked-missing-specs.md), [VTX](video-transmitter-import-blocked-missing-specs.md)
- Champs non confirmés : [SoloGood F405 55A](fc-esc-stack-unconfirmed-specs.md), [SoloGood F722 60A](sologood-f722-60a-stack-unconfirmed-specs.md), [Diatone Mamba MK4 F722](diatone-mamba-mk4-f722-app-55a-unconfirmed-specs.md)

## Fonctionnalités

Le dossier [`architecture/`](architecture/) contient les notes de mise en œuvre
de chaque fonctionnalité : client et import AliExpress, contexte de marché,
revue et publication des produits fournisseurs, publication et retrait des
hélices, offres marchandes, propositions hebdomadaires.
