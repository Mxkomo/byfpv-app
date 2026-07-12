with frame_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'frame',
    'Frames',
    'catégorie des châssis de drones FPV'
  )
  on conflict (slug) do update
    set
      name = excluded.name,
      description = excluded.description
  returning id
)
insert into public.components (
  category_id,
  brand,
  model,
  slug,
  description,
  image_url,
  specifications
)
select
  frame_category.id,
  frame_data.brand,
  frame_data.model,
  frame_data.slug,
  frame_data.description,
  frame_data.image_url,
  frame_data.specifications
from frame_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Frame 5',
      'byfpv-demo-frame-5',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 225,
        "max_prop_size_inches": 5,
        "motor_mount_patterns_mm": ["16x16", "19x19"],
        "stack_mount_patterns_mm": ["20x20", "30.5x30.5"],
        "camera_widths_mm": [19, 20],
        "frame_weight_grams": 118,
        "frame_format": "freestyle-x"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Frame Compact',
      'byfpv-demo-frame-compact',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 185,
        "max_prop_size_inches": 3.5,
        "motor_mount_patterns_mm": ["12x12", "16x16"],
        "stack_mount_patterns_mm": ["20x20", "25.5x25.5"],
        "camera_widths_mm": [14, 19],
        "frame_weight_grams": 82,
        "frame_format": "compact-deadcat"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Frame Freestyle',
      'byfpv-demo-frame-freestyle',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 230,
        "max_prop_size_inches": 5.1,
        "motor_mount_patterns_mm": ["16x16", "19x19"],
        "stack_mount_patterns_mm": ["20x20", "30.5x30.5"],
        "camera_widths_mm": [19, 20],
        "frame_weight_grams": 124,
        "frame_format": "freestyle-stretched-x"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Frame Lightweight',
      'byfpv-demo-frame-lightweight',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 210,
        "max_prop_size_inches": 5,
        "motor_mount_patterns_mm": ["16x16"],
        "stack_mount_patterns_mm": ["20x20", "25.5x25.5"],
        "camera_widths_mm": [14, 19],
        "frame_weight_grams": 94,
        "frame_format": "lightweight-x"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Frame Long Range',
      'byfpv-demo-frame-long-range',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 255,
        "max_prop_size_inches": 6,
        "motor_mount_patterns_mm": ["16x16", "19x19"],
        "stack_mount_patterns_mm": ["20x20", "30.5x30.5"],
        "camera_widths_mm": [19, 20],
        "frame_weight_grams": 148,
        "frame_format": "long-range-deadcat"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Frame Cinematic',
      'byfpv-demo-frame-cinematic',
      'Donnée fictive de démonstration pour tester le catalogue de frames FPV.',
      null::text,
      '{
        "wheelbase_mm": 250,
        "max_prop_size_inches": 5,
        "motor_mount_patterns_mm": ["16x16", "19x19"],
        "stack_mount_patterns_mm": ["20x20", "30.5x30.5"],
        "camera_widths_mm": [19, 20, 22],
        "frame_weight_grams": 138,
        "frame_format": "cinematic-wide-x"
      }'::jsonb
    )
) as frame_data (
  brand,
  model,
  slug,
  description,
  image_url,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    specifications = excluded.specifications;

with propeller_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'propeller',
    'Hélices',
    'catégorie des hélices pour drones FPV'
  )
  on conflict (slug) do update
    set
      name = excluded.name,
      description = excluded.description
  returning id
)
insert into public.components (
  category_id,
  brand,
  model,
  slug,
  description,
  image_url,
  specifications
)
select
  propeller_category.id,
  propeller_data.brand,
  propeller_data.model,
  propeller_data.slug,
  propeller_data.description,
  propeller_data.image_url,
  propeller_data.specifications
from propeller_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 3 Inch',
      'byfpv-demo-propeller-3-inch',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 3,
        "pitch_inches": 2.8,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5,
        "material": "polycarbonate",
        "mount_type": "t-mount"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 3.5 Inch',
      'byfpv-demo-propeller-3-5-inch',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 3.5,
        "pitch_inches": 2.9,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5.2,
        "material": "polycarbonate",
        "mount_type": "t-mount"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 4 Inch',
      'byfpv-demo-propeller-4-inch',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 4,
        "pitch_inches": 3.2,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5.4,
        "material": "polycarbonate",
        "mount_type": "t-mount"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 5 Inch Balanced',
      'byfpv-demo-propeller-5-inch-balanced',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 5,
        "pitch_inches": 3.8,
        "blade_count": 3,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 6.8,
        "material": "polycarbonate",
        "mount_type": "standard-shaft"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 5 Inch Aggressive',
      'byfpv-demo-propeller-5-inch-aggressive',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 5,
        "pitch_inches": 4.6,
        "blade_count": 3,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 7,
        "material": "polycarbonate",
        "mount_type": "standard-shaft"
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 6 Inch Long Range',
      'byfpv-demo-propeller-6-inch-long-range',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      '{
        "diameter_inches": 6,
        "pitch_inches": 3.5,
        "blade_count": 2,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 7.4,
        "material": "polycarbonate",
        "mount_type": "standard-shaft"
      }'::jsonb
    )
) as propeller_data (
  brand,
  model,
  slug,
  description,
  image_url,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    specifications = excluded.specifications;
