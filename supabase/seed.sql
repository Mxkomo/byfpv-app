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
  price_cents,
  specifications
)
select
  frame_category.id,
  frame_data.brand,
  frame_data.model,
  frame_data.slug,
  frame_data.description,
  frame_data.image_url,
  frame_data.price_cents,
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
      3999,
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
      4499,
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
      4999,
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
      5499,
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
      5999,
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
      6499,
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
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with buzzer_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'buzzer',
    'Buzzers',
    'catégorie des buzzers autonomes pour drones FPV'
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
  price_cents,
  specifications
)
select
  buzzer_category.id,
  buzzer_data.brand,
  buzzer_data.model,
  buzzer_data.slug,
  buzzer_data.description,
  buzzer_data.image_url,
  buzzer_data.price_cents,
  buzzer_data.specifications
from buzzer_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Nano Backup 2-4S',
      'byfpv-demo-buzzer-nano-backup-2-4s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      999,
      '{
        "buzzer_type": "Autonomous lost model buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 2,
        "max_battery_cells": 4,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 20,
        "backup_runtime_minutes": 20,
        "sound_level_db": 85,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": true,
        "mounting_style": "Adhesive pad",
        "buzzer_weight_grams": 2.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Micro Backup 2-6S',
      'byfpv-demo-buzzer-micro-backup-2-6s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      1199,
      '{
        "buzzer_type": "Autonomous lost model buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 2,
        "max_battery_cells": 6,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 30,
        "backup_runtime_minutes": 30,
        "sound_level_db": 90,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": true,
        "mounting_style": "Adhesive pad",
        "buzzer_weight_grams": 4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Finder Pro 3-6S',
      'byfpv-demo-buzzer-finder-pro-3-6s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      1399,
      '{
        "buzzer_type": "Autonomous lost model buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 50,
        "backup_runtime_minutes": 60,
        "sound_level_db": 100,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": true,
        "mounting_style": "Zip tie",
        "buzzer_weight_grams": 7
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Long Range 4-8S',
      'byfpv-demo-buzzer-long-range-4-8s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      1599,
      '{
        "buzzer_type": "Long range autonomous buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 4,
        "max_battery_cells": 8,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 80,
        "backup_runtime_minutes": 120,
        "sound_level_db": 110,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": true,
        "mounting_style": "Screw mount",
        "buzzer_weight_grams": 10
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Lightweight 1-2S',
      'byfpv-demo-buzzer-lightweight-1-2s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      1799,
      '{
        "buzzer_type": "Lightweight autonomous buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 1,
        "max_battery_cells": 2,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 15,
        "backup_runtime_minutes": 15,
        "sound_level_db": 80,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": false,
        "mounting_style": "Adhesive pad",
        "buzzer_weight_grams": 1.8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Buzzer Dual Alarm 2-8S',
      'byfpv-demo-buzzer-dual-alarm-2-8s',
      'Donnée fictive de démonstration pour tester le catalogue de buzzers autonomes FPV.',
      null::text,
      1999,
      '{
        "buzzer_type": "Dual alarm autonomous buzzer",
        "power_source": "Main battery with backup cell",
        "min_battery_cells": 2,
        "max_battery_cells": 8,
        "control_interface": "Flight controller buzzer pad",
        "self_powered": true,
        "backup_battery_capacity_mah": 60,
        "backup_runtime_minutes": 90,
        "sound_level_db": 105,
        "lost_model_alarm_supported": true,
        "low_voltage_alarm_supported": true,
        "mounting_style": "Zip tie",
        "buzzer_weight_grams": 8.5
      }'::jsonb
    )
) as buzzer_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with video_antenna_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'video-antenna',
    'Antennes vidéo',
    'catégorie des antennes vidéo pour drones FPV'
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
  price_cents,
  specifications
)
select
  video_antenna_category.id,
  video_antenna_data.brand,
  video_antenna_data.model,
  video_antenna_data.slug,
  video_antenna_data.description,
  video_antenna_data.image_url,
  video_antenna_data.price_cents,
  video_antenna_data.specifications
