# Prototype d'extraction + jeu d'évaluation (pipeline de densification)

Rapports : `docs/densification-extraction-prototype-2026-10-04.md` (prototype),
`docs/densification-extraction-eval-100-2026-10-04.md` (parseurs de citation,
garde-fous, mesure sur 100 composants).

Prototype jetable de l'étape 2 du plan (`docs/component-scale-pipeline-design.md`, §3.2–3.3).
**N'écrit rien** dans le catalogue ni dans aucune base : il lit des pages,
appelle un modèle, vérifie, et compare à une vérité terrain. Le rapport avec les
chiffres est dans `docs/densification-extraction-prototype-2026-10-04.md`.

| Fichier | Rôle |
|---|---|
| `fetcher.ts` | Collecte polie : robots.txt (`User-agent: *`, Allow/Disallow, Crawl-delay ; 5xx = tout interdit), ≥ 10 s entre deux requêtes au même hôte, User-Agent identifiable, arrêt définitif sur 403/429 (hôte mémorisé dans `.cache/blocked-hosts.json`), cache disque. |
| `documents.ts` (+ `src/server/source-pages/`) | Texte normalisé + sha256. Shopify : `/products/<handle>.json` (titre + `body_html` + variantes structurées). HTML : contenu principal. |
| `sources.json` | 102 pages sources (100 composants) avec l'identité de chaque cible ; les 69 `N*` (`heldOut`) ont servi de jeu tenu à l'écart. |
| `dataset.json` | Vérité terrain par source, dans le vocabulaire des parseurs, avec les pièges et les écarts fiche/source. |
| `src/server/spec-quote-verification/fields.ts` | Champs évalués : seulement ceux qui ont un parseur existant. La bande des antennes est une plage MHz `frequencyRangeMhz` depuis le 2026-10-05 (format du moteur de compatibilité). |
| `extract.ts` | Appel modèle (`claude -p`, schéma JSON strict, sans outils) : `{value, quote}` par champ + `targetVariant`. `fieldProposal` relit en plage la citation des sorties en cache antérieures à `extract-v3` (bande en `frequencyMhz`), sans nouvel appel. |
| `src/server/spec-quote-verification/verifier.ts` | Vérificateur : présence de la citation, recalcul par le parseur existant sur la citation seule, bornes, et (mode strict) épinglage sur la variante. |
| `run-eval.ts` | Baseline règles seules + extraction IA + vérification, notation. Sorties brutes en cache dans `results/raw/`. |
| `shopify-variants.ts` | Point 4 : lecture des variantes Shopify structurées. |
| `src/server/spec-quote-verification/attribution-guards.ts` | Garde-fous d'attribution (page invalide, clé de variante, version, sections, conflits). |
| `weight-bug-scan.ts` | Scan en lecture seule du bug de poids sur la base locale. |
| `adversarial.ts` | Affirmations délibérément fausses appuyées sur de vraies citations, pour mesurer ce que le vérificateur laisse passer. |

```bash
node --import tsx experiments/densification-extraction/collect.ts           # collecte (cache ensuite)
node --import tsx experiments/densification-extraction/run-eval.ts --models sonnet,opus --runs 2               # parseurs d'origine
node --import tsx experiments/densification-extraction/run-eval.ts --models opus --runs 2 --parsers quote      # parseurs de citation + garde-fous
node --import tsx experiments/densification-extraction/shopify-variants.ts
node --import tsx experiments/densification-extraction/adversarial.ts --parsers quote
npx vitest run experiments/densification-extraction
```

`.cache/` (pages téléchargées) n'est pas versionné : relancer `collect.ts`
re-télécharge les pages au même débit. Les pages ont pu changer depuis le
2026-10-04 ; l'URL, le statut et le sha256 du texte utilisé pour chaque source
sont dans `results/summary.json` (`documents`).
