create table public.component_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint component_categories_slug_not_blank check (btrim(slug) <> ''),
  constraint component_categories_name_not_blank check (btrim(name) <> '')
);

create table public.components (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null,
  brand text not null,
  model text not null,
  slug text not null unique,
  description text,
  image_url text,
  specifications jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint components_category_id_fkey foreign key (category_id)
    references public.component_categories(id)
    on delete restrict,
  constraint components_brand_not_blank check (btrim(brand) <> ''),
  constraint components_model_not_blank check (btrim(model) <> ''),
  constraint components_slug_not_blank check (btrim(slug) <> ''),
  constraint components_specifications_is_object check (
    jsonb_typeof(specifications) = 'object'
  )
);

create index components_category_id_idx
  on public.components(category_id);

create index components_brand_idx
  on public.components(brand);

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger component_categories_set_updated_at
before update on public.component_categories
for each row
execute function public.set_updated_at();

create trigger components_set_updated_at
before update on public.components
for each row
execute function public.set_updated_at();

alter table public.component_categories enable row level security;
alter table public.components enable row level security;

grant select on public.component_categories to anon, authenticated;
grant select on public.components to anon, authenticated;

create policy component_categories_public_read
on public.component_categories
for select
to anon, authenticated
using (true);

create policy components_public_read
on public.components
for select
to anon, authenticated
using (true);