from video_antenna_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Nano Linear 5.8 U.FL',
      'byfpv-demo-antenna-nano-linear-5-8-ufl',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      1299,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "5.8 GHz",
        "polarization": "Linear",
        "connector_type": "U.FL",
        "gain_dbi": 1.5,
        "impedance_ohms": 50,
        "vswr": 1.5,
        "max_input_power_watts": 2,
        "cable_length_mm": 60,
        "antenna_length_mm": 45,
        "mounting_style": "Flexible whip",
        "weather_resistant": false,
        "antenna_weight_grams": 1.2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Stubby RHCP 5.8 U.FL',
      'byfpv-demo-antenna-stubby-rhcp-5-8-ufl',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      1499,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "5.8 GHz",
        "polarization": "RHCP",
        "connector_type": "U.FL",
        "gain_dbi": 2,
        "impedance_ohms": 50,
        "vswr": 1.4,
        "max_input_power_watts": 2,
        "cable_length_mm": 50,
        "antenna_length_mm": 35,
        "mounting_style": "Stubby",
        "weather_resistant": false,
        "antenna_weight_grams": 1.8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Micro RHCP 5.8 MMCX',
      'byfpv-demo-antenna-micro-rhcp-5-8-mmcx',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      1699,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "5.8 GHz",
        "polarization": "RHCP",
        "connector_type": "MMCX",
        "gain_dbi": 2.5,
        "impedance_ohms": 50,
        "vswr": 1.3,
        "max_input_power_watts": 5,
        "cable_length_mm": 80,
        "antenna_length_mm": 55,
        "mounting_style": "Flexible whip",
        "weather_resistant": true,
        "antenna_weight_grams": 3.2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Long Range LHCP 5.8 MMCX',
      'byfpv-demo-antenna-long-range-lhcp-5-8-mmcx',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      1899,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "5.8 GHz",
        "polarization": "LHCP",
        "connector_type": "MMCX",
        "gain_dbi": 3.5,
        "impedance_ohms": 50,
        "vswr": 1.25,
        "max_input_power_watts": 5,
        "cable_length_mm": 100,
        "antenna_length_mm": 95,
        "mounting_style": "Rigid stem",
        "weather_resistant": true,
        "antenna_weight_grams": 5.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Omni RHCP 5.8 SMA',
      'byfpv-demo-antenna-omni-rhcp-5-8-sma',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      2199,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "5.8 GHz",
        "polarization": "RHCP",
        "connector_type": "SMA",
        "gain_dbi": 3,
        "impedance_ohms": 50,
        "vswr": 1.3,
        "max_input_power_watts": 10,
        "cable_length_mm": 120,
        "antenna_length_mm": 85,
        "mounting_style": "Rigid stem",
        "weather_resistant": true,
        "antenna_weight_grams": 8.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Antenna Long Range Linear 1.3 SMA',
      'byfpv-demo-antenna-long-range-linear-1-3-sma',
      'Donnée fictive de démonstration pour tester le catalogue d’antennes vidéo FPV.',
      null::text,
      2499,
      '{
        "antenna_type": "Omnidirectional",
        "frequency_band": "1.3 GHz",
        "polarization": "Linear",
        "connector_type": "SMA",
        "gain_dbi": 2.2,
        "impedance_ohms": 50,
        "vswr": 1.5,
        "max_input_power_watts": 10,
        "cable_length_mm": 150,
        "antenna_length_mm": 180,
        "mounting_style": "Flexible whip",
        "weather_resistant": true,
        "antenna_weight_grams": 12
      }'::jsonb
    )
) as video_antenna_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with gps_module_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'gps-module',
    'Modules GPS',
    'catégorie des modules GPS pour drones FPV'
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
  price_cents,
  specifications
)
select
  gps_module_category.id,
  gps_module_data.brand,
  gps_module_data.model,
  gps_module_data.slug,
  gps_module_data.description,
  gps_module_data.image_url,
  gps_module_data.price_cents,
  gps_module_data.specifications
