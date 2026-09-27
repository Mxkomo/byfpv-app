# Pipeline d'ajout de composants à grande échelle — conception

Rapport de conception, **aucune implémentation**. Objectif : passer de ~200
à ~1 000 composants avec le minimum de revue manuelle, sans jamais publier
de valeur inventée.

Mesures faites le 2026-09-27 sur la base **locale** (192 composants actifs).
La base locale n'est pas synchronisée avec le cloud (elle compte 76
composants sans offre, contre 13 annoncés côté cloud) : les ordres de
grandeur sont fiables, les chiffres exacts de couverture sont à relever sur
le cloud.

---

## 1. Résumé

- Le principe qui rend l'automatisation sûre : **l'IA ne fournit jamais une
  valeur, seulement un candidat accompagné d'une citation**. Un vérificateur
  déterministe (i) retrouve la citation dans le texte téléchargé et
  (ii) **recalcule la valeur à partir de la citation** avec les parseurs
  existants (`spec-rules-v2`). Si l'une des deux étapes échoue, la valeur
  devient `null`. Le modèle peut donc faire baisser le rappel, mais pas
  introduire une valeur que la source ne contient pas. Le choix du modèle
  devient une question de coût et de rappel, plus une question de sûreté.
- Il reste un risque, que la vérification ne supprime pas : une citation
  exacte peut provenir d'une mauvaise fiche ou d'une mauvaise variante, ou
  d'une erreur du fabricant. On le couvre avec quatre mesures : vérifier que
  la citation se trouve bien dans la section du produit, exiger deux sources
  concordantes, bloquer la publication automatique sur les axes de variante,
  et contrôler un échantillon.
- Quatre **prérequis bloquants** sont à lever avant de grossir (§2.3) :
  - la lecture des offres n'est pas paginée : au-delà de 1 000 lignes, la
    troncature est silencieuse ;
  - un `.in("id", …)` sur toutes les offres dépassera la limite de longueur
    d'URL, et l'erreur est avalée : **tous les prix disparaissent sans
    alerte** ;
  - le catalogue complet est sérialisé deux fois par page Builder ;
  - `/components` pèse déjà 1,6 Mo de HTML.
- Coût API Claude estimé pour 1 000 composants : **~70–140 $ avec
  Claude Opus 5 en Batch**. Prévoir un budget de 150–300 $ avec les
  relances. C'est environ 2,5 × moins avec Sonnet 5 (§7).
- Revue humaine estimée : de **~20–40 min par composant aujourd'hui** à
  **~2–4 min en moyenne**, soit ~35–65 h pour 1 000 composants au lieu de
  330–670 h. Ces chiffres sont des hypothèses, à mesurer à l'étape 3 (§9).
- Effort total estimé : **~22–30 jours de développement**, en 10 étapes
  livrables séparément.

---

## 2. Diagnostic du pipeline actuel

### 2.1 Deux chemins d'ajout coexistent

**A. Le pipeline formel** (`private.*`, UI `/review`) :

```text
API AliExpress affiliée → provider_products (+ snapshots)
→ classification rules-v1 → extraction spec-rules-v2
→ revue humaine (approved / rejected) → structured spec source (saisie manuelle)
→ garde-fous qualité par catégorie → publication transactionnelle
→ component_market_offers (rafraîchies chaque jour par GitHub Action)
```

Ce chemin est solide sur l'audit : événements immuables, transactions,
idempotence. Localement : 202 produits fournisseur, 123 publications
actives.

Ses limites pour le passage à l'échelle :

- **L'extraction automatique ne lit que le titre AliExpress.** Elle se
  limite à l'allowlist `product_title` et aux deux champs de catégorie. La
  plupart des champs dont dépend la compatibilité (`uart_count`, entraxes de
  fixation, plage de cellules, connecteur d'antenne du VTX, largeur caméra)
  n'apparaissent jamais dans un titre : ils sont **saisis à la main** dans
  le formulaire structured spec source.
- **Une seule source est possible : AliExpress.** Aucune page fabricant ou
  revendeur n'est ingérée par programme.
- **Les variantes ne sont pas modélisées en pratique.** La table
  `private.provider_product_variants` est vide, et les 169 offres sont en
  `offer_scope = 'listing'`. C'est exactement ce qui rend possible le cas
  Cherry II : une annonce, plusieurs connecteurs, un seul prix affiché.
- La contrainte `unique(provider_product_id)` interdit de générer plusieurs
  composants à partir d'une même annonce, ce qui est pourtant nécessaire
  pour une annonce multi-variantes.

**B. Le chemin « session SQL »** (`scripts/session-*.sql`) : des fiches
écrites à la main et insérées **directement** dans `public.components`,
avec les sources citées en commentaire SQL. 79 des 192 composants actifs
n'ont aucune ligne de publication. Ce chemin est rigoureux sur le fond (les
sources sont citées et les champs non documentés restent `null`), mais :

- les citations ne sont vérifiées par aucun programme : elles ne vivent
  qu'en commentaire ;
