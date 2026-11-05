# Test de la SKU Dimension API AliExpress (2026-11-05)

L'application d'affiliation a maintenant accès à la SKU Dimension API. Ce
rapport la teste en lecture seule :

- aucune écriture en base, locale ou cloud ;
- base locale et cloud (clé publique) lus pour choisir les annonces et
  comparer les prix publiés ;
- 33 appels API au total : 22 à l'API SKU, 9 à `productdetail.get`, 2 à
  `link.generate`, à au moins 2 s d'intervalle ;
- 1 requête HTTP sur un lien court `s.click`, sans suivre la redirection ;
- les scripts de sonde et les réponses brutes sont restés hors du dépôt,
  avec le `tracking_id` masqué.

## 1. Endpoint et paramètres (vérifiés en direct)

`aliexpress.affiliate.product.sku.detail.get`. Même transport que l'API de
base : `POST https://api-sg.aliexpress.com/sync`, signature `sha256`
(`buildAliExpressSignedRequest`), aucun `access_token`.

| Paramètre | Statut | Effet observé |
|---|---|---|
| `product_id` | obligatoire | **un seul produit par appel** : `"id1,id2"` → erreur `15 / 407` |
| `ship_to_country` | **obligatoire** | `FR` → TVA 20 % ; `DE` → TVA 19 % et prix différents (25,59 € au lieu de 25,79 €). `country` n'est pas accepté à sa place (`MissingParameter`), contrairement à `productdetail.get` qui prend `country` |
| `target_currency` | **obligatoire** | `EUR` ; `USD` convertit tout (`currency` = `USD`) |
| `target_language` | facultatif | **à garder en `EN`** : `FR` traduit le titre **et le nom des propriétés** (`"Color"` devient `"Couleur"`). Les valeurs, saisies par le vendeur, restent telles quelles |
| `sku_ids` | facultatif | filtre les variantes : liste séparée par des virgules ; un id absent est **ignoré sans erreur** ; si aucun id n'existe → erreur `15 / 405` |
| `tracking_id` | sans effet visible | le lien `link` de chaque variante est identique avec ou sans |
| `need_deliver_info` | sans effet visible | `Y` n'ajoute aucun champ (ni frais de port, ni délai) |

Paramètres recommandés : `product_id`, `ship_to_country=FR`,
`target_currency=EUR`, `target_language=EN`, et `sku_ids` pour un
rafraîchissement ciblé.

### Réponse

Chemin : `aliexpress_affiliate_product_sku_detail_get_response.result.result`.
Il contient deux objets.

`ae_item_info` (annonce) :
- `product_id`, `title`, `en_title` ;
- `image_link`, `image_white`, `additional_image_links.string[]` ;
- `original_link` (URL nue, sans paramètre) ;
- `store_name`, `brand` (souvent `NONE`) ;
- `display_category_id_l1..l3` / `display_category_name_l1..l3`, parfois
  `l4`, et `product_category` ;