from gps_module_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Nano 5 Hz',
      'byfpv-demo-gps-nano-5hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      1299,
      '{
        "module_type": "GPS",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "supported_constellations": "GPS+GLONASS",
        "update_rate_hz": 5,
        "position_accuracy_meters": 2.5,
        "cold_start_time_seconds": 30,
        "hot_start_time_seconds": 2,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "compass_supported": false,
        "antenna_type": "Ceramic patch",
        "gps_weight_grams": 4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Micro 10 Hz',
      'byfpv-demo-gps-micro-10hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      1499,
      '{
        "module_type": "GPS",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "supported_constellations": "GPS+GLONASS+Galileo",
        "update_rate_hz": 10,
        "position_accuracy_meters": 2,
        "cold_start_time_seconds": 28,
        "hot_start_time_seconds": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "compass_supported": false,
        "antenna_type": "Ceramic patch",
        "gps_weight_grams": 6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Compass 10 Hz',
      'byfpv-demo-gps-compass-10hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      1699,
      '{
        "module_type": "GPS with compass",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "supported_constellations": "GPS+GLONASS+Galileo",
        "update_rate_hz": 10,
        "position_accuracy_meters": 2,
        "cold_start_time_seconds": 27,
        "hot_start_time_seconds": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "compass_supported": true,
        "antenna_type": "Ceramic patch",
        "gps_weight_grams": 8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Long Range 10 Hz',
      'byfpv-demo-gps-long-range-10hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      1899,
      '{
        "module_type": "GPS",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "supported_constellations": "GPS+GLONASS+Galileo+BeiDou",
        "update_rate_hz": 10,
        "position_accuracy_meters": 1.5,
        "cold_start_time_seconds": 25,
        "hot_start_time_seconds": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "compass_supported": false,
        "antenna_type": "Amplified ceramic patch",
        "gps_weight_grams": 9.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Rescue Dual UART 20 Hz',
      'byfpv-demo-gps-rescue-dual-uart-20hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      2199,
      '{
        "module_type": "GPS rescue module",
        "fc_connection": "UART",
        "uart_count_required": 2,
        "supported_constellations": "GPS+GLONASS+Galileo+BeiDou",
        "update_rate_hz": 20,
        "position_accuracy_meters": 1,
        "cold_start_time_seconds": 20,
        "hot_start_time_seconds": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "compass_supported": true,
        "antenna_type": "Amplified ceramic patch",
        "gps_weight_grams": 11
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo GPS Lightweight 1S 5 Hz',
      'byfpv-demo-gps-lightweight-1s-5hz',
      'Donnée fictive de démonstration pour tester le catalogue de modules GPS FPV.',
      null::text,
      2499,
      '{
        "module_type": "GPS",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "supported_constellations": "GPS+BeiDou",
        "update_rate_hz": 5,
        "position_accuracy_meters": 3,
        "cold_start_time_seconds": 35,
        "hot_start_time_seconds": 3,
        "min_input_voltage_volts": 3.3,
        "max_input_voltage_volts": 5.5,
        "compass_supported": false,
        "antenna_type": "Flexible patch",
        "gps_weight_grams": 2.8
      }'::jsonb
    )
) as gps_module_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with radio_receiver_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'radio-receiver',
    'Récepteurs radio',
    'catégorie des récepteurs radio pour drones FPV'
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
  price_cents,
  specifications
)
select
  radio_receiver_category.id,
  radio_receiver_data.brand,
  radio_receiver_data.model,
  radio_receiver_data.slug,
  radio_receiver_data.description,
  radio_receiver_data.image_url,
  radio_receiver_data.price_cents,
  radio_receiver_data.specifications
from radio_receiver_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo RX Micro 2.4 Single',
      'byfpv-demo-rx-micro-2-4-single',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      1499,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink 2.4",
        "frequency_band": "2.4 GHz",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "telemetry_supported": true,
        "diversity_type": "Single",
        "antenna_count": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "failsafe_supported": true,
        "receiver_weight_grams": 1.2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo RX Nano 2.4 Diversity',
      'byfpv-demo-rx-nano-2-4-diversity',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      1799,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink 2.4",
        "frequency_band": "2.4 GHz",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "telemetry_supported": true,
        "diversity_type": "True diversity",
        "antenna_count": 2,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 5.5,
        "failsafe_supported": true,
        "receiver_weight_grams": 2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo RX Long Range 868',
      'byfpv-demo-rx-long-range-868',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      1999,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink LR",
        "frequency_band": "868 MHz",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "telemetry_supported": true,
        "diversity_type": "Single",
        "antenna_count": 1,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 8.4,
        "failsafe_supported": true,
        "receiver_weight_grams": 2.6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo RX Long Range 915 Diversity',
      'byfpv-demo-rx-long-range-915-diversity',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      2299,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink LR",
        "frequency_band": "915 MHz",
        "fc_connection": "UART",
        "uart_count_required": 1,
        "telemetry_supported": true,
        "diversity_type": "True diversity",
        "antenna_count": 2,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 8.4,
        "failsafe_supported": true,
        "receiver_weight_grams": 3.4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo RX Twin 2.4',
      'byfpv-demo-rx-twin-2-4',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      2499,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink Twin",
        "frequency_band": "2.4 GHz",
        "fc_connection": "UART",
        "uart_count_required": 2,
        "telemetry_supported": true,
        "diversity_type": "Dual receiver",
        "antenna_count": 2,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 8.4,
        "failsafe_supported": true,
        "receiver_weight_grams": 3.8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo RX Hybrid 2.4 915',
      'byfpv-demo-rx-hybrid-2-4-915',
      'Donnée fictive de démonstration pour tester le catalogue de récepteurs radio FPV.',
      null::text,
      2799,
      '{
        "receiver_type": "Serial receiver",
        "radio_protocol": "ByLink Hybrid",
        "frequency_band": "2.4 GHz / 915 MHz",
        "fc_connection": "UART",
        "uart_count_required": 2,
        "telemetry_supported": true,
        "diversity_type": "Dual-band diversity",
        "antenna_count": 2,
        "min_input_voltage_volts": 4.5,
        "max_input_voltage_volts": 12,
        "failsafe_supported": true,
        "receiver_weight_grams": 4.8
      }'::jsonb
    )
) as radio_receiver_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with video_transmitter_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'video-transmitter',
    'Émetteurs vidéo',
    'catégorie des émetteurs vidéo pour drones FPV'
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
  price_cents,
  specifications
)
select
  video_transmitter_category.id,
  video_transmitter_data.brand,
  video_transmitter_data.model,
  video_transmitter_data.slug,
  video_transmitter_data.description,
  video_transmitter_data.image_url,
  video_transmitter_data.price_cents,
  video_transmitter_data.specifications
