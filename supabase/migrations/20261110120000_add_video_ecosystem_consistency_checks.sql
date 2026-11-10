-- Video ecosystem of cameras, VTXs, digital kits and the VTX integrated on a
-- whoop AIO: specifications.video_ecosystem, optional, one of 'analog',
-- 'dji', 'walksnail', 'hdzero' or null (contract:
-- src/features/catalog/video-ecosystem.ts). The coarser video_system text
-- stays; the two must agree:
--   analog                   ⇔ an analog video_system (Analog, PAL, NTSC…)
--   dji / walksnail / hdzero ⇔ a digital one (Digital, Walksnail Avatar…)
-- A row without video_system (a digital kit) can't be analog.
--
-- No row carries the field yet: the constraints hold for every existing row.
--
-- DEPLOY ORDER: this migration, then the code that accepts video_ecosystem
-- (its strict schemas reject the field before it), then the value
-- proposals (scripts/cloud/video-ecosystem-proposals-2026-11-10.sql).

begin;

-- Same rule as isAnalogVideoSystem: a value called digital is never analog,
-- even when it mentions NTSC/PAL in a negation.
create or replace function private.is_analog_video_system(video_system text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select video_system !~* '(digital|num[ée]rique)'
    and (video_system ~* '\manalog' or video_system ~* '\m(pal|ntsc|secam)\M');
$$;

create or replace function private.video_ecosystem_is_consistent(specifications jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    coalesce(jsonb_typeof(specifications -> 'video_ecosystem'), 'null') = 'null'
    or (
      jsonb_typeof(specifications -> 'video_ecosystem') = 'string'
      and specifications ->> 'video_ecosystem' in ('analog', 'dji', 'walksnail', 'hdzero')
      and case
        when jsonb_typeof(specifications -> 'video_system') = 'string' then
          (specifications ->> 'video_ecosystem' = 'analog')
            = private.is_analog_video_system(specifications ->> 'video_system')
        else specifications ->> 'video_ecosystem' <> 'analog'
      end
    );
$$;

alter table public.components
  drop constraint if exists components_video_ecosystem_check,
  add constraint components_video_ecosystem_check
    check (private.video_ecosystem_is_consistent(specifications));

alter table public.component_bundle_items
  drop constraint if exists component_bundle_items_video_ecosystem_check,
  add constraint component_bundle_items_video_ecosystem_check
    check (private.video_ecosystem_is_consistent(specifications));

commit;
