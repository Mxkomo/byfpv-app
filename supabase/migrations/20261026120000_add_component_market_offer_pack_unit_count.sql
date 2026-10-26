-- Contenu du lot d'une offre (hélices, moteurs) : nombre de pièces vendues
-- pour price_amount. Une annonce d'hélices vend un lot ("2 paires" = 4
-- hélices, "10 paires" = 20), jamais une hélice : le Builder multipliait le
-- prix du lot par 4. NULL quand l'annonce ne le dit pas — jamais deviné ;
-- le Builder affiche alors le prix du lot sans l'ajouter au total.
-- Rempli depuis le titre de l'annonce quand il l'indique sans ambiguïté
-- (scripts/set-offer-pack-unit-counts.ts), sinon dans /review/offers.
--
-- À appliquer AVANT de déployer le code qui le lit : la lecture publique des
-- offres sélectionne cette colonne, et une colonne absente ferait échouer la
-- requête (plus aucun prix sur le site).

begin;

alter table public.component_market_offers
  add column pack_unit_count integer
    constraint component_market_offers_pack_unit_count_check
      check (pack_unit_count is null or pack_unit_count between 1 and 1000);

commit;