from video_transmitter_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Nano Analog 200',
      'byfpv-demo-vtx-nano-analog-200',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      2499,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Analog",
        "frequency_band": "5.8 GHz",
        "channel_count": 8,
        "min_battery_cells": 2,
        "max_battery_cells": 4,
        "power_source": "direct-battery",
        "max_output_power_mw": 200,
        "fc_connection": "UART",
        "uart_count_required": 1,
        "antenna_connector": "U.FL",
        "pit_mode_supported": true,
        "microphone_supported": false,
        "vtx_weight_grams": 4.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Micro Analog 600',
      'byfpv-demo-vtx-micro-analog-600',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      2999,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Analog",
        "frequency_band": "5.8 GHz",
        "channel_count": 8,
        "min_battery_cells": 2,
        "max_battery_cells": 6,
        "power_source": "direct-battery",
        "max_output_power_mw": 600,
        "fc_connection": "UART",
        "uart_count_required": 1,
        "antenna_connector": "U.FL",
        "pit_mode_supported": true,
        "microphone_supported": true,
        "vtx_weight_grams": 7.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Long Range Analog 1000',
      'byfpv-demo-vtx-long-range-analog-1000',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      3499,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Analog",
        "frequency_band": "5.8 GHz",
        "channel_count": 10,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "power_source": "direct-battery",
        "max_output_power_mw": 1000,
        "fc_connection": "UART",
        "uart_count_required": 1,
        "antenna_connector": "MMCX",
        "pit_mode_supported": true,
        "microphone_supported": true,
        "vtx_weight_grams": 11
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Pro Analog 1600',
      'byfpv-demo-vtx-pro-analog-1600',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      3999,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Analog",
        "frequency_band": "5.8 GHz",
        "channel_count": 10,
        "min_battery_cells": 4,
        "max_battery_cells": 8,
        "power_source": "direct-battery",
        "max_output_power_mw": 1600,
        "fc_connection": "UART",
        "uart_count_required": 1,
        "antenna_connector": "MMCX",
        "pit_mode_supported": true,
        "microphone_supported": true,
        "vtx_weight_grams": 17
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Compact Digital 700',
      'byfpv-demo-vtx-compact-digital-700',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      4499,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Digital",
        "frequency_band": "5.8 GHz",
        "channel_count": 8,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "power_source": "direct-battery",
        "max_output_power_mw": 700,
        "fc_connection": "UART",
        "uart_count_required": 1,
        "antenna_connector": "U.FL",
        "pit_mode_supported": true,
        "microphone_supported": false,
        "vtx_weight_grams": 14
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo VTX Pro Digital 1200',
      'byfpv-demo-vtx-pro-digital-1200',
      'Donnée fictive de démonstration pour tester le catalogue d’émetteurs vidéo FPV.',
      null::text,
      4999,
      '{
        "transmitter_type": "Standalone VTX",
        "video_system": "Digital",
        "frequency_band": "5.8 GHz",
        "channel_count": 10,
        "min_battery_cells": 4,
        "max_battery_cells": 8,
        "power_source": "direct-battery",
        "max_output_power_mw": 1200,
        "fc_connection": "UART",
        "uart_count_required": 2,
        "antenna_connector": "MMCX",
        "pit_mode_supported": true,
        "microphone_supported": false,
        "vtx_weight_grams": 22
      }'::jsonb
    )
) as video_transmitter_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with fpv_camera_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'fpv-camera',
    'Caméras FPV',
    'catégorie des caméras embarquées pour drones FPV'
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
  price_cents,
  specifications
)
select
  fpv_camera_category.id,
  fpv_camera_data.brand,
  fpv_camera_data.model,
  fpv_camera_data.slug,
  fpv_camera_data.description,
  fpv_camera_data.image_url,
  fpv_camera_data.price_cents,
  fpv_camera_data.specifications
