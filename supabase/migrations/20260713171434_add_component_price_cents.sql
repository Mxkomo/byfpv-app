alter table public.components
add column price_cents integer;

alter table public.components
add constraint components_price_cents_nonnegative_check
check (price_cents is null or price_cents >= 0);
