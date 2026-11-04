# Segment tinywhoop 1S : sources, extraction et lot 1 (2026-11-04)

**Local uniquement.** Rien n'est publié. La base locale reçoit les fiches du
lot 1 (§ 4).

Liste de départ : les 50 composants du rapport de conception du 2026-10-28,
sans la Happymodel X12 ni la SuperX HD (1–2S, reportées), soit **48
composants**.

## 1. Domaines sources : robots.txt et conditions d'utilisation

Audit en lecture seule le 2026-11-04 :
`experiments/densification-extraction/terms-audit.ts`. Le résultat brut, avec
les clauses citées, est dans `lots/tinywhoop-1s-2026-11/terms-audit.json`.

Méthode :
- robots.txt lu et respecté, 10 s entre deux requêtes au même hôte ;
- pages de conditions cherchées aux adresses usuelles, puis dans les liens du
  pied de page ;
- clauses repérées par mots-clés (robot, crawl, scrape, data mining…), puis
  **lues une par une**.

Ce n'est pas un avis juridique.

### Domaines exclus (13)

| Domaine | Motif | Preuve |
|---|---|---|
| betafpv.com | CGU : interdiction | « to spam, phish, pharm, pretext, spider, crawl, or scrape » (`/policies/terms-of-service`) |
| newbeedrone.com | CGU : interdiction | même clause (`/pages/terms-and-conditions`) |
| caddxfpv.com | CGU : interdiction | même clause (`/policies/terms-of-service`) |
| dji.com | CGU : interdiction | « Use any robot, spambot, spider, crawler, scraper or other automated means […] to extract data » (`/terms`) |
| foxeer.com | CGU : interdiction | « data mining, robots, or similar data gathering and extraction tools […] strictly prohibited » (relevé le même jour) |
| geprc.com | CGU : interdiction | « spider, crawl, or scrape » (relevé le même jour) |
| pyrodrone.com | CGU : restriction | « You may use the content of this site only for the purpose of shopping on this site » |
| rotorama.com | CGU : restriction | « may not be copied, further distributed or otherwise processed, except for acts related to the process of purchasing goods » |
| racedayquads.com | CGU illisibles par le robot | robots.txt interdit `/policies/terms-of-service` |
| wrekd.com | CGU illisibles par le robot | même cas |
| drone-fpv-racer.com | pages vides pour le robot | filtre anti-robot |
| gemfanhobby.com | robot refusé | 403 dès le robots.txt |
| getfpv.com | robot refusé | 403 dès le robots.txt |

- Pyrodrone et Rotorama n'interdisent pas les robots en toutes lettres. Leurs
  conditions limitent l'usage du contenu à l'achat : **exclus par
  prudence, à trancher**.
- RaceDayQuads et Wrekd sont exclus tant qu'un humain n'a pas lu leurs
  conditions. Elles sont sans doute sur le modèle Shopify, qui contient la
  clause « scrape ».

### Domaines autorisés (aucune clause trouvée, robots.txt permissif)

- **Fabricants** : happymodel.cn, rcinpower.com, hqprop.com, runcam.com,
  rushfpv.net, genstattu.com (Tattu), walksnail.app.
- **Revendeurs** : studiosport.fr (CGV lues), fpv24.com (AGB lues).
- **Blog** : oscarliang.com. Ce n'est ni un fabricant ni un revendeur ; je
  ne m'en sers pas comme source.
- **Non joignable** : gaonengtech.com (GNB), à revoir au lot batteries.
- **Non audités** : hglrc.com, diatone.us, team-blacksheep.com. Ils ont
  servi aux lots précédents ; à auditer avant tout nouvel usage.

### Garde-fou

`src/server/source-pages/source-domain-policy.ts` porte la liste des
exclusions, avec le motif, la preuve et la date.
- Le collecteur (`fetcher.ts`) refuse ces domaines, cache compris. Seul
  l'audit des conditions peut encore les lire.
- « Ajouter une source par URL » dans `/review/candidates` les refuse aussi,
  avec un message.

### Conséquences

**Pour les 48 composants** : aucune source fabricant pour les pièces
BetaFPV (frames, cartes Matrix, moteurs, LAVA, C03, M03, ELRS Lite),
NewBeeDrone, Caddx, DJI et Gemfan. Il faut au moins un revendeur autorisé,
idéalement deux pour atteindre « prouvé — 2 sources ».

**Pour les lots déjà faits** (décidé le 2026-11-04, voir § 4) :
- les textes de pages stockés en local viennent en partie de domaines
  exclus aujourd'hui :

  | Domaine | Fiches |
  |---|---:|
  | newbeedrone.com | 27 |
  | pyrodrone.com | 13 |
  | racedayquads.com | 7 |
  | betafpv.com | 3 |
  | geprc.com | 1 |
  | wrekd.com | 1 |

- lots concernés : antennes MMCX, pilotes antennes et moteurs ;
- les valeurs publiées sont des faits techniques, mais le texte de ces pages
  reste dans `private.review_candidate_documents`.

## 2. Extraction et revue semi-automatique étendues