from fpv_camera_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Nano Analog 1200',
      'byfpv-demo-camera-nano-analog-1200',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      2499,
      '{
        "camera_type": "FPV camera",
        "video_system": "Analog",
        "sensor_type": "CMOS",
        "aspect_ratio": "4:3",
        "video_resolution": "1200 TVL",
        "frame_rate_fps": 60,
        "field_of_view_degrees": 160,
        "min_input_voltage_volts": 5,
        "max_input_voltage_volts": 36,
        "camera_format": "Nano",
        "camera_width_mm": 14,
        "low_light_supported": true,
        "camera_weight_grams": 3.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Micro Analog 1500',
      'byfpv-demo-camera-micro-analog-1500',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      2999,
      '{
        "camera_type": "FPV camera",
        "video_system": "Analog",
        "sensor_type": "CMOS",
        "aspect_ratio": "4:3 / 16:9",
        "video_resolution": "1500 TVL",
        "frame_rate_fps": 60,
        "field_of_view_degrees": 145,
        "min_input_voltage_volts": 5,
        "max_input_voltage_volts": 36,
        "camera_format": "Micro",
        "camera_width_mm": 19,
        "low_light_supported": true,
        "camera_weight_grams": 6.2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Low Light Analog 1000',
      'byfpv-demo-camera-low-light-analog-1000',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      3499,
      '{
        "camera_type": "FPV camera",
        "video_system": "Analog",
        "sensor_type": "Starlight CMOS",
        "aspect_ratio": "4:3",
        "video_resolution": "1000 TVL",
        "frame_rate_fps": 50,
        "field_of_view_degrees": 150,
        "min_input_voltage_volts": 5,
        "max_input_voltage_volts": 36,
        "camera_format": "Micro",
        "camera_width_mm": 19,
        "low_light_supported": true,
        "camera_weight_grams": 7.1
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Nano Digital 720p',
      'byfpv-demo-camera-nano-digital-720p',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      3999,
      '{
        "camera_type": "FPV camera",
        "video_system": "Digital",
        "sensor_type": "CMOS",
        "aspect_ratio": "16:9",
        "video_resolution": "1280x720",
        "frame_rate_fps": 60,
        "field_of_view_degrees": 155,
        "min_input_voltage_volts": 5,
        "max_input_voltage_volts": 20,
        "camera_format": "Nano",
        "camera_width_mm": 14,
        "low_light_supported": false,
        "camera_weight_grams": 8.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Micro Digital 1080p',
      'byfpv-demo-camera-micro-digital-1080p',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      4499,
      '{
        "camera_type": "FPV camera",
        "video_system": "Digital",
        "sensor_type": "CMOS",
        "aspect_ratio": "16:9",
        "video_resolution": "1920x1080",
        "frame_rate_fps": 60,
        "field_of_view_degrees": 150,
        "min_input_voltage_volts": 5,
        "max_input_voltage_volts": 25,
        "camera_format": "Micro",
        "camera_width_mm": 19,
        "low_light_supported": true,
        "camera_weight_grams": 12
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Camera Pro Digital 1080p120',
      'byfpv-demo-camera-pro-digital-1080p120',
      'Donnée fictive de démonstration pour tester le catalogue de caméras FPV.',
      null::text,
      4999,
      '{
        "camera_type": "FPV camera",
        "video_system": "Digital",
        "sensor_type": "CMOS",
        "aspect_ratio": "16:9",
        "video_resolution": "1920x1080",
        "frame_rate_fps": 120,
        "field_of_view_degrees": 140,
        "min_input_voltage_volts": 7,
        "max_input_voltage_volts": 26,
        "camera_format": "Full size",
        "camera_width_mm": 22,
        "low_light_supported": true,
        "camera_weight_grams": 18
      }'::jsonb
    )
) as fpv_camera_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with battery_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'battery',
    'Batteries',
    'catégorie des batteries LiPo pour drones FPV'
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
  price_cents,
  specifications
)
select
  battery_category.id,
  battery_data.brand,
  battery_data.model,
  battery_data.slug,
  battery_data.description,
  battery_data.image_url,
  battery_data.price_cents,
  battery_data.specifications
