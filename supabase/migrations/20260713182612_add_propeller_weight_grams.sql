update public.components
set specifications = jsonb_set(
  specifications,
  '{propeller_weight_grams}',
  to_jsonb(propeller_weights.propeller_weight_grams),
  true
)
from (
  values
    ('byfpv-demo-propeller-3-inch', 4.2::numeric),
    ('byfpv-demo-propeller-3-5-inch', 4.4::numeric),
    ('byfpv-demo-propeller-4-inch', 4.6::numeric),
    ('byfpv-demo-propeller-5-inch-balanced', 4.8::numeric),
    ('byfpv-demo-propeller-5-inch-aggressive', 5.0::numeric),
    ('byfpv-demo-propeller-6-inch-long-range', 5.2::numeric)
) as propeller_weights(slug, propeller_weight_grams)
where components.slug = propeller_weights.slug;