**Nouvelle catégorie `aio`** (carte AIO de whoop) dans le vérificateur et
dans `/review/candidates`. Champs :
- entraxe ;
- cellules min et max ;
- prise batterie et son montage (`pigtail` / `board`) ;
- récepteur intégré : protocole et bande ;
- VTX intégré : bande, puissance, antenne (connecteur ou `soldered`) ;
- MCU, gyroscope, courant de l'ESC.

« Non applicable » sur un champ du récepteur ou du VTX signifie que la carte
ne l'intègre pas (cas de la 3in1).

**Nouveaux champs** :
- frame : `ductDiameterMm` (hélice des conduits, en mm écrits) et
  `frameClass` (`tinywhoop-65` / `75`, d'après une taille écrite, jamais
  d'après le nom du modèle) ;
- entraxes moteur du frame : la fixation à 3 vis, forme canonique du moteur
  de compatibilité (`3xm1.4@6.6`) ;
- moteur : `motorMountPatternMm` ;
- VTX : `includesCamera`.

**Parseurs de citation** (`spec-quote-parsers.ts`), testés sur des citations
réelles du lot 1 :
- libellés français et allemands : « Alimentation 1S », « Stromeingang: Nur
  1S », « 18 A Spitze / crête / en pic », « Radstand », « Gewicht »,
  « contrôleurs de vol », « 3 × M1.4 (Ø 6,6 mm Lochkreis) », « 2,4-GHz » ;
- MCU G473 et AT32F435 reconnus ;
- gyroscope : tous les modèles cités sont repérés, connus ou non. « ICM42688P
  or LSM6DSV16X » est donc ambigu.

**Corrections trouvées en préparant le lot** (avant tout appel de modèle) :
1. Une ligne qui nomme les moteurs et le FC (« moteurs 0603… ainsi que les
   contrôleurs de vol tout-en-un en 25.5 x 25.5 mm ») donnait 25.5x25.5
   comme fixation **moteur**. Chaque valeur appartient maintenant au sujet
   nommé juste avant elle.
2. Récepteur et VTX d'une même ligne : chacun garde sa bande (2,4 GHz /
   900 MHz pour le récepteur, 5,8 / 1,3 GHz pour le VTX).
3. Entraxe d'une carte : chaque côté doit faire entre 9 et 45 mm.
   « Mounting hole size: 5mm x 25.5mm » (page Happymodel, coquille du
   fabricant) aurait sinon été « prouvé — fabricant ».
4. Garde-fous d'attribution : rubriques « Nous vous recommandons »,
   « wird gerne gekauft mit », « Related posts », « Contenu du produit » et
   « Lieferumfang » reconnues, même séparées de la ligne par des dates ou des
   noms de produits.
5. Texte des pages : les accents codés en entités (`h&eacute;lices`,
   `f&uuml;r`, `&Oslash;`) restaient tels quels. Les pages françaises et
   allemandes sont maintenant lisibles.
   - Conséquence : relancer `--reevaluate` sur un ancien lot qui contient
     ces pages recalculerait leurs citations sur le nouveau texte.
6. Saisie du relecteur : « 16x16, 19x19 » était refusé (la virgule était lue
   comme une virgule décimale). Corrigé.
7. Le prompt passe en `extract-v4` : même consigne, nouvelle liste de champs.

## 3. Lot 1 : frames et cartes AIO

Fichier : `lots/tinywhoop-1s-2026-11-frames-aio.json`. **6 fiches,
8 pages**, toutes sur des domaines autorisés et toutes reconnues comme pages
de la cible par le garde-fou.

| Fiche | Sources | Ce que les pages écrivent (lecture des parseurs, avant modèle) |
|---|---|---|
| BETAFPV Air65 II (frame) | studiosport.fr + fpv24.com | 3xm1.4@6.6 ; FC 25.5x25.5 ; 65 mm ; 2,65 g ; hélices 31 mm (studiosport seul) |
| BETAFPV Meteor75 Pro (frame) | studiosport.fr | tinywhoop-75 ; hélices 45 mm ; 7,73 g. Fixation FC dans une phrase seulement (« trous de montage de 26x26mm … FC AIO ») |
| Happymodel 75mm V4 (frame Mobula7) | happymodel.cn (fabricant) | 75 mm ; 5,4 g ; hélices 40 mm. Ni fixation moteur ni fixation FC sur la page |
| BETAFPV Matrix 1S 5IN1 II | studiosport.fr + fpv24.com | 26x26 ; 1S ; BT2.0 ; G473 ; 12 A ; ELRS 2,4 GHz ; VTX 5,8 GHz 400 mW. Pas de connecteur d'antenne |
| BETAFPV Matrix 1S 3in1 HD V1.0 | studiosport.fr | 25.5x25.5 ; 1S ; BT2.0 ; G473 ; 12 A ; ELRS 2,4 GHz. Pas de VTX (→ N/A) |
| Happymodel CrazybeeG473 V1.0 | happymodel.cn (fabricant) | 1S ; A30 ; G473 ; 5 A ; ELRS 2,4 GHz ; VTX 5,8 GHz 400 mW U.FL. **Entraxe illisible** (coquille 5×25.5) |