from battery_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 2S 850mAh',
      'byfpv-demo-battery-2s-850mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      1999,
      '{
        "chemistry": "LiPo",
        "cell_count": 2,
        "capacity_mah": 850,
        "continuous_discharge_c": 75,
        "burst_discharge_c": 150,
        "connector_type": "XT30",
        "battery_weight_grams": 48
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 3S 1100mAh',
      'byfpv-demo-battery-3s-1100mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      2299,
      '{
        "chemistry": "LiPo",
        "cell_count": 3,
        "capacity_mah": 1100,
        "continuous_discharge_c": 80,
        "burst_discharge_c": 160,
        "connector_type": "XT30",
        "battery_weight_grams": 95
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 4S 850mAh',
      'byfpv-demo-battery-4s-850mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      2499,
      '{
        "chemistry": "LiPo",
        "cell_count": 4,
        "capacity_mah": 850,
        "continuous_discharge_c": 95,
        "burst_discharge_c": 190,
        "connector_type": "XT30",
        "battery_weight_grams": 102
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 4S 1500mAh',
      'byfpv-demo-battery-4s-1500mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      2799,
      '{
        "chemistry": "LiPo",
        "cell_count": 4,
        "capacity_mah": 1500,
        "continuous_discharge_c": 100,
        "burst_discharge_c": 200,
        "connector_type": "XT60",
        "battery_weight_grams": 185
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 5S 1300mAh',
      'byfpv-demo-battery-5s-1300mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      3199,
      '{
        "chemistry": "LiPo",
        "cell_count": 5,
        "capacity_mah": 1300,
        "continuous_discharge_c": 100,
        "burst_discharge_c": 200,
        "connector_type": "XT60",
        "battery_weight_grams": 205
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Battery 6S 1300mAh',
      'byfpv-demo-battery-6s-1300mah',
      'Donnée fictive de démonstration pour tester le catalogue de batteries LiPo FPV.',
      null::text,
      3599,
      '{
        "chemistry": "LiPo",
        "cell_count": 6,
        "capacity_mah": 1300,
        "continuous_discharge_c": 120,
        "burst_discharge_c": 240,
        "connector_type": "XT60",
        "battery_weight_grams": 225
      }'::jsonb
    )
) as battery_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with esc_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'esc',
    'ESC',
    'catégorie des contrôleurs électroniques de vitesse pour drones FPV'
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
  price_cents,
  specifications
)
select
  esc_category.id,
  esc_data.brand,
  esc_data.model,
  esc_data.slug,
  esc_data.description,
  esc_data.image_url,
  esc_data.price_cents,
  esc_data.specifications
from esc_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 20A 2-4S 16x16',
      'byfpv-demo-esc-20a-2-4s-16x16',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      3999,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 20,
        "burst_current_amps": 25,
        "min_battery_cells": 2,
        "max_battery_cells": 4,
        "mount_pattern_mm": "16x16",
        "firmware": "AM32",
        "power_connector_type": "XT30",
        "esc_weight_grams": 8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 35A 3-6S 20x20',
      'byfpv-demo-esc-35a-3-6s-20x20',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      4499,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 35,
        "burst_current_amps": 45,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "20x20",
        "firmware": "AM32",
        "power_connector_type": "XT60",
        "esc_weight_grams": 12
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 45A 3-6S 20x20',
      'byfpv-demo-esc-45a-3-6s-20x20',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      4999,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 45,
        "burst_current_amps": 55,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "20x20",
        "firmware": "AM32",
        "power_connector_type": "XT60",
        "esc_weight_grams": 14
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 50A 3-6S 30.5x30.5',
      'byfpv-demo-esc-50a-3-6s-30-5x30-5',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      5499,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 50,
        "burst_current_amps": 60,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "AM32",
        "power_connector_type": "XT60",
        "esc_weight_grams": 17
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 60A 4-6S 30.5x30.5',
      'byfpv-demo-esc-60a-4-6s-30-5x30-5',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      5999,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 60,
        "burst_current_amps": 70,
        "min_battery_cells": 4,
        "max_battery_cells": 6,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "AM32",
        "power_connector_type": "XT60",
        "esc_weight_grams": 20
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo ESC 65A 4-8S 30.5x30.5',
      'byfpv-demo-esc-65a-4-8s-30-5x30-5',
      'Donnée fictive de démonstration pour tester le catalogue d’ESC FPV.',
      null::text,
      6499,
      '{
        "esc_type": "4-in-1",
        "motor_output_count": 4,
        "continuous_current_amps": 65,
        "burst_current_amps": 80,
        "min_battery_cells": 4,
        "max_battery_cells": 8,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "AM32",
        "power_connector_type": "XT60",
        "esc_weight_grams": 22
      }'::jsonb
    )
) as esc_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with flight_controller_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'flight-controller',
    'Contrôleurs de vol',
    'catégorie des contrôleurs de vol pour drones FPV'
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
  price_cents,
  specifications
)
select
  flight_controller_category.id,
  flight_controller_data.brand,
  flight_controller_data.model,
  flight_controller_data.slug,
  flight_controller_data.description,
  flight_controller_data.image_url,
  flight_controller_data.price_cents,
  flight_controller_data.specifications
