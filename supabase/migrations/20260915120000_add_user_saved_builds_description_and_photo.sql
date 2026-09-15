begin;

alter table public.user_saved_builds
  add column description text,
  add column photo_url text;

alter table public.user_saved_builds
  add constraint user_saved_builds_description_max_length
    check (description is null or char_length(description) <= 1000);

commit;