**Sans source autorisée, absents du lot (4)** :
- BETAFPV Air65 Champion (frame) ;
- NewBeeDrone Cockroach / LiteAF 65 mm ;
- BETAFPV Matrix 1S 5in1 première génération (5 A) ;
- NewBeeDrone BeeBrain BLV5.

Ils n'existent que sur le site du fabricant (exclu) ou chez des revendeurs
exclus. Options :
- demander l'autorisation à BetaFPV et NewBeeDrone ;
- chercher d'autres revendeurs, après audit ;
- les retirer de la liste.

**Points d'attention pour la revue** :
- **CrazybeeG473** : l'entraxe arrivera en « candidat refusé (hors
  bornes) ». Il faut une autre source qui écrit 25,5×25,5, sinon
  « Inconnu ». Le gyroscope change en cours de production (ICM42688P ou
  LSM6DSV16X) : « Inconnu » est la bonne réponse.
- **Matrix 1S 5IN1 II** : deux versions, sans soudure et avec soudure. La
  version avec soudure est livrée avec un câble BT2.0 ; le montage de la
  prise dépend donc de la version.
  - Le gyroscope est ICM42688P chez studiosport, mais fpv24 en liste
    quatre.
- **Air65 II** :
  - la phrase studiosport « Le montage des hélices s'effectue sur un entraxe
    de 31 mm » est maladroite, mais donne bien la taille d'hélice (31 mm) ;
  - aucune page ne donne de largeur de caméra.
- **Meteor75 Pro** : une seule source revendeur. Ses champs seront au mieux
  « prouvé — 1 source ».

## 4. Décisions du 2026-11-04 et extraction

**Décisions** :
- Pyrodrone et Rotorama restent exclus.
- Les conditions de RaceDayQuads et WREKD seront lues à la main.
- La liste passe à **44 composants** : Cockroach / LiteAF, BeeBrain BLV5 et
  Matrix 1S 5in1 (1re génération) sont retirés.
- Air65 Champion attend l'autorisation de BetaFPV.
- Anciens lots : les valeurs publiées sont gardées. Les copies de pages des
  domaines exclus sont effacées et les valeurs à ressourcer sont listées
  dans `docs/sources-exclues-a-ressourcer-2026-11-04.md`.

**Extraction du lot 1** : 8 appels, 0,42 $ (le double de l'estimation : pages
et liste de champs plus longues que pour les antennes), aucune erreur.

Deux défauts trouvés à l'import, corrigés avant d'écrire en base :
- la borne basse du poids de frame (5 g, héritée du 5") refusait les
  2,65 g d'un Air65 II. Elle passe à 1 g ;
- « Distance moteur à moteur 80.8 mm » n'était pas lu comme empattement.

Importé dans le lot `lot-tinywhoop-frames-aio-2026-11` : **6 fiches**.

| Fiche | Prouvés | Candidats refusés | Manquants |
|---|---:|---:|---:|
| Air65 II (frame) | 6 / 9 | 0 | 3 |
| Meteor75 Pro (frame) | 4 / 9 | 1 (« Trou de montage 26 x 26 mm », sans sujet FC) | 4 |
| Happymodel 75mm V4 (frame) | 4 / 9 | 0 | 5 |
| Matrix 1S 5IN1 II | 11 / 13 (dont 9 « 2 sources ») | 0 | 2 (montage de la prise, antenne VTX) |
| Matrix 1S 3in1 HD V1.0 | 9 / 13 | 0 | 4 (dont les 3 champs VTX → N/A) |
| CrazybeeG473 V1.0 | 10 / 13 | 0 | 3 (dont l'entraxe : le modèle n'a pas repris la coquille) |

Vérifié au navigateur (Firefox sans tête) : la file et la fiche
CrazybeeG473 s'affichent avec la catégorie « Carte AIO », les nouveaux
champs, leurs aides et les citations. Aucune fiche n'a été démarrée : les
chronos de revue sont intacts.

## 5. Suite

1. ~~Extraction du lot 1~~ : faite (§ 4). Commandes, pour mémoire :
   ```sh
   node --import tsx experiments/densification-extraction/extract-lot.ts --lot tinywhoop-1s-2026-11-frames-aio --raw-tag extract-v4
   node --env-file=.env.local --conditions=react-server --import tsx experiments/densification-extraction/import-review-candidates.ts \
     --batch lot-tinywhoop-frames-aio-2026-11 --lot tinywhoop-1s-2026-11-frames-aio --raw-tag extract-v4 --apply
   ```
2. **Revue** dans
   `/review/candidates?batch=lot-tinywhoop-frames-aio-2026-11`.
3. **Publication** : `publish-review-batch.ts` ne sait publier que des
   antennes. Le passage revue → catalogue des frames et des AIO est à écrire
   après la revue de ce lot :
   - frame : `duct_diameter_mm`, `frame_class` ;
   - AIO : `component_bundles` en mode `aio`, avec ses éléments récepteur et
     VTX intégrés.