from flight_controller_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo FC F405 16x16 2-4S',
      'byfpv-demo-fc-f405-16x16-2-4s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      3499,
      '{
        "controller_type": "Standalone FC",
        "mcu": "F405",
        "gyro": "MPU6000",
        "uart_count": 3,
        "motor_output_count": 4,
        "min_battery_cells": 2,
        "max_battery_cells": 4,
        "mount_pattern_mm": "16x16",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 8,
        "has_barometer": false,
        "fc_weight_grams": 4.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo FC F405 20x20 3-6S',
      'byfpv-demo-fc-f405-20x20-3-6s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      3999,
      '{
        "controller_type": "Standalone FC",
        "mcu": "F405",
        "gyro": "ICM42688P",
        "uart_count": 5,
        "motor_output_count": 4,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "20x20",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 16,
        "has_barometer": false,
        "fc_weight_grams": 6.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo FC F722 20x20 3-6S',
      'byfpv-demo-fc-f722-20x20-3-6s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      4499,
      '{
        "controller_type": "Standalone FC",
        "mcu": "F722",
        "gyro": "BMI270",
        "uart_count": 6,
        "motor_output_count": 4,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "20x20",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 32,
        "has_barometer": true,
        "fc_weight_grams": 8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo FC F405 30.5x30.5 3-6S',
      'byfpv-demo-fc-f405-30-5x30-5-3-6s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      4999,
      '{
        "controller_type": "Standalone FC",
        "mcu": "F405",
        "gyro": "MPU6000",
        "uart_count": 5,
        "motor_output_count": 4,
        "min_battery_cells": 3,
        "max_battery_cells": 6,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 16,
        "has_barometer": true,
        "fc_weight_grams": 10
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo FC F722 30.5x30.5 4-6S',
      'byfpv-demo-fc-f722-30-5x30-5-4-6s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      5499,
      '{
        "controller_type": "Standalone FC",
        "mcu": "F722",
        "gyro": "ICM42688P",
        "uart_count": 7,
        "motor_output_count": 8,
        "min_battery_cells": 4,
        "max_battery_cells": 6,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 32,
        "has_barometer": true,
        "fc_weight_grams": 11.5
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo FC H743 30.5x30.5 4-8S',
      'byfpv-demo-fc-h743-30-5x30-5-4-8s',
      'Donnée fictive de démonstration pour tester le catalogue de contrôleurs de vol FPV.',
      null::text,
      5999,
      '{
        "controller_type": "Standalone FC",
        "mcu": "H743",
        "gyro": "ICM42688P",
        "uart_count": 8,
        "motor_output_count": 8,
        "min_battery_cells": 4,
        "max_battery_cells": 8,
        "mount_pattern_mm": "30.5x30.5",
        "firmware": "Betaflight",
        "has_osd": true,
        "blackbox_storage_mb": 128,
        "has_barometer": true,
        "fc_weight_grams": 14
      }'::jsonb
    )
) as flight_controller_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;

