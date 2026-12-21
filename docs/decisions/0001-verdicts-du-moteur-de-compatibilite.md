# 0001 — Cinq verdicts pour le moteur de compatibilité

- Date : 2026-08-04 (commit `df0f64f`, puis généralisé)
- Code : `src/features/compatibility/compatibility-verdict.ts`,
  `src/app/[locale]/builder/builder-compatibility-status.ts`

## Contexte

Le moteur vérifie des paires de composants : montage moteur ↔ frame,
plage de cellules batterie ↔ moteur, connecteur VTX ↔ antenne, nombre
d'UART du contrôleur de vol ↔ récepteur, VTX et GPS, etc. Il y a vingt
modules de règles dans `src/features/compatibility/`.

Au départ, chaque règle répondait seulement `compatible: true | false`. Elle
supposait que chaque champ lu était connu. Or beaucoup de fiches produit ne
donnent pas toutes les caractéristiques : le connecteur d'antenne d'un VTX,
le nombre d'UART d'une stack, le type de montage d'une hélice. Avec un champ
absent, une comparaison comme `cellules >= null` donne un résultat faux, sans
erreur visible. Trois imports ont buté sur ce problème. Pour passer la
validation, il aurait fallu soit inventer une valeur plausible, soit bloquer
l'import.

## Décision

Chaque règle renvoie un `CompatibilityCheckOutcome` avec l'un de ces verdicts :

| Verdict | Sens | Effet dans le Builder |
|---|---|---|
| `compatible` | Les données connues concordent. | Option sélectionnable. |
| `warning` | Ça fonctionne avec une réserve (adaptateur de connecteur, par exemple). | Sélectionnable, marquée « À vérifier ». |
| `incompatible` | Les données connues se contredisent. | Option rangée en fin de liste, non sélectionnable. |
| `missing-data` | Un champ nécessaire manque. La règle liste lesquels (`missingFields`). | Sélectionnable, marquée « À vérifier » ; le résultat du build dit « données manquantes ». |
| `unknown` | Réservé. Aucune règle ne le produit aujourd'hui. | — |

Pour une option, les verdicts se combinent ainsi : `incompatible` l'emporte,
puis `missing-data`, puis `warning`, puis `compatible`. Une donnée manquante
déclasse l'option sans jamais la bloquer : seule une vraie
incompatibilité rend une option non sélectionnable. Chaque résultat porte
un `code` stable, que `resolve-compatibility-message.ts` traduit en français
ou en anglais.

Une valeur saisie sans source (provenance `unsourced`, voir
[0002](0002-provenance-obligatoire-des-valeurs.md)) arrive dans le moteur
comme une donnée manquante.

## Alternatives écartées

- **Traiter l'absence comme incompatible.** Les fiches les moins bien
  documentées disparaîtraient, alors qu'elles conviennent peut-être, et
  l'utilisateur prendrait un trou de donnée pour une vraie incompatibilité.
- **Traiter l'absence comme compatible.** C'est la seule erreur dangereuse
  pour quelqu'un qui achète des pièces : une assurance qui ne repose sur rien.
- **Combler les trous avec des valeurs typiques** (« un VTX a presque
  toujours un connecteur MMCX »). Ce serait publier une donnée inventée,
  ce que tout le projet refuse.
- **Un score numérique de compatibilité.** Il serait impossible à expliquer
  ligne par ligne et masquerait quel champ pose problème.

## Conséquences

- Un champ du catalogue peut devenir nullable sans que le moteur mente. Les
  schémas Zod ont été assouplis champ par champ, à mesure que les imports
  révélaient des trous.
- L'interface doit afficher quatre états, pas deux. Le résultat d'un build
  complet suit la même règle : `incompatible`, sinon `missing-data`, sinon
  `compatible`.
- Les règles qui n'ont pas encore été migrées n'exposent que le booléen.
  `classifyCompatibilityResult` les lit sans erreur, mais elles ne peuvent
  pas dire « donnée manquante ».
- Chaque règle migrée a des tests dédiés à la branche `missing-data`, qui
  court-circuitent la validation Zod.
