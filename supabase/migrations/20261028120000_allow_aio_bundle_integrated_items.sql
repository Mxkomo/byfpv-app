-- Tinywhoop AIO boards (component_bundles.integration_mode = 'aio') may
-- carry the receiver and the VTX soldered onto them, as optional bundle
-- items. Every bundle still has exactly one flight-controller and one esc;
-- radio-receiver and video-transmitter are at most one each, and only on an
-- 'aio' bundle (a two-board stack never has them). Existing bundles (all
-- two-board stacks with two items) are unaffected.
begin;

alter table public.component_bundle_items
  drop constraint component_bundle_items_role_check,
  add constraint component_bundle_items_role_check
    check (role in ('flight-controller', 'esc', 'radio-receiver', 'video-transmitter'));

create or replace function private.enforce_component_bundle_members()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  affected_bundle_ids uuid[];
  affected_bundle_id uuid;
  bundle_integration_mode text;
  flight_controller_count integer;
  esc_count integer;
  radio_receiver_count integer;
  video_transmitter_count integer;
begin
  if tg_table_name = 'component_bundles' then
    affected_bundle_ids := array[new.id];
  elsif tg_op = 'INSERT' then
    affected_bundle_ids := array[new.bundle_id];
  elsif tg_op = 'DELETE' then
    affected_bundle_ids := array[old.bundle_id];
  else
    affected_bundle_ids := array[old.bundle_id, new.bundle_id];
  end if;

  foreach affected_bundle_id in array affected_bundle_ids loop
    continue when affected_bundle_id is null;

    select bundle.integration_mode
    into bundle_integration_mode
    from public.component_bundles bundle
    where bundle.id = affected_bundle_id;

    if found then
      select
        count(*) filter (where item.role = 'flight-controller'),
        count(*) filter (where item.role = 'esc'),
        count(*) filter (where item.role = 'radio-receiver'),
        count(*) filter (where item.role = 'video-transmitter')
      into
        flight_controller_count,
        esc_count,
        radio_receiver_count,
        video_transmitter_count
      from public.component_bundle_items item
      where item.bundle_id = affected_bundle_id;

      if flight_controller_count <> 1 or esc_count <> 1 then
        raise exception
          'A component bundle must contain exactly one flight-controller and one esc item.'
          using
            errcode = '23514',
            constraint = 'component_bundles_exact_members_check';
      end if;

      if
        (radio_receiver_count > 0 or video_transmitter_count > 0)
        and bundle_integration_mode <> 'aio'
      then
        raise exception
          'Only an aio bundle may contain radio-receiver or video-transmitter items.'
          using
            errcode = '23514',
            constraint = 'component_bundles_exact_members_check';
      end if;
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function private.enforce_component_bundle_members()
  from public, anon, authenticated;

commit;