- les prix sont **figés et jamais rafraîchis** (voir l'avertissement dans
  `session-seed-video-antenna-cherry-2-prices-2026-09-19.sql`) ;
- les images sont liées directement depuis les CDN des revendeurs (wrekd,
  rushfpv, racedayquads…), ce qui est fragile et juridiquement flou (§5) ;
- ce chemin contourne les garde-fous et le journal d'audit de la
  publication ;
- chaque fiche demande une session complète : recherche, lecture, saisie,
  vérification de l'image, écriture du SQL.

**Ce qu'il faut réutiliser :**

- le modèle de données `private.*` ;
- les schémas Zod `*SpecificationsSchema` ;
- les parseurs `spec-rules-v2` (connecteurs, fréquences, KV, courants…) ;
- les garde-fous `*-publication-quality` ;
- les services de publication et de retrait ;
- le registre générique de publication ;
- le script de rafraîchissement des offres ;
- `reencode-user-photo` (sharp, retrait des métadonnées EXIF) ;
- la limitation de débit en base (`rate-limit`).

L'objectif est de **remplacer le chemin B** par un pipeline qui produit les
mêmes preuves, mais vérifiées par programme et passant par le chemin A.

### 2.2 Couverture actuelle (base locale)

| Catégorie | Actifs | Champs dont dépend la compatibilité |
|---|---:|---|
| video-antenna | 27 | `connector_type`, `frequency_band` |
| video-transmitter | 20 | `video_system`, `frequency_band`, `antenna_connector`, `min/max_battery_cells`, `power_source`, `uart_count_required` |
| frame | 18 | `motor_mount_patterns_mm`, `max_prop_size_inches`, `camera_widths_mm`, `digital_vtx_mount_patterns_mm` |
| propeller | 17 | `diameter_inches`, `mount_type` |
| motor | 17 | `mount_pattern_mm`, `propeller_mount_type`, `min/max_battery_cells` |
| flight-controller | 16 | `min/max_battery_cells`, `motor_output_count`, `mount_pattern_mm`, `uart_count` |
| fpv-camera | 16 | `video_system`, `camera_width_mm` |
| gps-module | 16 | `uart_count_required` |
| esc | 13 | `min/max_battery_cells`, `motor_output_count`, `mount_pattern_mm` |
| battery | 12 | `cell_count` |
| radio-receiver | 11 | `uart_count_required` |
| buzzer | 11 | aucun |
| digital-vtx-system | 1 | `mount_pattern_mm` |
| fc-esc-stack (bundles) | 9 | ceux du FC et de l'ESC |

Cette colonne, extraite de `src/features/compatibility/*-compatibility.ts`,
définit **l'ensemble minimal de champs à prouver pour publier
automatiquement** (principe 2). Tous les autres champs sont secondaires et
ne bloquent pas la publication (principe 3).

Images : 116 sont liées à `ae-pic-a1.aliexpress-media.com`, 72 composants
n'ont pas d'image, et 7 pointent vers des CDN de revendeurs.

### 2.3 Prérequis techniques : état mesuré

**a) Pagination au-delà de 1 000 lignes : aucun `.range()` dans le code.**
Le fichier `supabase/config.toml` ne surcharge pas `max_rows`, donc la
valeur par défaut de PostgREST s'applique : 1 000 lignes, **tronquées sans
erreur**.

- *Risque immédiat* : `selectComponentOfferRows({ market })`, dans
  `src/server/builder-public-market-offers/postgres-builder-public-market-offers-repository.ts:43`,
  lit **toutes** les offres d'un pays sans `order` ni `range`. Avec
  1 000 composants et plusieurs offres par composant, on dépasse 1 000
  lignes : les prix d'une partie arbitraire des composants disparaissent.
- Les getters par catégorie (`get-*.ts`) ne dépasseront pas 1 000 lignes
  par catégorie à court terme. Il faut quand même les protéger, sans quoi un
  jour une catégorie sera tronquée en silence.

**b) `.in()` trop long.** Juste après, la même fonction appelle
`.in("id", componentIds)` avec **tous** les identifiants distincts de
composant qui ont une offre (119 aujourd'hui). Chaque UUID fait
~37 octets encodé, soit ~37 Ko d'URL pour 1 000 identifiants. Les passerelles
(Kong, CDN) refusent généralement bien avant ; le seuil exact reste à
mesurer sur le cloud.

L'erreur remonte jusqu'à `loadMarketOffersSafely()` (`builder/page.tsx`),
qui l'attrape et renvoie `{}`. **Résultat : tous les prix du Builder
disparaissent, sans aucune alerte.** C'est la même classe de panne que
« une offre invalide efface tous les prix », déjà observée. Autres appels à
`.in()` : `get-fc-esc-stacks.ts:286`, sans danger aux volumes prévus.

**c) Poids du catalogue côté client**, mesuré sur `next dev` le
2026-09-27, avec 192 composants :

