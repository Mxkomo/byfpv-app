begin;

-- Audit pré-promotion du 2026-09-01 : retrait d'un doublon de composant,
-- clarification de 2 titres ambigus/bruts et 1 poids de frame confirmé par
-- une source officielle/revendeur. Voir le rapport d'audit pour le détail
-- des sources ; aucune valeur devinée.

-- 1. Doublon batterie TATTU R-Line 3.0 6S 1300mAh 120C : la même annonce
-- AliExpress (external_product_id 1005006108141749) a été importée deux
-- fois sous deux composants distincts, à 15 jours d'écart, avec deux prix
-- différents enregistrés sur la même offre. On conserve le plus ancien
-- (tattu-r-line-3-0-6s-1300mah-120c, qui a 2 offres réelles) et on retire
-- le plus récent via le pipeline de retrait standard (catalog_status,
-- provider_product_publications, event de traçabilité), raison "duplicate"
-- (voir component-publication-withdrawal-reasons.ts).
update public.components
set catalog_status = 'withdrawn', withdrawn_at = now()
where id = '12191f57-8ba1-410e-a136-e3827aa56323'
  and catalog_status = 'active'
  and withdrawn_at is null;

update private.provider_product_publications
set publication_status = 'withdrawn', withdrawn_at = now()
where id = '845a666d-0bff-4f1b-b943-904fb0fb2a08'
  and publication_status = 'published';

insert into private.provider_product_publication_events (
  publication_id, provider_product_id, previous_status, next_status,
  previous_public_component_id, next_public_component_id, note, created_at
)
select
  '845a666d-0bff-4f1b-b943-904fb0fb2a08',
  '31adaf3c-643e-4320-a900-612b7ea893e2',
  'published', 'withdrawn',
  '12191f57-8ba1-410e-a136-e3827aa56323',
  '12191f57-8ba1-410e-a136-e3827aa56323',
  'withdrawal-reason:duplicate', now()
-- Sur une base neuve (supabase db reset), la publication ciblée n'existe
-- pas : aucune ligne insérée, comme les updates ci-dessus qui ne ciblent
-- alors rien. Effet inchangé là où elle existe (cloud, déjà appliqué).
where exists (
  select 1 from private.provider_product_publications
  where id = '845a666d-0bff-4f1b-b943-904fb0fb2a08'
)
and not exists (
  select 1 from private.provider_product_publication_events
  where publication_id = '845a666d-0bff-4f1b-b943-904fb0fb2a08'
    and next_status = 'withdrawn'
);

-- 2. Collision de titre entre deux moteurs iFlight XING2 2207 1750KV
-- réellement différents (poids, arbre et plage de cellules distincts en
-- base). Seul celui-ci a une distinction confirmée par sa propre fiche
-- produit déjà importée ("Version: CW Screw Thread") ; l'autre n'a aucune
-- indication de sens équivalente en base, donc pas de renommage inventé
-- pour lui — le suffixe "CW" suffit à distinguer les deux titres.
update public.components
set model = 'XING2 2207 1750KV CW'
where slug = 'iflight-xing2-2207-1750kv-2'
  and model = 'XING2 2207 1750KV';

-- 3. Titre brut de fiche produit non nettoyé (Gens Ace). Marque et libellé
-- courts confirmés par le contenu même de l'ancien "model" (qui mentionne
-- "Gens ACE"), format aligné sur les autres batteries du catalogue.
update public.components
set brand = 'Gens Ace', model = '1300mAh 6S 75C'
where slug = 'batterie-lipo-gens-ace-1300mah-75c'
  and brand = 'ACE';

-- 4. Poids de frame confirmé (source : RaceDayQuads, fiche produit
-- "~155g (including printouts)"). La page officielle axisflying.com a
-- renvoyé des valeurs incohérentes selon la requête et n'a pas été
-- retenue comme source.
update public.components
set specifications = jsonb_set(specifications, '{frame_weight_grams}', '155'::jsonb)
where slug = 'axisflying-manta-5-se-v2-squashed-x'
  and specifications->'frame_weight_grams' = 'null'::jsonb;

commit;
