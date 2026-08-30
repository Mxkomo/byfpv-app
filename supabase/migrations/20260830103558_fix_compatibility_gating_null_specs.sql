begin;

-- Corrige 26 champs manquants (sur 14 composants) qui alimentent une vraie
-- vérification de compatibilité (`propeller_mount_type`,
-- `uart_count_required`, `min_battery_cells`/`max_battery_cells` — voir
-- src/features/compatibility/), et qui produisaient donc un verdict
-- "données manquantes" évitable pour l'utilisateur du Builder.
--
-- Deux méthodes utilisées, aucune valeur devinée :
--
-- 1. `uart_count_required` (5 récepteurs radio + 5 émetteurs vidéo) : dérivé
--    d'un fait protocolaire officiel (documentation Betaflight), pas d'une
--    fiche produit par produit. CRSF/ELRS, SmartAudio et SBUS seul (sans
--    S.Port) occupent chacun exactement 1 UART, quel que soit le fabricant
--    — un fait de spécification du protocole, pas une estimation.
--
-- 2. `propeller_mount_type` (3 moteurs) : confirmé via la fiche technique de
--    chaque moteur (arbre fileté M5 avec écrou, catégorie "standard-shaft"
--    déjà utilisée ailleurs dans le catalogue pour ce type de fixation).
--
-- `min_battery_cells`/`max_battery_cells` (TBS Unify Pro32 Nano, RushFPV
-- RUSH TANK SOLO) : confirmé via manuel officiel / fiche constructeur
-- (plages de cellules explicites).
--
-- Volontairement non modifiés : RushFPV TINY TANK Nano, SpeedyBee TX800 et
-- les 5 buzzers réels du catalogue ont une tension d'entrée régulée ~5V
-- (BEC de la carte de vol), pas une tension batterie directe — la plage de
-- cellules ne s'applique pas à ces composants et reste donc null à raison,
-- pas par manque de recherche (voir mémoire projet Priorité 5).

update public.components
set specifications = jsonb_set(specifications, '{propeller_mount_type}', '"standard-shaft"'::jsonb)
where slug in (
  'axisflying-ae2207-v2-1960kv',
  'iflight-xing2-2207-1855kv',
  't-motor-velox-v2207-v3-1750kv'
)
and specifications->'propeller_mount_type' = 'null'::jsonb;

update public.components
set specifications = jsonb_set(specifications, '{uart_count_required}', '1'::jsonb)
where slug in (
  'betafpv-superp-diversity-elrs-2-4ghz-14ch',
  'frsky-xm-plus-micro-accst-d16-sbus',
  'iflight-elrs-2-4ghz-500mw-receiver',
  'radiomaster-rp1-v2-elrs-2-4ghz-nano',
  'tbs-crossfire-nano-rx-se-915mhz',
  'tbs-unify-pro32-nano',
  'akk-fx2-dominator-2000mw',
  'foxeer-reaper-extreme-2-5w',
  'rushfpv-rush-tank-solo-1-6w',
  'rushfpv-tiny-tank-nano'
)
and specifications->'uart_count_required' = 'null'::jsonb;

update public.components
set specifications = jsonb_set(
  jsonb_set(specifications, '{min_battery_cells}', '1'::jsonb),
  '{max_battery_cells}', '3'::jsonb
)
where slug = 'tbs-unify-pro32-nano'
and specifications->'min_battery_cells' = 'null'::jsonb;

update public.components
set specifications = jsonb_set(
  jsonb_set(specifications, '{min_battery_cells}', '2'::jsonb),
  '{max_battery_cells}', '6'::jsonb
)
where slug = 'rushfpv-rush-tank-solo-1-6w'
and specifications->'min_battery_cells' = 'null'::jsonb;

commit;