| Page | HTML | gzip | Extrapolation à 1 000 composants (linéaire) |
|---|---:|---:|---|
| `/builder` | 444 Ko | 79 Ko | ~2,3 Mo / ~410 Ko gz |
| `/builder/select/motor` | 451 Ko | — | idem |
| `/builder/components/motor/<slug>` | 404 Ko | — | idem, **pour afficher un seul composant** |
| `/components` | 1,6 Mo | 134 Ko | **~8 Mo** / ~700 Ko gz |

- `builder/layout.tsx` charge le catalogue complet et le passe à trois
  composants client. Chaque page charge ensuite le catalogue **une seconde
  fois**. Un champ de spécification des antennes apparaît 54 fois pour
  27 antennes : le catalogue est bien sérialisé en double.
- `loadBuilderCatalogs()` n'est pas mémoïsée (aucun `cache()`). Elle
  appelle 15 getters à 2 requêtes chacun, dans le layout puis dans la page.
  *Correction du 2026-09-27 (mesure)* : la mémoïsation automatique de
  `fetch` par Next dédupliquait déjà les appels identiques, soit **33
  requêtes** PostgREST par page Builder et non ~60. En revanche, chaque appel
  analysait sa propre copie, d'où le catalogue en double dans le payload.
  Voir `catalog-load-test-2026-09-27.md`.

**d) Temps de chargement.** 0,23–0,5 s en local pour le Builder et 1,2 s
pour `/components`. Ce temps croît avec le volume sérialisé, et le nombre
de requêtes s'additionne à la latence vers le cloud.

---

## 3. Architecture proposée

```text
            ┌──────────────── liste de cibles priorisée (§6) ─────────────────┐
            ▼                                                                   │
[1] Registre des sources ── source_domains (autorisé ? délai, droits image, CGU relues le …)
            │
[2] Collecte polie ──► private.source_documents (url, domaine, sha256, texte normalisé, fetched_at)
            │            adaptateurs : shopify-json · html-fabricant · aliexpress-api
            ▼
[3] Extraction IA (Batch API, 1 requête par document × catégorie)
            │  sortie structurée stricte : { champ: { value | null, quote | null } }
            ▼
[4] VÉRIFICATEUR DÉTERMINISTE ──► private.spec_claims (verified | rejected + raison)
            │  (a) citation ⊂ texte normalisé   (b) valeur = parse(citation)
            │  (c) citation dans la portée produit/variante   (d) bornes du schéma Zod
            ▼
[5] Consolidation par champ : proved-manufacturer | proved-2-sources | proved-1 | conflict | missing
            ▼
[6] Garde-fous : schéma, EUR, image, doublon, domaine, garde-fous qualité existants
            ▼
[7] Décision ──► auto-publication (services de publication existants, created_by = pipeline:vN)
            └──► file de revue : seuls les champs en conflit ou manquants, validables par lots
            ▼
[8] Rattachement AliExpress avec score ──► component_market_offers (variant si nécessaire)
            ▼
[9] Contrôle qualité : échantillonnage aléatoire + « signaler une erreur » ──► pause par catégorie
```

### 3.1 Collecte (étapes 1–2)

- **`source_domains`** : une ligne par domaine, avec `allowed`,
  `crawl_delay_s`, `terms_url`, `terms_reviewed_at`, `image_policy`
  (`none | hotlink-affiliate | rehost-permitted`) et `currency`. **Aucun
  domaine n'est collecté sans une ligne `allowed = true`**, ce qui en fait
  une décision humaine tracée.
- **Fetcher unique** :
  - lecture et respect de `robots.txt` ;
  - `Crawl-delay` respecté, avec au minimum 1 requête / 10 s par domaine
    par défaut ;
  - `ETag` et `If-Modified-Since` ;
  - User-Agent identifiable, par exemple
    `ByFPVBot/1.0 (+https://www.byfpv.com/bot)` ;
  - arrêt sur 403 ou 429.
- **Adaptateur Shopify** : `/products.json?limit=250&page=N` pour
  l'inventaire, puis `/products/<handle>.json` par produit. Cet endpoint
  fournit `body_html`, `vendor`, `variants` (titre d'option, `sku`,
  `price`, `available`) et `images`. Mesuré sur hglrc.com : 160 produits,
  ~3 variantes par produit, `body_html` d'environ 800 caractères de texte en
  moyenne. C'est une entrée très peu coûteuse.
  - **Attention à la devise** : `products.json` ne l'indique pas. Il faut la
    lire sur la boutique (`Shopify.currency.active` dans le HTML) ou la
    fixer dans `source_domains.currency`. Seul l'EUR alimente les prix
    (garde-fou).
- **Adaptateur HTML fabricant** : extraction du texte principal. Les
  tableaux HTML sont convertis en lignes « clé : valeur » avant
  normalisation, pour que les citations restent retrouvables.
  **Limite connue** : beaucoup de fabricants publient leurs tableaux de
  caractéristiques *en image*. Sans texte, pas de citation, donc `null` et
  passage en file de revue. On ne fait pas d'OCR dans la v1 : ce serait une
  nouvelle source d'erreurs.
