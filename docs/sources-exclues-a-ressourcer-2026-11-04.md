# Valeurs publiées sourcées uniquement par des domaines exclus (2026-11-04)

Décision du 2026-11-04 :
- les valeurs publiées sont gardées : ce sont des faits techniques ;
- elles seront ressourcées plus tard, sur un domaine autorisé
  (`src/server/source-pages/source-domain-policy.ts`).

Liste produite par
`experiments/densification-extraction/excluded-source-audit.ts`, base locale.
Lot concerné : `lot-antennes-mmcx-2026-10`, le seul lot de revue publié.

**80 valeurs, 30 composants.** Domaines :
- pyrodrone.com : 11 composants
- newbeedrone.com : 11 composants
- www.racedayquads.com : 6 composants
- betafpv.com : 2 composants

Les valeurs RaceDayQuads et WREKD redeviendront sourcées si leurs
conditions, à relire à la main, autorisent la collecte.

## Copies effacées

- **Base locale** : texte de 44 pages effacé
  (`private.review_candidate_documents.text` vide), sur newbeedrone.com,
  pyrodrone.com, betafpv.com et geprc.com.
- **Gardé** : URL, date et empreinte sha256 de chaque page, et les
  citations courtes qui prouvent chaque valeur.
- **Cache disque du collecteur** : 142 fichiers supprimés.
- **Non effacé** : les 8 pages RaceDayQuads et WREKD, en attente de la
  lecture de leurs conditions. Pour les effacer :
  `excluded-source-audit.ts --apply --include-unread`.

| Composant (slug) | Source exclue | Valeurs à ressourcer |
|---|---|---|
| `betafpv-pagoda-2-5-8g-rp-sma-rhcp` | betafpv.com | bande = {"maxMhz":6050,"minMhz":5550}, connecteur = "rp-sma", polarisation = "rhcp" |
| `betafpv-pagoda-2-5-8g-sma-rhcp` | betafpv.com | bande = {"maxMhz":6050,"minMhz":5550}, connecteur = "sma", polarisation = "rhcp" |
| `flyfish-rc-osprey-5-8ghz-90mm-90deg-mmcx-rhcp` | pyrodrone.com | bande = {"maxMhz":6000,"minMhz":5600}, connecteur = "mmcx", polarisation = "rhcp" |
| `foxeer-lollipop-v4-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "lhcp" |
| `geprc-peano-5-8ghz-90deg-mmcx` | pyrodrone.com | bande = {"maxMhz":5950,"minMhz":5600}, connecteur = "mmcx" |
| `geprc-peano-5-8ghz-90deg-mmcx-rhcp` | pyrodrone.com | bande = {"maxMhz":5950,"minMhz":5600}, connecteur = "mmcx", polarisation = "rhcp" |
| `geprc-peano-5-8ghz-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":5950,"minMhz":5600}, connecteur = "mmcx", polarisation = "lhcp" |
| `geprc-peano-5-8ghz-mmcx-rhcp` | newbeedrone.com | bande = {"maxMhz":5950,"minMhz":5600}, connecteur = "mmcx", polarisation = "rhcp" |
| `lumenier-axii-2-5-8ghz-mmcx-lhcp` | www.racedayquads.com | bande = {"maxMhz":6200,"minMhz":5300}, connecteur = "mmcx", polarisation = "lhcp" |
| `rushfpv-cherry-mmcx-j-straight-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5600}, connecteur = "mmcx", polarisation = "lhcp" |
| `rushfpv-cherry-mmcx-j-straight-mmcx-rhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5600}, connecteur = "mmcx", polarisation = "rhcp" |
| `rushfpv-cherry-mmcx-jw-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5600}, connecteur = "mmcx", polarisation = "lhcp" |
| `rushfpv-cherry-mmcx-jw-mmcx-rhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5600}, connecteur = "mmcx", polarisation = "rhcp" |
| `tbs-airscrew-5-8ghz-mmcx-rhcp` | www.racedayquads.com | bande = {"maxMhz":6100,"minMhz":4900}, connecteur = "mmcx", polarisation = "rhcp" |
| `tbs-triumph-pro-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "lhcp" |
| `tbs-triumph-pro-mmcx-rhcp` | newbeedrone.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "rhcp" |
| `truerc-blaze-5-8-singularity-90deg-long-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6300,"minMhz":5400}, connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-blaze-5-8-singularity-90deg-mmcx-lhcp` | newbeedrone.com | bande = {"maxMhz":6300,"minMhz":5400}, connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-85mm-90deg-mmcx-rhcp` | www.racedayquads.com | connecteur = "mmcx", polarisation = "rhcp" |
| `truerc-core-5-8ghz-85mm-mmcx-lhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-85mm-mmcx-rhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "rhcp" |
| `truerc-core-5-8ghz-90deg-125mm-mmcx-lhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-90deg-85mm-mmcx-lhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-side-feed-85mm-mmcx-lhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-side-feed-85mm-mmcx-rhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "rhcp" |
| `truerc-core-5-8ghz-side-feed-90deg-85mm-mmcx-lhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "lhcp" |
| `truerc-core-5-8ghz-side-feed-90deg-85mm-mmcx-rhcp` | pyrodrone.com | connecteur = "mmcx", polarisation = "rhcp" |
| `xilo-axii-5-8ghz-mmcx-lhcp` | www.racedayquads.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "lhcp" |
| `xilo-axii-5-8ghz-mmcx-rhcp` | www.racedayquads.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "rhcp" |
| `xilo-axii-straight-5-8ghz-mmcx-rhcp` | www.racedayquads.com | bande = {"maxMhz":6000,"minMhz":5500}, connecteur = "mmcx", polarisation = "rhcp" |