- `order_number`, `review_number`, `product_score` (ces trois valaient
  `0` sur une annonce qui vend : ne pas s'y fier) ;
- `age_group`.

`ae_item_sku_info.traffic_sku_info_list[]` (une entrée par variante) :

| Champ | Exemple | Remarque |
|---|---|---|
| `sku_id` | `12000046065600385` | nombre JSON de 17 chiffres : **à lire en texte** (au-delà de 2^53, JavaScript arrondit) |
| `sku_properties` | `'[{"Color":"LHCP SMA 123MM"}]'` | chaîne JSON à parser ; une paire par axe de l'annonce |
| `color` | `"LHCP SMA 123MM"` | copie de la première propriété, parfois **tronquée** (`"900MHzRX 220mmAntenn"`) : lire `sku_properties` |
| `sale_price_with_tax` | `"12.29"` | **prix payé**, TTC, dans `target_currency` |
| `price_with_tax` | `"23.63"` | prix barré |
| `discount_rate` | `"48"` | % |
| `tax_rate` | `"0.200000"` | TVA du pays de livraison |
| `currency` | `"EUR"` | |
| `sku_image_link` | URL `ae-pic-a1.aliexpress-media.com` | **image de la variante** |
| `link` | `…/item/<id>.html?…&src=skuApiChannel&pdp_npi=…!<sku_id>!…` | ouvre la variante ; voir §3 pour l'affiliation |

**Absent de la réponse** : stock ou quantité disponible, disponibilité
explicite, frais et délai de livraison, note du vendeur, pack ou lot en
champ structuré. Une variante non vendue n'apparaît tout simplement pas
dans la liste.

## 2. Cas testés

### Récepteur iFlight ELRS 500 mW — `1005010306795566`

5 variantes, un seul axe (`Color`), toutes à **25,79 €** (barré 64,47 €) :

- `900MHzRX 220mmAntenn` (tronqué dans `color`), `900MHzRX 70mmAntenna` ;
- `2.4G RX 220mmAntenna`, `2.4G RX 70mm Antenna`, `2.4G RX 40mm Antenna`.

Aucune variante ne s'appelle « 2.4GHz 500mW ». Les variantes portent la
bande et la longueur d'antenne ; « 500mW » n'est que dans le titre, qui
couvre les deux bandes. La variante 2,4 GHz existe bien (trois longueurs
d'antenne), à 25,79 €. C'est le prix publié dans le cloud, rafraîchi le
jour même. Ici, l'offre au niveau de l'annonce est juste, parce que toutes
les variantes ont le même prix.

### Antennes à plusieurs connecteurs

**Cherry II — `1005013210461886`** : 18 variantes, deux axes
(`Color` + `Voltage/Plug Type: "No plug"`, un axe vide).

- Le connecteur, la polarisation et la longueur sont tous dans `Color` :
  `"RHCP SMA 123mm"`, `"LHCP Y-UFL 87mm"`, `"RHCP MMCX-Angle 83mm"`,
  `"LHCP cherry2 ipex"`…
- Les prix vont de 8,19 € à 9,79 €.

**Cherry II — `1005012267713083`** : 20 variantes, de 7,29 € à 44,79 €.
Ce cas montre ce qui ne va pas aujourd'hui :

- **le prix publié dans le cloud pour Cherry II MMCX et Cherry II U.FL est
  7,29 €** (rafraîchi le 2026-11-05) ;
- c'est le prix de la variante `"2 pcs anti-slip"` (`sku_id
  12000057943668222`), un accessoire ;
- `productdetail.get` renvoie ce `sku_id` avec `target_sale_price = 7.29` :
  l'API de base donne le prix de la variante la moins chère, quelle
  qu'elle soit ;
- les antennes MMCX et U.FL de cette annonce coûtent en réalité de
  20,59 € à 26,79 €.

**Mamba Ultras — `1005013116450918`** : 2 variantes seulement,
`SMA LHCP Black` et `UFL RHCP White`, à 3,49 €. Or quatre fiches
(SMA LHCP, SMA RHCP, U.FL LHCP, U.FL RHCP) portent une proposition d'offre
sur cette annonce (`to-validate`). **Deux d'entre elles (SMA RHCP, U.FL
LHCP) n'ont pas de variante correspondante** : l'annonce ne les vend pas.

### Moteurs et hélices : la quantité par lot

La quantité apparaît dans les propriétés de la variante quand le vendeur la
met là. Le parseur existant (`parseOfferPackUnitCount`) la lit telle
quelle :

| Annonce | Propriété de la variante | `parseOfferPackUnitCount` |
|---|---|---|
| Emax ECO II `1005001605912231` | `"4pcs 2400KV"` (73,39 €), `"4pcs 1900KV"` (71,69 €) | 4 |
| Gemfan 51433 `1005013203158904` | `"10Pairs Orange"` … `"10Pairs Galaxy"` (8,49 € / 16,99 €) | 20 |
| Gemfan 51433 `1005010159862448` | `"4 pairs Yellow"` … (7,39 € à 15,19 €) | 8 |
| iFlight XING2 `1005012116523605` | `"2207 1855KV"` (108,99 €) | null |

Pour le XING2, la quantité n'est pas dans la variante. Elle reste à lire
dans le titre ou à saisir par le relecteur, comme aujourd'hui. Les prix
varient par couleur au sein d'une même annonce (Galaxy 16,99 € contre
8,49 €) : le prix de l'annonce est celui de la couleur la moins chère.

L'API SKU donne aussi l'axe moteur `KV` par variante
(`"2207 1855KV"` / `"2306 1755KV"`), donc de quoi rattacher chaque variante
à sa fiche.

### Cherry II SMA — `1005008642092180`

Je n'ai pas reproduit la disparition. L'annonce est en ligne avec 10
variantes, dont `LHCP SMA 123MM` et `RHCP SMA 123MM` à **12,29 €** et
`LHCP/RHCP SMA 150MM` à 13,19 €. L'offre cloud de `rushfpv-cherry-2-sma`
(12,29 €, rafraîchie le jour même) est cohérente.

`productdetail.get` désigne le `sku_id 12000046065600385` (LHCP SMA
123MM). Ici le hasard tombe juste, car la variante la moins chère est
justement la SMA 123 mm, à égalité avec la MMCX 85 et l'U.FL 82.

Si une variante disparaît d'une annonce encore en ligne, voici ce que
l'API montre :

- **la variante est absente de `traffic_sku_info_list`**, sans autre
  signal ;
- interrogée seule par `sku_ids`, l'API répond `15 / 405`, **la même
  erreur que pour une annonce supprimée** ;
- en passant aussi un `sku_id` encore vendu de la même annonce, on
  distingue les deux cas : l'annonce répond, la variante manque.

### Annonce supprimée ou non promouvable

`1005009627168129` (Dalprop T5147.5) et un id inventé répondent tous deux
`{"code":"15","type":"ISP","sub_code":"405"}`. Cette annonce est
`unavailable` dans le cloud depuis le 2026-10-06. C'est cohérent avec le
« produit absent » de l'API de base.

## 3. Ce que l'API fournit réellement

| Besoin | Fourni ? |
|---|---|
| Prix par variante, TTC, EUR, pays FR | **oui**, `sale_price_with_tax` |
| Prix barré, remise | oui |
| Propriétés de la variante (axes) | oui, en texte libre du vendeur, nom de l'axe traduit selon la langue |
| Image par variante | oui, `sku_image_link`, sur l'hôte déjà utilisé par le catalogue |
| Images de l'annonce | oui (principale, fond blanc, 4 à 5 autres) |
| Stock, disponibilité | **non** : seulement présence ou absence de la variante |
| Livraison | **non** (`need_deliver_info` sans effet) |
| Lien affilié par variante | **pas directement** (voir ci-dessous) |
| Plusieurs produits par appel | **non** |

**Affiliation.** Le `link` de la réponse porte `aff_platform=skuApiChannel`
et un `aff_fsk` fixe (`_EHkNkhy`), identique avec ou sans notre
`tracking_id`. Rien ne prouve qu'il est attribué à notre compte. Il faut
générer le lien affilié avec `aliexpress.affiliate.link.generate` à partir
de `https://www.aliexpress.com/item/<id>.html?sku_id=<sku_id>`. Testé :
- le lien court `s.click.aliexpress.com/e/…` renvoie notre `tracking_id` ;
- sa redirection garde `sku_id=<sku_id>` et ajoute `aff_trace_key`, donc il
  ouvre la bonne variante et il est attribué.

**Fiabilité.**
- Les prix sont identiques à `productdetail.get` pour la variante qu'elle
  désigne (25,79 € et 12,29 €), et au prix publié dans le cloud quand
  celui-ci est juste.
- Les libellés sont ceux du vendeur : fautes, troncatures, axes vides
  (`"No plug"`), accessoires mêlés aux produits (`"2 pcs anti-slip"`,
  `"Stubby Black RHCP"` dans une annonce Cherry II).
- `color` est tronqué : lire `sku_properties`.
- `sku_id` dépasse la précision des nombres JavaScript.

**Débit.**
- 6 refus `ApiCallLimit` (« ban will last 1 seconds ») sur 33 appels, tous
  sur `productdetail.get` et `link.generate`, **même après 5 à 30 s sans
  aucun appel**. Aucun refus sur les 22 appels SKU.
- Le même appel est passé quelques minutes plus tard. La cause n'est pas
  établie : le quota est peut-être partagé avec le rafraîchissement cloud
  (même `app_key`), ou il y a une limite par méthode.
- Le rafraîchissement actuel attend 500 ms entre deux appels et traite
  `ApiCallLimit` comme une erreur, pas comme un produit absent : il ne
  marque donc pas d'offre indisponible à tort. Il faut garder ce
  comportement et ajouter une nouvelle tentative avec pause.
- Temps de réponse : 1,0 à 2,2 s (une fois 6,6 s).

## 4. Plan d'intégration

Le schéma est déjà prêt : `component_market_offers.offer_scope` accepte
`'variant'` avec `provider_variant_id` → `private.provider_product_variants`
(id externe, attributs, prix, disponibilité, URL, lien affilié). Cette
table est vide aujourd'hui. Aucune migration n'est nécessaire pour un
premier lot.

### a. Offres au niveau de la variante (`offer_scope = 'variant'`)

1. **Client.** Ajouter `getProductSkus(productId, { skuIds? })` à
   `aliexpress-client.ts`, en un seul appel par annonce.
   - Lire `sku_id` en texte : parser la réponse brute avec un remplacement
     regex `"sku_id":(\d+)` → `"sku_id":"$1"` avant `JSON.parse`.
   - Ajouter un schéma zod dans `aliexpress-schemas.ts`.
   - Traiter `15/405` comme « produit absent » (la même erreur que
     `isAliExpressMissingProductError`).
2. **Stockage.** Une ligne `provider_product_variants` par variante
   (`external_variant_id = sku_id`). `attributes` contient les
   `sku_properties` parsées, plus `image`, `price_with_tax`, `tax_rate`.
3. **Offre.** `offer_scope = 'variant'`, `provider_variant_id`, prix de la
   variante, `affiliate_url` issu de `link.generate` sur
   `…?sku_id=<sku_id>`, généré une fois puis gardé tant que la variante
   existe.
   - La contrainte unique (`public_component_id`, `external_product_id`,
     `country_code`) autorise une seule offre par fiche et par annonce. Ça
     suffit, puisqu'une fiche correspond à une seule variante de
     l'annonce.

### b. Rattachement variante ↔ fiche de la famille par les axes

Les axes des familles sont : antenne (connecteur, polarisation, longueur),
moteur (KV, sens de rotation), batterie (connecteur).

- Extraire ces axes **du texte des propriétés** avec les parseurs
  existants du score d'offres (connecteur `SMA/RP-SMA/MMCX/U.FL/IPEX`,
  `LHCP/RHCP`, longueur en mm, `KV`).
- Rattacher une variante à une fiche **seulement si tous les axes connus
  de la fiche sont lus dans la variante et égaux**. Pour une Cherry II
  MMCX RHCP 85 mm, c'est la variante `"RHCP MMCX 85mm"` et non `"RHCP
  MMCX-Angle 83mm"` : l'axe longueur les distingue.
- Les mots qui changent le produit excluent la variante, même si les axes
  correspondent : `Angle`, `Y-`, `Stubby`, et les accessoires (`anti-slip`,
  `pcs` sans le produit). Tout ce qui n'est pas univoque passe par
  `/review/offers`, avec la variante proposée et ses propriétés.
- Une fiche **sans variante correspondante** n'a pas d'offre sur cette
  annonce. Dans les données actuelles, c'est le cas des propositions SMA
  RHCP et U.FL LHCP sur `1005013116450918` : les refuser.
- `IPEX` = `U.FL` : le parseur de connecteur des citations le sait déjà
  (`spec-quote-parsers.ts`) ; le réutiliser plutôt que d'en écrire un autre.

### c. Taille de lot déduite des propriétés

`parseOfferPackUnitCount(category, propriétés)` lit déjà `4pcs`,
`10Pairs` (→ 20) et `4 pairs` (→ 8). Ordre de priorité :

1. valeur saisie par le relecteur (jamais écrasée, comme aujourd'hui) ;
2. propriétés de la variante ;
3. titre de l'annonce, seulement si toutes les variantes sont sans
   quantité.

Si les propriétés et le titre se contredisent, laisser `null` et
soumettre à la revue.

### d. Rafraîchissement quotidien par variante

- **Un appel SKU par annonce** (pas un par variante), avec `sku_ids` =
  toutes les variantes rattachées à une offre de cette annonce.
  - La réponse donne d'un coup le prix de chaque variante suivie.
  - Une variante absente est un « manque » pour son offre seule ; si tout
    manque (`15/405`), c'est un « manque » pour toutes les offres de
    l'annonce.
- Réutiliser la série de 3 manques (`MISSING_PRODUCT_STREAK_THRESHOLD`)
  par offre avant `unavailable`, et le masquage des offres non relues
  depuis plus de 7 jours.
- `ApiCallLimit` : pause puis nouvelle tentative, jamais compté comme un
  manque.
- Volume : 351 annonces distinctes en local (373 offres), à 1 appel par
  seconde ou plus lentement → moins de 10 minutes par jour.

### e. Ce qu'on garde au niveau de l'annonce quand la variante est introuvable

- **Garder `offer_scope = 'listing'`** pour les annonces sans variantes
  exploitables :
  - une seule variante ;
  - des variantes qui ne portent aucun axe (couleur seule, comme les
    hélices Gemfan, si la couleur n'est pas un axe de la fiche) ;
  - une annonce que l'API SKU refuse alors que `productdetail.get` la lit.
- Pour une offre d'annonce, **ne plus prendre le prix minimum aveugle** de
  `productdetail.get`. Prendre le prix minimum **parmi les variantes
  compatibles avec la fiche**, accessoires exclus. Si aucune n'est
  identifiable, afficher le prix comme « à partir de » (comme les lots
  sans quantité aujourd'hui), jamais comme le prix de la fiche.
- Une variante rattachée qui disparaît alors que l'annonce reste en ligne :
  l'offre de variante passe en manque. **Elle ne retombe pas
  automatiquement en offre d'annonce**, ce qui reproduirait le prix de
  l'accessoire. Un retour au niveau de l'annonce passe par la revue.

### Correction à faire en priorité (hors intégration)

Les offres cloud **Cherry II MMCX et Cherry II U.FL à 7,29 €** sur
`1005012267713083` affichent le prix d'un accessoire. Elles doivent être
corrigées ou masquées avant même l'intégration :

- soit passer ces deux offres en `variant` avec les variantes MMCX 85 mm
  et U.FL 82 mm (22,79 €) ;
- soit les retirer au profit de `1005013210461886`, où les mêmes variantes
  coûtent 8,19 €.

C'est une décision de données, à prendre par toi. Aucune écriture n'a été
faite.