- **On conserve le texte normalisé et son sha256**, pas le HTML brut. Cela
  suffit pour la vérification et l'audit, et permet de rejouer le
  vérificateur sans nouvelle collecte.

### 3.2 Extraction IA (étape 3)

- **Une requête par (document, catégorie).** Le prompt système et le schéma
  de la catégorie sont générés à partir du `*SpecificationsSchema` Zod
  existant et mis en cache (prompt caching). Le document forme la partie
  variable.
- **Sortie structurée stricte.** Chaque champ vaut
  `{ value, quote, variant_hint }` ou `null`. Consigne explicite : *recopier
  mot pour mot le fragment le plus court qui contient la valeur ; `null` si
  la page ne l'énonce pas ; ne jamais déduire*.
- Tout passe par la Batch API, qui coûte 50 % moins cher et dont la latence
  est sans importance ici. On versionne `prompt_version` et `model` sur
  chaque claim.
- La fonction *citations* native de l'API (`cited_text` avec offsets) est
  une alternative. Elle est incompatible avec la sortie structurée et plus
  difficile à relier à un champ. Comme la vérification se fait de toute
  façon côté serveur, le couple sortie stricte + vérificateur maison est
  plus simple.

### 3.3 Vérificateur (étape 4) — le cœur

Pour chaque claim :

1. **Présence** : la citation, normalisée, doit être une sous-chaîne du
   texte normalisé du document. Normalisation : NFKC, espaces compactés,
   guillemets et `×`/`x` unifiés, casse ignorée.
2. **Recalcul** : le parseur du champ, appliqué **à la citation seule**,
   doit redonner exactement la valeur annoncée. Exemples : `"1750KV"` donne
   `kv = 1750` ; `"Input connector: UFL"` donne `u.fl` ; `"2-6S"` donne
   `min = 2` et `max = 6`. On réutilise les parseurs `spec-rules-v2` et on
   ajoute un parseur par champ lié à la compatibilité. **Un champ sans
   parseur ne peut pas être publié automatiquement.** Cela empêche le cas
   où le modèle cite `"2207"` en inventant `kv = 2207`.
3. **Portée** :
   - la citation doit venir de la section du produit (le `body_html` de ce
     produit, pas un bloc « produits similaires ») ;
   - pour un axe de variante (connecteur, KV, nombre de cellules, taille),
     la valeur doit être cohérente avec le titre d'option de la variante
     visée ;
   - une citation qui énumère plusieurs valeurs (`"SMA/UFL/MMCX"`) prouve
     une *plage d'options*, jamais la valeur d'une variante précise.
4. **Bornes** : la valeur doit satisfaire le schéma Zod et des plages de
   plausibilité (1–8S, 1000–60000 KV…).

Un échec, quel qu'il soit, rejette le claim et le champ devient `null`. La
raison est stockée : elle alimente la file de revue.

**Dérivations par règle.** Certaines valeurs viennent d'un fait de
protocole et non d'une citation (CRSF, SmartAudio ou SBUS impliquent
1 UART : c'est déjà la pratique du projet). Elles sont admises avec la
provenance `rule:<id>`, à partir d'une valeur *citée et vérifiée* (le
protocole). La règle est versionnée et testée ; elle n'est jamais générée
par l'IA.

**« Non applicable » est distinct de « manquant ».** Par exemple, un VTX
alimenté en 5 V par BEC n'a pas de plage de cellules. Le schéma doit
permettre `not-applicable` sans bloquer, ce qui généralise la décision déjà
prise pour les buzzers et les VTX 5 V.

### 3.4 Consolidation et décision (étapes 5–7)

Statut de chaque champ lié à la compatibilité :

| Statut | Condition |
|---|---|
| `proved-manufacturer` | ≥1 claim vérifié sur le domaine officiel de la marque, aucun claim vérifié contradictoire |
| `proved-2-sources` | ≥2 claims vérifiés concordants sur 2 domaines enregistrés différents, aucune contradiction |
| `proved-1` | un seul claim vérifié, sur un revendeur |
| `conflict` | ≥2 claims vérifiés qui divergent |
| `missing` | aucun claim vérifié |

**Publication automatique** si les cinq conditions sont réunies :

- tous les champs liés à la compatibilité sont `proved-manufacturer` ou
  `proved-2-sources` ;
- aucun champ n'est en `conflict`, y compris parmi les champs secondaires ;
- tous les garde-fous passent ;
- la catégorie a l'auto-publication activée (drapeau par catégorie) ;
- la catégorie n'est pas en pause (§3.6).

Dans tous les autres cas, le composant va en file de revue.

- `proved-1` n'est pas publié automatiquement au départ. On pourra
  l'autoriser plus tard pour les revendeurs dont le taux d'erreur mesuré en
  contrôle qualité est très bas.
- Nuance sur la notion de « deux sources » : les revendeurs recopient
  souvent le texte du fabricant. Deux copies concordantes confirment la
  transcription, pas la vérité. C'est acceptable dans la mesure où c'est
  aussi le niveau de preuve actuel des fiches « session SQL ».

**Garde-fous** (tous bloquants) :

