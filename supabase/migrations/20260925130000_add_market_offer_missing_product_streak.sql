-- Détection automatique des annonces retirées (audit qualité du
-- 2026-09-23, E1) : le job quotidien scripts/refresh-market-offers.ts
-- compte les réponses AliExpress "détail sans produit" consécutives pour
-- chaque offre, et la passe en availability_status = 'unavailable' au-delà
-- d'un seuil (voir src/server/market-offer-refresh/missing-product-streak.ts).
-- Une réponse avec produit remet le compteur à zéro.

begin;

alter table public.component_market_offers
  add column missing_product_streak integer not null default 0
    constraint component_market_offers_missing_product_streak_check
      check (missing_product_streak >= 0);

alter table public.component_bundle_market_offers
  add column missing_product_streak integer not null default 0
    constraint component_bundle_market_offers_missing_product_streak_check
      check (missing_product_streak >= 0);

commit;