with motor_category as (
  insert into public.component_categories (slug, name, description)
  values (
    'motor',
    'Moteurs',
    'catégorie des moteurs brushless pour drones FPV'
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
  price_cents,
  specifications
)
select
  motor_category.id,
  motor_data.brand,
  motor_data.model,
  motor_data.slug,
  motor_data.description,
  motor_data.image_url,
  motor_data.price_cents,
  motor_data.specifications
from motor_category
cross join (
  values
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 1404 3800KV',
      'byfpv-demo-motor-1404-3800kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1299,
      '{
        "stator_width_mm": 14,
        "stator_height_mm": 4,
        "kv": 3800,
        "mount_pattern_mm": "9x9",
        "propeller_mount_type": "t-mount",
        "shaft_diameter_mm": 1.5,
        "motor_weight_grams": 9.2,
        "min_battery_cells": 3,
        "max_battery_cells": 4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 1505 3200KV',
      'byfpv-demo-motor-1505-3200kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1399,
      '{
        "stator_width_mm": 15,
        "stator_height_mm": 5,
        "kv": 3200,
        "mount_pattern_mm": "12x12",
        "propeller_mount_type": "t-mount",
        "shaft_diameter_mm": 1.5,
        "motor_weight_grams": 13.8,
        "min_battery_cells": 3,
        "max_battery_cells": 4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 1804 2450KV',
      'byfpv-demo-motor-1804-2450kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1499,
      '{
        "stator_width_mm": 18,
        "stator_height_mm": 4,
        "kv": 2450,
        "mount_pattern_mm": "12x12",
        "propeller_mount_type": "t-mount",
        "shaft_diameter_mm": 1.5,
        "motor_weight_grams": 16.5,
        "min_battery_cells": 4,
        "max_battery_cells": 6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 2205 2450KV',
      'byfpv-demo-motor-2205-2450kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1599,
      '{
        "stator_width_mm": 22,
        "stator_height_mm": 5,
        "kv": 2450,
        "mount_pattern_mm": "16x16",
        "propeller_mount_type": "standard-shaft",
        "shaft_diameter_mm": 5,
        "motor_weight_grams": 28.5,
        "min_battery_cells": 4,
        "max_battery_cells": 6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 2207 1950KV',
      'byfpv-demo-motor-2207-1950kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1699,
      '{
        "stator_width_mm": 22,
        "stator_height_mm": 7,
        "kv": 1950,
        "mount_pattern_mm": "16x16",
        "propeller_mount_type": "standard-shaft",
        "shaft_diameter_mm": 5,
        "motor_weight_grams": 33,
        "min_battery_cells": 4,
        "max_battery_cells": 6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Motor 2507 1500KV',
      'byfpv-demo-motor-2507-1500kv',
      'Donnée fictive de démonstration pour tester le catalogue de moteurs FPV.',
      null::text,
      1799,
      '{
        "stator_width_mm": 25,
        "stator_height_mm": 7,
        "kv": 1500,
        "mount_pattern_mm": "19x19",
        "propeller_mount_type": "standard-shaft",
        "shaft_diameter_mm": 5,
        "motor_weight_grams": 42,
        "min_battery_cells": 5,
        "max_battery_cells": 6
      }'::jsonb
    )
) as motor_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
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
  price_cents,
  specifications
)
select
  propeller_category.id,
  propeller_data.brand,
  propeller_data.model,
  propeller_data.slug,
  propeller_data.description,
  propeller_data.image_url,
  propeller_data.price_cents,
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
      299,
      '{
        "diameter_inches": 3,
        "pitch_inches": 2.8,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5,
        "material": "polycarbonate",
        "mount_type": "t-mount",
        "propeller_weight_grams": 4.2
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 3.5 Inch',
      'byfpv-demo-propeller-3-5-inch',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      349,
      '{
        "diameter_inches": 3.5,
        "pitch_inches": 2.9,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5.2,
        "material": "polycarbonate",
        "mount_type": "t-mount",
        "propeller_weight_grams": 4.4
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 4 Inch',
      'byfpv-demo-propeller-4-inch',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      399,
      '{
        "diameter_inches": 4,
        "pitch_inches": 3.2,
        "blade_count": 3,
        "shaft_hole_mm": 1.5,
        "hub_thickness_mm": 5.4,
        "material": "polycarbonate",
        "mount_type": "t-mount",
        "propeller_weight_grams": 4.6
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 5 Inch Balanced',
      'byfpv-demo-propeller-5-inch-balanced',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      449,
      '{
        "diameter_inches": 5,
        "pitch_inches": 3.8,
        "blade_count": 3,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 6.8,
        "material": "polycarbonate",
        "mount_type": "standard-shaft",
        "propeller_weight_grams": 4.8
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 5 Inch Aggressive',
      'byfpv-demo-propeller-5-inch-aggressive',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      499,
      '{
        "diameter_inches": 5,
        "pitch_inches": 4.6,
        "blade_count": 3,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 7,
        "material": "polycarbonate",
        "mount_type": "standard-shaft",
        "propeller_weight_grams": 5.0
      }'::jsonb
    ),
    (
      'ByFPV Demo',
      'ByFPV Demo Propeller 6 Inch Long Range',
      'byfpv-demo-propeller-6-inch-long-range',
      'Donnée fictive de démonstration pour tester le catalogue d’hélices FPV.',
      null::text,
      549,
      '{
        "diameter_inches": 6,
        "pitch_inches": 3.5,
        "blade_count": 2,
        "shaft_hole_mm": 5,
        "hub_thickness_mm": 7.4,
        "material": "polycarbonate",
        "mount_type": "standard-shaft",
        "propeller_weight_grams": 5.2
      }'::jsonb
    )
) as propeller_data (
  brand,
  model,
  slug,
  description,
  image_url,
  price_cents,
  specifications
)
on conflict (slug) do update
  set
    category_id = excluded.category_id,
    brand = excluded.brand,
    model = excluded.model,
    description = excluded.description,
    image_url = excluded.image_url,
    price_cents = excluded.price_cents,
    specifications = excluded.specifications;