- schéma Zod de la catégorie ;
- garde-fous qualité existants (`placeholder-brand`,
  `category-title-conflict`…) ;
- accord entre la catégorie extraite et le classifieur `rules-v1` ;
- prix en EUR uniquement, sinon composant publié sans prix mais jamais
  converti automatiquement ;
- image valide : HTTP 200, `image/*`, ≥ 400 px, hash différent d'un
  placeholder connu ;
- domaine autorisé ;
- **dédoublonnage** : marque + modèle normalisés + clé de variante, contre
  `components`, `component_slug_aliases` et les identifiants externes
  (`sku`, `external_product_id`).

**Description** : générée par un gabarit à partir des champs prouvés (comme
les descriptions actuelles). On ne copie jamais la description de la
source, pour des raisons de droit d'auteur, et on n'utilise pas de texte
libre produit par l'IA.

**Publication** : elle passe par les services existants.

- On crée une structured spec source avec `created_by = 'pipeline:vN'` et
  des références aux `spec_claims`, puis on applique la publication
  générique ou par catégorie.
- Il faut ajouter à la structured spec source un lien vers les preuves,
  soit une table `structured_spec_source_evidence` qui associe chaque champ
  à un `spec_claim_id`, pour que chaque valeur publique remonte jusqu'à sa
  citation.
- La contrainte `unique(provider_product_id)` doit évoluer vers une clé
  (produit source, variante) pour les produits multi-variantes. Le « produit
  fournisseur » peut alors être un produit Shopify et plus seulement une
  annonce AliExpress : le champ `provider` le permet déjà.

### 3.5 File de revue par lots

C'est une extension de `/review`, pas une nouvelle interface.

- Chaque carte n'affiche **que** les champs `conflict` et `missing`, avec
  pour chaque candidat la citation en contexte (±100 caractères), le
  domaine, un lien vers la source et la raison du rejet éventuel.
- Actions disponibles par champ :
  - choisir un candidat vérifié ;
  - saisir une valeur, avec URL et citation obligatoires : on applique le
    même vérificateur sur un texte collé, pour que la saisie humaine reste
    elle aussi prouvée ;
  - marquer « non applicable » ;
  - rejeter le composant.
- **Lots** : on filtre par catégorie et par motif (par exemple « toutes les
  frames dont seul `camera_widths_mm` manque »). On peut valider en une fois
  N composants qui ont la même décision, ou les publier sans ce champ quand
  il est secondaire. Navigation au clavier.

### 3.6 Contrôle qualité

- **Échantillonnage** : 10 % des fiches auto-publiées, tirées au hasard et
  stratifiées par catégorie, avec au moins 5 fiches par vague et par
  catégorie. Elles sont re-vérifiées par un humain : il compare chaque
  champ lié à la compatibilité à la source.
  - Si le taux d'erreur dépasse 2 % sur une catégorie, l'auto-publication
    de cette catégorie est mise en pause jusqu'à correction.
  - On descend à 3 % d'échantillonnage une fois la qualité établie.
- **« Signaler une erreur »** sur chaque fiche :
  - nouvelle table `component_error_reports` (composant, champ optionnel,
    message, utilisateur facultatif) ;
  - limitation de débit via le module `rate-limit` existant, avec le même
    modèle RLS que `component_suggestions` ;
  - un signalement confirmé sur une fiche auto-publiée déclenche une
    re-vérification de la cohorte : même domaine, même `prompt_version` et
    même champ.

---

## 4. Sources

### 4.1 État relevé le 2026-09-27

| Domaine | Plateforme | robots.txt | `/products.json` | Crawl-delay | Remarque |
|---|---|---|---|---|---|
| hglrc.com | Shopify | ok | 200 | — | fabricant officiel |
| rushfpv.net | Shopify | ok | 200 | — | fabricant et boutique |
| wrekd.com | Shopify | ok | 200 | 10 s | revendeur US (USD) |
| racedayquads.com | Shopify | ok | 200 | 10 s | revendeur US (USD) |
| pyrodrone.com | Shopify | ok | 200 | — | revendeur US (USD) |
| shop.iflight.com | autre | ok | 404 | 10 s | fabricant, adaptateur HTML |
| geprc.com | autre | ok | 404 | — | fabricant, adaptateur HTML |
| foxeer.com | autre | ok | 404 | — | fabricant, adaptateur HTML |
| rotorama.com | autre | ok | 404 | — | revendeur FR (EUR) |
| getfpv.com | — | **403** | 403 | — | protection anti-bot : **à exclure** |

- Les `robots.txt` Shopify par défaut interdisent `/recommendations/products`
  et les tris `/collections/*sort_by*`, mais pas `/products.json` ni
  `/products/<handle>.json`.
- Aucun des `robots.txt` relevés ne cible ClaudeBot ou GPTBot. La collecte
  est cependant faite par *notre* robot, qui doit respecter
  `User-agent: *`.

### 4.2 Conditions d'utilisation (à trancher par domaine, avant activation)

Ce qui suit n'est pas un avis juridique.

