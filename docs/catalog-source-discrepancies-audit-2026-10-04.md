# Audit des fiches en désaccord avec leur source (2026-10-04)

Suite du prototype d'extraction
(`densification-extraction-prototype-2026-10-04.md`, §9.3). Pour chaque fiche
signalée, deux questions dans cet ordre :

1. la page source du jeu d'évaluation concerne-t-elle bien **le même produit,
   dans la même version** que la fiche ?
2. si oui, qui a raison ?

**Aucune fiche n'a été modifiée.**

Provenance de chaque fiche : relue dans la base locale (annonce AliExpress
d'origine, structured spec source) et dans les `scripts/session-*.sql`. Pages
supplémentaires consultées le 2026-10-04 avec le même fetcher poli
(robots.txt, ≥ 10 s par hôte).

## Synthèse

| Fiche | Champ | Verdict |
|---|---|---|
| `holybro-kakute-h7-v1-5-h743` | gyro MPU6000 | **Erreur de fiche** |
| `holybro-kakute-h7-v1-5-h743` | 2–8S | **Ambigu** (les sources officielles divergent) |
| `speedybee-master-5-v2` | hélice max 5" | **Erreur de fiche** (mineure, avec un effet visible) |
| `walksnail-avatar-hd-mini-vtx-v3` | 500 mW | **Ambigu** ; la correction de poids du 2026-09-19 est elle aussi douteuse |
| `rushfpv-rush-tank-solo-1-6w` | 1600 mW | Fiche correcte ; page officielle incomplète et incohérente |
| `iflight-xing2-2207-1750kv` | 1750KV | Fiche correcte ; **source d'une autre version** |
| `hglrc-hammer-mini-mmcx` | MMCX | Fiche correcte ; source sans la variante |
| `axisflying-manta-5-se-v2-squashed-x` | stack, poids | Fiche correcte ; **mauvaise page source** (drone et frame mêlés) |
| `axisflying-ae2207-v2-1960kv` | arbre 5 mm | Fiche correcte (l'annonce AliExpress l'énonce) |
| `hdzero-race-v3` | 200 mW, U.FL | Fiche correcte (boutique officielle) |

**Correction du rapport précédent.** Il comptait 8 écarts. Une fois la version
de la source contrôlée, il reste **2 erreurs de fiche et 2 cas ambigus**. Les
5 autres venaient d'une page source qui ne correspondait pas à la fiche :
autre version, mauvaise page, ou page sans la variante. C'est le risque
d'attribution du §6 du rapport, observé cette fois sur la constitution du jeu
d'évaluation lui-même.

---

## Fiche par fiche

### 1. `holybro-kakute-h7-v1-5-h743` : gyro **erreur de fiche** ; 2–8S **ambigu**

- **Même produit et même version ?** Oui. L'annonce AliExpress d'origine
  s'intitule « Holybro Kakute H7 **V1.5** », et la page holybro.com indique
  « The version that is being shipped at the moment is Kakute H7 V1.5 ».
- **Gyro.** Deux sources officielles concordent :
  - holybro.com/products/kakute-h7 : « IMU - MPU6000 (V1.3), ICM-42688-P
    (V1.5) », et les deux variantes en vente sont « Kakute H7 V1.5
    (ICM-42688-P) » ;
  - docs.holybro.com (Kakute H7 Version Difference) : « V1.5 — IMU changed
    from MPU6000 to ICM-42688-P ».

  La fiche (MPU6000) décrit la V1.3. **Erreur de fiche.** Le champ est
  affiché, mais aucune règle de compatibilité ne l'utilise.
- **Plage de cellules.** Les sources officielles ne concordent pas entre
  elles :
  - holybro.com : « Battery input voltage: 3S - 8S » ;
  - docs.holybro.com, page *Kakute H7 V1 Overview* : « Battery input voltage:
    7V to 42V », soit environ 2S à 10S ;
  - les revendeurs des V1.3 annoncent 2–8S.

  La fiche (2–8S) n'est contredite que par la page produit. **Ambigu** :
  question à poser à Holybro, ou alignement sur la page produit actuelle
  (3S). Impact : `min_battery_cells` sert aux règles batterie ↔ FC, donc un
  2S serait accepté à tort si la vraie limite est 3S.

### 2. `speedybee-master-5-v2` : hélice max **erreur de fiche (mineure)**

- **Même produit ?** Oui. Le titre AliExpress « SpeedyBee Master 5 V2 5
  pouces » correspond à deux revendeurs (Pyrodrone, RaceDayQuads) qui
  reprennent la fiche SpeedyBee. Le site SpeedyBee répond 404 à notre robot.
- Les deux sources disent « Compatible propellers: 5-5.1 inch » ; la fiche
  dit `max_prop_size_inches = 5`.
- **Effet visible** : le catalogue compte 5 hélices de 5,1"
  (`gemfan-hurricane-51466-mck-v2`, `gemfan-hurricane-51433`,
  `dalprop-spitfire-t5147-5`, `azure-power-sfp-5150`,
  `gemfan-hurricane-51477`). Avec ce frame, elles reçoivent l'avertissement
  « dépasse légèrement la limite officielle (5 pouces) », alors que la limite
  officielle est 5,1.

### 3. `walksnail-avatar-hd-mini-vtx-v3` : 500 mW **ambigu**, poids douteux

- **Même produit ?** Pas certain.
  - L'annonce AliExpress d'origine est le « Module VTX V3 Walksnail Avatar HD
    **Mini 1S & Mini 1S Lite** uniquement ».
  - La page officielle de ce module (caddxfpv.com,
    `vtx-for-walksnail-avatar-hd-mini-1s-and-mini-1s-lite-only`) précise :
    « VTX (V2) changed to Mini VTX V3 (the parameters are the same) ».
    Elle annonce **6,8 g**, **8 Go** de stockage, une puissance donnée
    seulement en dBm EIRP, et une antenne IPEX.
  - La page Pyrodrone « Avatar HD Mini VTX V3 », source de mon jeu
    d'évaluation, annonce **13,4 g** et **32 Go**. Sa phrase « 500mw power
    output » est dans un paragraphe sur le **Nano Kit V3**.
- **500 mW.** La page officielle du module ne donne pas de valeur en mW.
  500 mW n'apparaît que dans des textes qui parlent du Nano Kit V3 ou de la
  gamme. **Ambigu.**
- **Poids.** La correction `session-fix-walksnail-mini-vtx-v3-2026-09-19.sql`
  a remplacé 6,8 g par 13,4 g, sur la foi de TBS, Pyrodrone et Oscar Liang.
  Or la page officielle du produit exact de l'annonce dit 6,8 g. Les deux
  valeurs existent chez des sources sérieuses. **À trancher**, probablement
  en écrivant à Caddx. Le champ est cosmétique : aucune règle de
  compatibilité ne l'utilise.
  - *Complément du même jour (jeu étendu).* La page officielle Caddx
    « Walksnail Avatar HD **Mini VTX V3 Module** » (`walksnail-avatar-hd-mini-vtx-v3`)
    annonce **13,4 g** et 8 Go. Caddx publie donc lui-même deux poids pour
    deux pages « V3 » : 6,8 g pour le module Mini 1s/1s Lite (celui de
    l'annonce AliExpress), 13,4 g pour le « Mini VTX V3 Module ». La
    correction du 2026-09-19 a donc une base officielle. La vraie question
    est de savoir lequel des deux produits la fiche décrit. Cette même page
    reprend la phrase « Nano Kit V3 … 500mw power output ».
- Le connecteur U.FL (= IPEX) est confirmé par la page officielle.

### 4. `rushfpv-rush-tank-solo-1-6w` : 1600 mW, **fiche correcte**

- **Même produit ?** Oui : le Tank Solo de première génération. Le « Tank
  Solo II » est un autre produit, et la variante « 37CH (US VERSION) » ne
  diffère que par les canaux.
- La page officielle rushfpv.net est incomplète (« Power: PIT/25/400/800/MAX
  mW ») et incohérente (sa ligne *Includes* dit « 25-1000mW »).
- Deux revendeurs donnent explicitement 1600 mW :
  - rotorama.com : « 14dBm (25mW), 26dBm (400mW), 29dBm (800mW), 32dBm
    (1600mW) » ;
  - pyrodrone.com (Tank SOLO 1.6W 37CH) : « Power: PIT25/400/800/1600mW ».
- Le titre AliExpress d'origine dit aussi « 1.6W ».

### 5. `iflight-xing2-2207-1750kv` : **source d'une autre version**, fiche correcte

- Mon jeu d'évaluation utilisait la page « XING2 2207 **4S 6S** » (pro1464),
  qui ne propose que 1855/2755KV.
- Le 1750KV est vendu sur une autre page iFlight : « XING2 2207 2-6S FPV Motor
  **Unibell Black** for Nazgul Evoque F5 » (pro1610). On y lit « KV: 1750KV /
  2750KV / 2050KV », « Weight(included wire): 30.5g », « Shaft Diameter:
  5mm », « Input Volts: 25.2V (1750KV) ». Tout concorde avec la fiche (30,5 g,
  arbre 5 mm, 6S).
- Le titre AliExpress d'origine (« 2750KV 4S / 1750KV 6S ») correspond aussi
  à cette version.

### 6. `hglrc-hammer-mini-mmcx` : **fiche correcte**, la source n'avait pas la variante

- La boutique HGLRC ne vend que les variantes SMA et IPEX. La fiche a été
  sourcée chez Rotorama (`session-import-hglrc-hammer-mini-mmcx-2026-09-20.sql`).
- Relu le 2026-10-04 : « HGLRC mini Hammer MMCX/MMCX 90° … Frequency range:
  5500-6000MHz, Polarization: RHCP, Gain: 2.5dBi, Size: 87mm ».
- Le produit est marqué **Discontinued** chez Rotorama. C'est une question de
  disponibilité, pas de specs.

### 7. `axisflying-manta-5-se-v2-squashed-x` : **mauvaise page source**, fiche correcte

- La page axisflying.com de mon jeu mêlait le frame et le drone BNF :
  « Weight: 410–479 g (depending on configuration) », « Stack mounting:
  30.5mm ».
- La fiche du **frame kit** chez RaceDayQuads, « Manta 5 SE V2 Squashed X
  Frame », donne : « Wheelbase: 223mm », « Weight: ~155g (including
  printouts) », « FC Mounting: 20mm × 20mm / 30.5mm × 30.5mm », « Motor
  Mounting: 16mm × 16mm ». Tout concorde avec la fiche.

### 8. `axisflying-ae2207-v2-1960kv` : arbre 5 mm, **fiche correcte**

La page fabricant ne mentionne pas le diamètre d'arbre. L'annonce AliExpress
d'origine, elle, l'énonce : « … 2207 pour FPV, axe de 5 mm … ». L'écart venait
de mon choix de source.

### 9. `hdzero-race-v3` : 200 mW et U.FL, **fiche correcte**

La page de documentation docs.hd-zero.com ne les donne pas. La boutique
officielle hdzero.us les donne : « RF power: 25 mw /200 mw », « RF Connector:
Secured U.FL ».

---

## À décider (aucune action faite)

1. Kakute H7 V1.5 : passer le gyro à ICM42688P ; trancher la plage de
   cellules (3–8S selon la page produit actuelle).
2. Master 5 V2 : passer `max_prop_size_inches` à 5,1. Cela supprime 5
   avertissements à tort.
3. Walksnail Mini VTX V3 : trancher le poids (6,8 g officiel pour le module
   de l'annonce, 13,4 g ailleurs) et la puissance. Se demander si l'offre
   AliExpress (module Mini 1S) et la fiche décrivent bien le même produit.
4. Hammer Mini MMCX : le produit est discontinué chez le seul vendeur trouvé.

---

## Suites données (2026-10-04, second passage)

- **Kakute H7 V1.5, gyro → ICM42688P ; Master 5 V2, hélice max → 5,1"** :
  - corrigés **en local** par
    `scripts/session-fix-kakute-h7-gyro-master5-props-2026-10-04.sql`, avec les
    sources en commentaire ;
  - **non appliqués au cloud**. Les valeurs du cloud, relues sur le Builder
    public, sont identiques aux anciennes valeurs locales. Chaque update ne
    s'applique que si l'ancienne valeur est encore là ; un second passage ne
    fait rien ;
  - les structured spec sources privées gardent les anciennes valeurs : une
    republication depuis `/review` les réécrirait.
- **Walksnail Mini VTX V3, poids.**
  - 13,4 g n'est pas un poids de kit : c'est la variante « VTX only » de la page
    officielle « Mini VTX V3 Module ».
  - Mais Caddx donne 6,8 g pour le module « Mini 1s / 1s Lite », qu'il déclare
    identique (« VTX (V2) changed to Mini VTX V3 (the parameters are the same) »).
    Ses kits Mini 1s et Mini 1s Lite disent aussi 6,8 g. Le produit de l'annonce
    AliExpress liée à la fiche est ce module.
  - Rien ne tranche sans ambiguïté. **Proposition de passer le champ à null :**
    `scripts/proposal-walksnail-mini-vtx-v3-weight-null-2026-10-04.sql`, **non
    appliquée**.
  - Pour information : le kit officiel Mini 1s affiche « Power 500mW ».
- Les autres cas ambigus (plage de cellules du Kakute, puissance du Walksnail)
  restent tels quels.

## Suites données (2026-10-04, troisième passage : sources structurées)

- Les sources structurées privées de ces fiches gardaient les anciennes
  valeurs. Une republication depuis `/review` les aurait donc réécrites. Elles
  sont maintenant alignées sur les fiches publiques par
  `scripts/fix-catalog-structured-sources-2026-10-04.ts`.
  - Le script passe par le vrai service : schéma Zod, ligne d'extraction,
    révision + 1, événement.
  - `createdBy = review-manual-data-fix-2026-10-04` : une source
    `review-manual-*` n'est jamais écrasée par l'ingestion.
  - Il est appliqué **en local**. Un second passage ne change rien.

| Fiche | Public | Source privée |
|---|---|---|
| Kakute H7 V1.5 | gyro ICM42688P (déjà fait) | MPU6000 → ICM42688P |
| Master 5 V2 | hélice max 5,1 (déjà fait) | 5 → 5,1 ; `digital_vtx_mount_patterns_mm` ajouté à null (clé exigée par le schéma depuis `00eb44d`) |
| Walksnail Mini VTX V3 | `vtx_weight_grams` 13,4 → **null** | 6,8 → **null** ; `antenna_connector` null → U.FL (aligné sur le correctif public du 2026-09-19) ; `power_source` ajouté à null (clé exigée par le schéma) |

- **Le poids du Walksnail passe à null : ambiguïté documentée.** CaddxFPV
  publie lui-même deux poids pour le même module, qu'il déclare identique :
  - **13,4 g** sur la page « Mini VTX V3 Module » ;
  - **6,8 g** sur la page « Mini 1s / 1s Lite Module », qui est le produit de
    l'annonce AliExpress de la fiche, et dans ses kits Mini 1s.

  Aucune source officielle ne tranche, donc aucune valeur n'est publiée.
- **Cloud** : `scripts/session-fix-catalog-public-and-structured-sources-cloud-2026-10-04.sql`,
  **non appliqué**.
  - Il est généré par le même script, à partir des mêmes payloads.
  - Il couvre la fiche publique et la source privée.
  - Chaque instruction est gardée sur les anciennes valeurs. La source cloud
    doit en outre être identique à la source locale, hors clés corrigées.
  - Testé sur la base locale dans une transaction annulée avant
    l'application.
  - Il remplace le script public seul du deuxième passage et la proposition
    Walksnail (supprimée).
- **Constat hors périmètre, non corrigé : 21 sources structurées privées ne
  passent plus leur schéma actuel.**
  - 8 frames sur 13 n'ont pas `digital_vtx_mount_patterns_mm`.
  - 13 VTX sur 14 n'ont pas `power_source`.
  - Les deux clés ont été ajoutées aux schémas sans migrer les sources
    stockées.
  - Le repository refuse de lire ces sources (« La source structurée
    enregistrée est invalide »). Leur fiche `/review` et leur republication
    sont donc très probablement bloquées.
  - Correction proposée : une migration qui ajoute la clé à `null`, valeur
    déjà publique.

## TBS Unify Pro32 DP : puissance (2026-10-04, rapport sans correction)

**Origine de la question.** La page NewBeeDrone « Triumph Unify Pro32 DP VTX –
NDAA », vue dans le second jeu tenu à l'écart, donne « Output Power Options –
25mW / 100mW / 400mW ». La fiche `tbs-unify-pro32-dp` dit
`max_output_power_mw = 3000`.

**Page officielle TBS du même produit**
(https://www.team-blacksheep.com/products/prod:pro32_dp, « TBS Unify Pro32 DP
(MMCX) », consultée le 2026-10-04 avec le fetcher poli) :
- « 3W wide band 5.8GHz video transmitter for long range FPV pilots » ;
- « World's lightest 3 Watt video transmitter » ;
- « Output Power : 10 / 25 / 100 / 200 / 400 / 500 / 999 / MAX mW ». Le
  dernier palier n'est pas chiffré dans la liste, mais le titre et les points
  forts le donnent : 3 W ;
- « Min Frequency Band: 4990 MHz / Max Frequency Band: 6030 MHz », « 2-6S
  input », « Antenna Connector: MMCX », « Weight: 8.7g ».

L'annonce AliExpress d'origine de la fiche s'intitule « TBS UNIFY 5.8G PRO32
DP (MMCX) **3W** … Nouvelle édition 2024 ».

**Verdict : la fiche est correcte (3000 mW).**
- La page NewBeeDrone décrit la variante **« Triumph » NDAA**. Elle a les
  mêmes dimensions (37 × 28 × 10 mm) et le même poids (8,7 g), mais elle
  n'annonce que 25/100/400 mW. Les deux sources ne contredisent donc pas la
  même version.
- Pour la consolidation multi-sources, la version NDAA doit être traitée comme
  un autre produit (identité distincte), pas comme une seconde source de la
  fiche TBS.

**Écarts mineurs de la fiche, sans correction :**
- `frequency_band` vaut « 5.8G » alors que la page officielle annonce une
  large bande de 4 990 à 6 030 MHz ;
- `pit_mode_supported` vaut `null` alors que la page dit « Pit Mode: Yes ».