- **Faits et droit sui generis** : les caractéristiques techniques sont des
  faits, non protégés par le droit d'auteur. En revanche, le droit *sui
  generis* des bases de données (directive 96/9/CE) protège contre
  l'extraction d'une *partie substantielle* d'une base. Extraire de façon
  ciblée et en faible volume quelques produits par boutique présente peu de
  risque ; aspirer tout le catalogue d'une boutique est à éviter.
  → On collecte **à partir de la liste de cibles**, pas des inventaires
  complets. L'inventaire `products.json` sert uniquement à trouver les
  identifiants (handles) des cibles.
- **CGU des boutiques** : beaucoup interdisent les « robots » ou le « data
  mining ». Il faut les relire une par une et consigner la décision dans
  `source_domains.terms_reviewed_at`. Pour les **fabricants**, une demande
  d'autorisation par e-mail (données et images) est simple et souvent bien
  accueillie, puisqu'elle leur apporte de la visibilité avec un lien
  d'achat. Ce serait la base la plus propre.
- **AliExpress** : uniquement via l'API affiliée, déjà en place. Pas de
  scraping de aliexpress.com.
- **Débit** : 1 000 composants × ~3 documents ≈ 3 000 requêtes, réparties
  sur une dizaine de domaines à 1 requête / 10 s par domaine. La collecte
  complète prend quelques heures, en tâche de fond.

### 4.3 Rattachement produit ↔ annonce AliExpress

On calcule un score de confiance à partir de critères **éliminatoires** et
de critères **pondérés**.

- **Éliminatoires** :
  - la marque doit apparaître dans le titre ou correspondre à la boutique ;
  - le modèle (tokens normalisés) doit être présent ;
  - aucune valeur contradictoire sur un axe de variante : un titre qui
    mentionne `MMCX` alors que la cible est en SMA, dans une annonce à
    variante unique, est éliminé.
- **Pondérés** :
  - la boutique est la boutique officielle de la marque ;
  - le prix est cohérent avec les sources, entre 0,3× et 1,5× le prix
    médian des revendeurs convertis ;
  - la catégorie AliExpress correspond ;
  - les images se ressemblent (hash perceptuel, en option).
- **Règle Cherry II** : si l'annonce couvre plusieurs valeurs d'un axe de
  variante lié à la compatibilité, l'offre **doit** être en
  `offer_scope = 'variant'`, rattachée au SKU correspondant. Sans données
  SKU fiables, on ne rattache pas automatiquement et le cas part en revue.
  Cela suppose d'ingérer les SKU. Il faut vérifier quel endpoint de l'API
  affiliée les expose : le schéma actuel ne lit qu'un `sku_id` optionnel.
- **Seuils** : score ≥ 0,9, variante résolue et prix en EUR : rattachement
  automatique. Entre 0,6 et 0,9 : file de revue, avec le candidat
  pré-sélectionné. En dessous de 0,6 : ignoré.

---

## 5. Images

- **Droits** :
  - **Photos de revendeurs** (wrekd, rushfpv…) : elles appartiennent au
    revendeur. Les lier directement n'est ni autorisé ni stable.
    **À supprimer progressivement.**
  - **Images AliExpress fournies par l'API affiliée** : leur usage pour
    promouvoir le produit dans le cadre du programme est l'usage prévu. À
    confirmer dans les conditions du programme, et à réserver aux
    composants qui ont une offre AliExpress.
  - **Images fabricant** : acceptables avec autorisation (voir la demande
    par e-mail au §4.2) ou kit presse.
  - **Sinon** : pas d'image, avec un placeholder par catégorie. On ne se
    rabat pas sur une image dont les droits sont douteux.
  - On consigne `image_source_url`, `image_license_basis` et
    `image_fetched_at`.
- **Rapatriement dans Supabase Storage** : faisable, avec la brique déjà en
  place (`sharp` et `reencode-user-photo`).
  - Chaîne : téléchargement ; validation (type MIME, dimensions, hash
    différent d'un placeholder) ; ré-encodage en WebP à 800 px, 320 px et
    96 px ; bucket public en lecture `component-images`, chemin
    `{component_id}/{sha256}-{w}.webp`.
  - Volume : environ 1 000 × ~80 Ko ≈ **80 Mo**, négligeable.
  - On pré-génère les vignettes avec sharp plutôt que d'utiliser les
    transformations d'image de Supabase, qui dépendent du plan.
  - Bénéfices :
    - la CSP n'a plus besoin de s'élargir à chaque nouvel hôte
      (`CATALOG_IMAGE_HOSTS` dans `next.config.ts`) : il suffit de l'origine
      Supabase ;
    - les cartes chargent une vignette de 320 px au lieu de l'image
      d'origine ;
    - les images ne disparaissent plus quand un CDN tiers change.
  - Réserve : rapatrier une image reste une reproduction. Il ne faut le
    faire que si `image_policy = rehost-permitted`. Pour AliExpress, le lien
    direct reste l'option par défaut tant que les conditions ne sont pas
    confirmées.

---

## 6. Priorisation

Score indicatif = **valeur pour la compatibilité** (nombre de règles où la
catégorie intervient) × **manque** (catégorie peu fournie) × **popularité**.

- **Indicateur de popularité** : un produit vendu par ≥3 boutiques suivies
  est populaire, et il fournit **au passage les deux sources concordantes**.
  Les tris « meilleures ventes » de Shopify sont interdits par
  `robots.txt`.

Ordre proposé :

1. **Les 13 composants sans offre (cloud)** : aucune nouvelle fiche, gain
   direct sur le prix total du Builder. C'est aussi **le banc d'essai du
   rattachement AliExpress** (§4.3), avant toute création.
2. **Catégories liées à beaucoup de règles et peu fournies** :
   - flight-controller : `uart_count` et la plage de cellules interviennent
     dans 5 règles ;
   - esc, battery, radio-receiver ;
   - fc-esc-stack et digital-vtx-system (DJI O4/O3, Walksnail, HDZero),
     très demandés et quasi vides.
3. **Le triangle frame ↔ moteur ↔ hélice**, par tailles de build courantes
   (5", 3,5", cinewhoop 2,5–3", 7").
4. **Variantes de gammes déjà présentes** : KV des moteurs, connecteurs des
   antennes et VTX. C'est peu coûteux, puisqu'on a déjà une fiche sœur
   vérifiée, mais les axes de variante imposent la vigilance du §3.3.
5. GPS, buzzers et caméras en dernier : faible valeur pour la compatibilité
   ou catégorie déjà correcte.

Répartition cible indicative sur 1 000 composants : moteurs 130, frames
100, FC 100, ESC 70, stacks 60, hélices 90, batteries 90, récepteurs 70,
VTX analogiques 60, systèmes VTX numériques 40, caméras 50, antennes 70,
GPS 40, buzzers 30.

---

## 7. Coût estimé de l'API Claude

Tarifs au 2026-06 (skill claude-api) :

| Modèle | Entrée | Sortie |
|---|---|---|
| Claude Opus 5 | 5 $ / M tokens | 25 $ / M tokens |
| Claude Sonnet 5 | 2 $ / M tokens | 10 $ / M tokens |
| Claude Haiku 4.5 | 1 $ / M tokens | 5 $ / M tokens |

La Batch API réduit ces tarifs de 50 %. Les lectures de cache coûtent
environ 0,1× le prix d'entrée.

Hypothèses par composant :

- ~2,5 documents : `body_html` Shopify d'environ 300 tokens, page fabricant
  nettoyée de 2 000 à 6 000 tokens ;
- prompt système et schéma d'environ 2 500 tokens, mis en cache ;
- ≈ 8 000 tokens d'entrée facturés plein tarif ;
- ≈ 1 500 tokens de sortie en JSON, plus 1 000 à 3 000 tokens de réflexion
  adaptative ;
- plus quelques petits appels (classification des candidats AliExpress).

| Modèle | Par composant (Batch) | 1 000 composants | Avec marge ×2 (relances, nouvelle version de prompt) |
|---|---:|---:|---:|
| Claude Opus 5 | ~0,07–0,14 $ | ~70–140 $ | **150–300 $** |
| Claude Sonnet 5 | ~0,03–0,06 $ | ~30–60 $ | 60–120 $ |
| Claude Haiku 4.5 | ~0,015–0,03 $ | ~15–30 $ | 30–60 $ |

**Recommandation** : se constituer un jeu d'évaluation à partir des fiches
existantes, vérifiées à la main. C'est une vérité terrain gratuite :
environ 100 composants retrouvés dans les sources. On y mesure le **rappel
par champ** de chaque modèle. Grâce au vérificateur, la précision ne dépend
pas du modèle ; chaque écart avec une fiche existante révèle en revanche un
bug du vérificateur ou une erreur de la fiche.

Le modèle par défaut est Claude Opus 5. Si l'évaluation montre que
Sonnet 5 ou Haiku 4.5 atteignent un rappel suffisant, le choix du modèle le
moins cher vous revient, sur la base de ces mesures. Dans tous les cas, le
coût reste marginal devant le temps humain économisé.

---

## 8. Plan par étapes

Chaque étape peut être livrée et vérifiée seule. Les étapes 0 à 3
n'écrivent rien de public.

| # | Étape | Contenu | Vérification | Effort |
|---|---|---|---|---|
| 0 | **Prérequis de passage à l'échelle** | Helper `selectAllPages` (`.order('id')` + boucle `.range()`), appliqué aux offres et aux getters ; remplacement du `.in(ids)` par une jointure embarquée (`components!inner(catalog_status)`) ou une vue SQL `active_component_market_offers` ; `cache()` React sur `loadBuilderCatalogs` et les getters (vérifier la mémoïsation et la mise en cache de Next 16 dans `node_modules/next/dist/docs/`) ; payload client allégé (champs de compatibilité et de carte seulement, fiche détail chargée à l'unité) ; `/components` paginé ou par onglet ; analyse ligne par ligne des offres (une ligne invalide n'efface plus tout) | Fixture locale de 1 200 composants et 3 000 offres (`is_fixture = true`) : tous les prix présents ; `/builder` ≤ 150 Ko gz ; nombre de requêtes par navigation divisé par ~2 ; tests unitaires de pagination au-delà de 1 000 | 3–4 j |
| 1 | Registre des sources et collecte | `source_domains`, fetcher poli (robots, délai, ETag, UA), `source_documents`, adaptateurs Shopify et HTML | Essai à blanc sur 3 domaines : journal des délais respectés, documents stockés avec sha256, aucune requête vers un domaine non autorisé | 2–3 j |
| 2 | Extracteur IA et vérificateur | Prompts par catégorie générés depuis Zod, sortie stricte, Batch API, `spec_claims`, parseurs par champ lié à la compatibilité | Jeu d'évaluation d'environ 100 fiches existantes : **0 valeur vérifiée contradictoire non expliquée**, rappel mesuré par champ et par modèle | 3–4 j |
| 3 | Consolidation, garde-fous, décision (essai à blanc) | Statuts par champ, garde-fous, dédoublonnage, rapport « auto-publiable / en revue et pourquoi » | Sur le jeu d'évaluation : aucune décision auto contredisant une fiche existante ; **mesure du taux d'auto-publication et de la répartition des motifs de revue** (données d'entrée du §9) | 2–3 j |
| 4 | Variantes | Modèle (produit source, variante), axes de variante par catégorie, portée des citations, évolution de `unique(provider_product_id)` | Cas Cherry II et Hammer Mini rejoués : 2 composants distincts, aucune valeur croisée entre variantes | 2 j |
| 5 | Images | Bucket, sharp (3 tailles), `image_license_basis`, CSP réduite ; migration progressive des images existantes | Images servies depuis Storage, poids des cartes mesuré, aucune image de revendeur liée directement | 2 j |
| 6 | Publication et file de revue par lots | Branchement sur les services de publication existants, table de preuves, extension de `/review` (champs en litige seulement, actions par lot), drapeau d'auto-publication par catégorie | Première vague de 50 composants, dont une partie auto-publiée ; chaque valeur publique remonte à une citation ; vérification FR/EN dans un vrai navigateur | 3–4 j |
| 7 | Rattachement AliExpress | Score, ingestion des SKU, offres `variant`, seuils | Les 13 composants sans offre : rattachements vérifiés à la main, **aucun faux positif** ; pas de rattachement automatique sur une annonce multi-variantes | 3 j |
| 8 | Contrôle qualité | Échantillonnage, écran de re-vérification, `component_error_reports` et bouton, pause automatique par catégorie | Signalement de test, puis re-vérification de la cohorte ; pause déclenchée par une erreur injectée | 2 j |
| 9 | Montée en charge par vagues | 50 → 200 → 500 → 1 000, chaque vague conditionnée par le taux d'erreur du contrôle qualité | Taux d'erreur < 2 % par catégorie à chaque vague | au fil de l'eau |

**Total : ~22–30 jours de développement** hors étape 9. L'étape 0 est
utile même sans le reste : elle protège déjà le site actuel contre la
disparition silencieuse des prix.

---

## 9. Temps de revue humaine par composant

**Aujourd'hui** (chemin « session SQL » et formulaire `/review`) : environ
**20–40 min** par composant. Ce chiffre est estimé à partir des fichiers de
session, sans chronométrage. Il couvre la recherche de 2 sources, la
lecture, la saisie champ par champ, la vérification de l'image et du stock,
puis l'écriture du SQL. Pour 1 000 composants, cela représente
**330–670 h**.

**Cible** : hypothèses à confirmer à l'étape 3.

| Cas | Part estimée | Temps humain |
|---|---:|---|
| Auto-publié | 40–60 % | 0, plus le contrôle qualité : 10 % × ~3 min ≈ 0,3 min en moyenne |
| En revue, 1 à 3 champs en litige ou manquants, citations affichées | 30–45 % | 1–3 min, traitable par lots |
| Cas difficile : specs en image, variante ambiguë, sources contradictoires | 10–15 % | 10–15 min, ou rejet |

**Moyenne : ~2–4 min par composant, soit ~35–65 h pour 1 000
composants**, plus le tri des signalements.

Le principal levier d'amélioration est la part de fabricants qui publient
leurs caractéristiques en texte plutôt qu'en image. Le second est
l'obtention d'autorisations fabricant, qui ouvrent à la fois les données et
les images.

---

## 10. Questions ouvertes

1. Quel endpoint de l'API affiliée AliExpress expose les SKU et leurs
   attributs ? Il conditionne l'étape 7.
2. Quelle est la position sur les revendeurs US (prix en USD) ? Proposition :
   sources de *specs* uniquement, jamais de prix.
3. Faut-il démarcher les fabricants (autorisation données et images) avant
   l'étape 1 ? C'est la base juridique la plus propre, et elle ne dépend pas
   du code.
4. Quel seuil de taux d'erreur accepter en contrôle qualité, et quelle
   part d'échantillonnage à long terme ?
