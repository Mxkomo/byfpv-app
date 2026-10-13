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
        "frame_format": "freestyle-x",
        "digital_vtx_mount_patterns_mm": null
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
        "frame_format": "compact-deadcat",
        "digital_vtx_mount_patterns_mm": null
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
        "frame_format": "freestyle-stretched-x",
        "digital_vtx_mount_patterns_mm": null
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
        "frame_format": "lightweight-x",
        "digital_vtx_mount_patterns_mm": null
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
        "frame_format": "long-range-deadcat",
        "digital_vtx_mount_patterns_mm": null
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
        "frame_format": "cinematic-wide-x",
        "digital_vtx_mount_patterns_mm": null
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

-- Les composants de démo servent aux tests et au développement, mais ne
-- doivent jamais apparaître dans le catalogue public ni dans le Builder
-- (toutes les lectures publiques filtrent is_fixture = false). Le catalogue
-- visible en local vient du snapshot du catalogue public en fin de fichier.
update public.components
set is_fixture = true
where slug like 'byfpv-demo-%';

-- >>> SNAPSHOT DU CATALOGUE PUBLIC (généré, ne pas éditer)
-- Généré par scripts/export-catalog-snapshot.mjs le 2026-09-27
-- depuis xosulbwabucimueulnee.supabase.co (clé publique, lecture seule) :
-- 120 composants, 9 stacks, 175 offres.
-- Relancer le script pour le rafraîchir.

begin;

insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('095c5e25-eead-4f34-85a0-4870ee39262e', (select id from public.component_categories where slug = 'fpv-camera'), 'Foxeer', 'Razer Mini V3', 'foxeer-razer-mini-v3-1200tvl', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc7ffb3b4d7dc4921b679bdb35c6f52b0W.jpg', '{"camera_type":null,"sensor_type":null,"aspect_ratio":"4:3","video_system":"PAL","camera_format":null,"frame_rate_fps":null,"camera_width_mm":22,"video_resolution":"1200TVL","camera_weight_grams":12,"low_light_supported":null,"field_of_view_degrees":98,"max_input_voltage_volts":25,"min_input_voltage_volts":5}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('0a0088c4-b42d-4ef0-843d-f9f919667ca0', (select id from public.component_categories where slug = 'video-antenna'), 'Lumenier', 'AXII 2 5.8GHz RHCP SMA', 'lumenier-axii-2-5-8ghz-rhcp-sma', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc3d0de8438174517924398993b626781l.jpg', '{"vswr":1.5,"gain_dbi":2.2,"antenna_type":"Omni","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":78,"weather_resistant":null,"antenna_weight_grams":3,"max_input_power_watts":null}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('0df816b0-6c73-46d6-ac3f-7f237cb9d27b', (select id from public.component_categories where slug = 'video-antenna'), 'TrueRC', 'X-AIR 5.8 MK II RHCP SMA', 'truerc-x-air-5-8-mk-ii-rhcp-sma', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sf722d5a5f07441d78a6ae8541774a641F.jpeg', '{"vswr":null,"gain_dbi":10,"antenna_type":"Directional","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":32,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('121df44d-a387-4efd-bf90-2a59b6c818f7', (select id from public.component_categories where slug = 'fpv-camera'), 'Caddx', 'Ant Lite 1200TVL', 'caddx-ant-lite-1200tvl', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sfffbfbac1755400ba070fe7882952ba46.jpg', '{"camera_type":null,"sensor_type":"1/3 CMOS","aspect_ratio":"4:3","video_system":"PAL","camera_format":"14x14mm","frame_rate_fps":null,"camera_width_mm":14,"video_resolution":"1200TVL","camera_weight_grams":1.7,"low_light_supported":null,"field_of_view_degrees":165,"max_input_voltage_volts":18,"min_input_voltage_volts":3.7}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('12add2c3-135b-43da-ae96-46954f14abec', (select id from public.component_categories where slug = 'battery'), 'Gens Ace', '1300mAh 6S 75C', 'batterie-lipo-gens-ace-1300mah-75c', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S65836cf8bb4a4cd999a54eb913b05000o.png', '{"chemistry":"lipo","cell_count":6,"capacity_mah":1300,"connector_type":"XT60","burst_discharge_c":75,"battery_weight_grams":238,"continuous_discharge_c":75}'::jsonb, '2026-08-31T16:03:55.498+00:00', '2026-09-01T12:02:38.562+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('1380cdb8-e7dd-4cda-bf3c-ede6071d948f', (select id from public.component_categories where slug = 'fpv-camera'), 'RunCam', 'Robin 3 1200TVL', 'runcam-robin-3-1200tvl', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S93431b202dd241178d74040843e6c0d8J.jpg', '{"camera_type":null,"sensor_type":"1/3 CMOS","aspect_ratio":"4:3","video_system":"PAL","camera_format":"19x19mm","frame_rate_fps":null,"camera_width_mm":19,"video_resolution":"1200TVL","camera_weight_grams":5.3,"low_light_supported":null,"field_of_view_degrees":null,"max_input_voltage_volts":23,"min_input_voltage_volts":5}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('13a10da2-1f26-422f-b3be-95fdf40b793f', (select id from public.component_categories where slug = 'buzzer'), 'MKronRC', 'Matek 2812B LED + buzzer combo', 'matek-2812b-buzzer', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S486e525cc4da4abeb2957fc4afcd14d5v.jpg', '{"buzzer_type":"LED + buzzer combo 4-en-1","power_source":"Alimentation via connecteur contrôleur de vol (pad LED/buzzer)","self_powered":false,"mounting_style":"Montage sur plaque inférieure","sound_level_db":null,"control_interface":null,"max_battery_cells":null,"min_battery_cells":null,"buzzer_weight_grams":30,"backup_runtime_minutes":null,"lost_model_alarm_supported":null,"backup_battery_capacity_mah":null,"low_voltage_alarm_supported":null}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('193b8dcd-ef2c-41cc-8a6d-cfb174691b92', (select id from public.component_categories where slug = 'video-antenna'), 'HGLRC', 'Hammer Mini 2.5dBi U.FL RHCP', 'hglrc-hammer-mini-ufl', 'Antenne 5.5-6.0GHz RHCP 2.5dBi, connecteur U.FL, longueur 87mm, pour freestyle/racing FPV.', 'https://wrekd.com/cdn/shop/products/hglrc-mini-hammer-58ghz-ufl-antenna-rhcp-542014.jpg?v=1734517269', '{"vswr":1.5,"gain_dbi":2.5,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"U.FL","frequency_band":"5.5-6.0 GHz","impedance_ohms":50,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":87,"weather_resistant":null,"antenna_weight_grams":2,"max_input_power_watts":50}'::jsonb, '2026-09-20T09:45:58.874291+00:00', '2026-09-20T09:45:58.874291+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('1b97a48f-a4ce-4148-9333-39f82c62f9f9', (select id from public.component_categories where slug = 'flight-controller'), 'Diatone', 'MAMBA MK4 F405 Mini', 'diatone-mamba-mk4-f405-mini-fc', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sdc1667825f3249f5a1b62869672d110fu.jpg', '{"mcu":"STM32F405 (480MHz)","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":false,"controller_type":"F405 Mini","fc_weight_grams":6,"mount_pattern_mm":"20x20mm (M2/M3)","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":6,"blackbox_storage_mb":16}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('1c62c43b-25ca-4f2a-9774-308945239966', (select id from public.component_categories where slug = 'frame'), 'TBS', 'Source One V5', 'tbs-source-one-v5', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S46bd1fdded1644959ccb7d8566652111t.jpg', '{"frame_format":"wide-x","wheelbase_mm":226,"camera_widths_mm":null,"frame_weight_grams":123.5,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-09-12T20:35:13.881212+00:00', '2026-09-12T20:35:13.881212+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('27cefe78-b6fd-4171-a042-822378bee757', (select id from public.component_categories where slug = 'fpv-camera'), 'Foxeer', 'Toothless 2 Mini 1200TVL', 'foxeer-toothless-2-mini-1200tvl', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S902d25ad8b184ec28b95d21b203fdf0a2.jpg', '{"camera_type":null,"sensor_type":"Sony 1/2 CMOS","aspect_ratio":"4:3","video_system":"PAL","camera_format":null,"frame_rate_fps":null,"camera_width_mm":22,"video_resolution":"1200TVL","camera_weight_grams":9.7,"low_light_supported":true,"field_of_view_degrees":null,"max_input_voltage_volts":16,"min_input_voltage_volts":5}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('2b05b73c-c907-413b-872a-5d10509193f6', (select id from public.component_categories where slug = 'flight-controller'), 'Matek', 'H743-SLIM V3', 'matek-h743-slim-v3', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sf49c6f3cece840cd80f7a07170572eacQ.jpg', '{"mcu":"STM32H743VIH6","gyro":"ICM42688P & ICM42605","has_osd":true,"firmware":"Betaflight","uart_count":7,"has_barometer":true,"controller_type":"H743-SLIM V3","fc_weight_grams":7,"mount_pattern_mm":"30.5x30.5","max_battery_cells":8,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-08-21T17:07:18.069+00:00', '2026-08-21T17:07:18.069+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('31f227ec-bca0-49cf-94c3-5a24b047321e', (select id from public.component_categories where slug = 'video-antenna'), 'TrueRC', 'Matchstick 200mm Carbon RHCP', 'truerc-matchstick-200mm-rhcp', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc4a802ee94c94ba79951e307040b4332Q.jpg', '{"vswr":1.5,"gain_dbi":1.9,"antenna_type":"monopole","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":200,"weather_resistant":null,"antenna_weight_grams":11.6,"max_input_power_watts":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('3670b600-5b60-43fe-a71d-793ce5fb7ce5', (select id from public.component_categories where slug = 'flight-controller'), 'HGLRC', 'Zeus F722', 'hglrc-zeus-f722-fc', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sf135cca1dbdf455e8471343392992b247.jpg', '{"mcu":"STM32F722","gyro":"MPU6000","has_osd":true,"firmware":"Betaflight","uart_count":5,"has_barometer":true,"controller_type":"Zeus F722","fc_weight_grams":8.1,"mount_pattern_mm":"30.5x30.5mm (M3)","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('38c0bfda-646c-4e34-b457-6deb9ef9d4fe', (select id from public.component_categories where slug = 'fpv-camera'), 'Foxeer', 'Razer Mini V2 1200TVL', 'foxeer-razer-mini-v2-1200tvl', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc06dd45056d643e2849c7f3a5304f837g.jpg', '{"camera_type":null,"sensor_type":"Sony 1/3 CMOS","aspect_ratio":"4:3","video_system":"PAL","camera_format":"22x22mm","frame_rate_fps":null,"camera_width_mm":22,"video_resolution":"1200TVL","camera_weight_grams":12,"low_light_supported":null,"field_of_view_degrees":125,"max_input_voltage_volts":25,"min_input_voltage_volts":5}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('3ab55257-f309-4068-a670-960f5f093650', (select id from public.component_categories where slug = 'video-antenna'), 'HGLRC', 'Hammer Mini 2.5dBi SMA RHCP', 'hglrc-hammer-mini-2-5dbi', 'Antenne 5.8GHz RHCP 2.5dBi, connecteur SMA, longueur 87mm, pour freestyle/racing FPV.', 'https://ae-pic-a1.aliexpress-media.com/kf/S0da5b317ed3d4a8dbd33385b95a83ad4M.jpg', '{"vswr":1.5,"gain_dbi":2.5,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8 GHz","impedance_ohms":50,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":87,"weather_resistant":null,"antenna_weight_grams":5.8,"max_input_power_watts":50}'::jsonb, '2026-09-06T19:58:07.285+00:00', '2026-09-06T19:58:07.285+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('3ef09382-1476-4df8-b461-adb92ee9b479', (select id from public.component_categories where slug = 'flight-controller'), 'Matek', 'F405-TE 30.5x30.5', 'matek-f405-te', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S28f7183e9760475a9eff1045608c23fdc.jpg', '{"mcu":"STM32F405RGT6","gyro":"ICM42688-P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"Standalone FC","fc_weight_grams":10,"mount_pattern_mm":"30.5x30.5","max_battery_cells":8,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-08-11T12:19:32.07+00:00', '2026-08-11T12:34:09.665+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('43c36519-f05a-4886-9c70-739e70939e2e', (select id from public.component_categories where slug = 'digital-vtx-system'), 'DJI', 'O4 Air Unit Pro', 'dji-o4-air-unit-pro', 'Module de transmission vidéo numérique DJI O4 Air Unit Pro (capteur 1/1,3", 4K/120fps, double antenne, latence 15 ms).', 'https://ae-pic-a1.aliexpress-media.com/kf/S16287b6e0b534727915493b8c1d7898e0.jpg', '{"latency_ms":15,"system_brand":"DJI","weight_grams":32,"max_resolution":"4K/120fps (DVR) — flux FPV live limité à 1080p/100fps H.265","includes_antenna":true,"includes_goggles":false,"mount_pattern_mm":null,"includes_air_unit":true,"system_generation":"O4","compatible_goggles":"DJI Goggles 3, DJI Goggles N3, DJI Goggles 2, DJI Goggles Integra"}'::jsonb, '2026-09-07T20:54:15.646+00:00', '2026-09-07T20:54:15.646+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('4446bb7b-4ec0-4132-943a-dc22a763a841', (select id from public.component_categories where slug = 'motor'), 'RCinPower', 'SmooX 2306 Plus 1880KV', 'rcinpower-smoox-2306-plus-1880kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc5821c3154a3454eb0d2f8548d65b36dL.jpg', '{"kv":1880,"stator_width_mm":23,"mount_pattern_mm":"16x16","stator_height_mm":6,"max_battery_cells":6,"min_battery_cells":6,"shaft_diameter_mm":4,"motor_weight_grams":33,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('447d8cbc-d633-4933-8e3b-1427826a05c0', (select id from public.component_categories where slug = 'video-transmitter'), 'AKK', 'FX2-Dominator 2000mW', 'akk-fx2-dominator-2000mw', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S0e95e2e0ba3f4567aab800c70ecbb8d9X.jpg', '{"power_source":"direct-battery","video_system":"PAL","channel_count":40,"fc_connection":"SmartAudio","frequency_band":"5.8GHz","transmitter_type":"VTX","vtx_weight_grams":18.5,"antenna_connector":"MMCX","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":2000,"uart_count_required":1,"microphone_supported":true}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('45f575e5-56e5-45ad-b117-cc472de21d3c', (select id from public.component_categories where slug = 'motor'), 'IFlight', 'XING2 2207 1750KV CW', 'iflight-xing2-2207-1750kv-2', 'PRODUCT DESCRIPTION

Our XING series NextGen motors have become popular after the initial release in 2018 and became the new standard on the market. Was it the curved shape or the internal damping ring to protect the bearing, or was it the higher quality NSK bearings coupled with a higher grade titanium alloy shaft? We''ve been copied and compared all these years, but now it''s time to set a new standard again! We''re finally ready to announce our predecessor the XING2!


The smooth, reliable and powerful XING motors were upgraded and we achieved an even higher standard in our manufactory as well as better performance than ever before. New center slotted N52H curved arc magnets were introduced to drastically reduce response time of the motor! Maybe the biggest bottleneck of our FPV flight controller is the motor due to it''s translation delay of it braking and accelerating. XING2 motors offer faster response to translate your PID loop quicker and get that locked-in feeling you were always looking for!


Due to the high quality materials used and the durable joint of bell and shaft, we were able to reduce the magnet air gap and stator lamination to a minimum. The smaller the air gap is, the lower that reluctance and the higher the magnetic flux (which is the magnetic analog of current) causing more efficiency and higher power!


Early 2018 we started to put o-rings on the top of our bearings between motor bell and stator. This acts as an absorber if your bell or shaft has gone through crashing and keeps the bearing gap tight to reduce all those vibrations induced by high rpms! It can also reduce the axial impact force just enough to keep your bearings smooth and quiet. All our experience, high quality 7075 bells, O-ring bearing protection and all the other features you''ve just seen on your original XING series are still inbuilt in a new shape and design!


Features:

- 5mm titanium alloy shaft, our strongest prop shaft ever!

- Crash resistant 7075 aluminum bell

- Smooth and long-lasting NSK 9x4x4 bearings

- Center slotted N52H curved arc magnets

- XING O-ring bearing gap protection

- Motor wires protector

- Dynamically balanced


Specification

- Model: XING2 2207

- Version: CW Screw Thread

- Input Voltage: 4S/6S Lipo

- Configuration: 12N14P

- Dimension: 29*19.25mm

- Stator Length: 5mm

- Weight: 34g with short wire

- Wire length: 20AWG 160mm

- Mounting pattern: 16*16 3mm


Package includes:

1x XING2 2207 Black Brushless Motor 

4x m3*6 screws

1x M3 Flanged Nylon Insert Lock Nut


NOTE: propeller does not include.', 'https://ae-pic-a1.aliexpress-media.com/kf/S6bebb9e5d6a048879154808c78fa8befm.jpg', '{"kv":1750,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":4,"shaft_diameter_mm":3,"motor_weight_grams":34,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-21T12:28:11.776+00:00', '2026-09-01T12:02:38.562+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('49c36712-949e-488a-a9a9-b2b536770269', (select id from public.component_categories where slug = 'propeller'), 'DALPROP', 'SpitFire T5147.5', 'dalprop-spitfire-t5147-5', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sfc743ce62c6c42b88c7170536c129191E.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.75,"shaft_hole_mm":5,"diameter_inches":5.1,"hub_thickness_mm":7,"propeller_weight_grams":3.8}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('4a2aaf9e-747d-4708-a068-8b3103b0aba7', (select id from public.component_categories where slug = 'esc'), 'Holybro', 'Tekko32 F4 4in1 65A 30.5x30.5', 'holybro-tekko32-f4-65a-4in1-30x30', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sa88ab89d5b334acc97fc30274a899a36o.jpg', '{"esc_type":"4in1","firmware":"AM32","esc_weight_grams":15.8,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":4,"burst_current_amps":75,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":65}'::jsonb, '2026-08-11T12:16:01.709+00:00', '2026-08-11T12:34:09.673+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('4c4eccc8-c033-42f1-893d-64184d960d64', (select id from public.component_categories where slug = 'frame'), 'ImpulseRC', 'Apex 5 Base Frame', 'impulserc-apex-5-base-frame', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S431792ab5850490393c7e70f781e1bb78.jpg', '{"frame_format":"compressed-x","wheelbase_mm":225,"camera_widths_mm":null,"frame_weight_grams":115,"max_prop_size_inches":5.2,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('502bd039-c3cf-45aa-9408-58c94dc20982', (select id from public.component_categories where slug = 'radio-receiver'), 'FrSky', 'XM+ Micro ACCST D16 SBUS', 'frsky-xm-plus-micro-accst-d16-sbus', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S23fdd04fa6524badac39521d3741e7f4R.jpg', '{"antenna_count":2,"fc_connection":"SBUS","receiver_type":"Micro","diversity_type":"Diversity","frequency_band":"2.4GHz","radio_protocol":"FrSky","failsafe_supported":null,"telemetry_supported":false,"uart_count_required":1,"receiver_weight_grams":1.6,"max_input_voltage_volts":10,"min_input_voltage_volts":3.7}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('506ee797-d1d1-4102-9036-a28630f31bdc', (select id from public.component_categories where slug = 'motor'), 'Axisflying', 'AE2207 V2 1960KV', 'axisflying-ae2207-v2-1960kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S361411c1612645a5b365c23204d2beaay.jpg', '{"kv":1960,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":4,"shaft_diameter_mm":5,"motor_weight_grams":35.2,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('50957029-8a77-497a-beb3-d2c02438f7fb', (select id from public.component_categories where slug = 'radio-receiver'), 'TBS', 'Crossfire Nano RX SE 915MHz', 'tbs-crossfire-nano-rx-se-915mhz', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb1ab1c9f9aa14142b38374334f635cba5.jpg', '{"antenna_count":1,"fc_connection":"UART","receiver_type":"Nano","diversity_type":null,"frequency_band":"915MHz","radio_protocol":"Crossfire","failsafe_supported":null,"telemetry_supported":true,"uart_count_required":1,"receiver_weight_grams":0.5,"max_input_voltage_volts":8.4,"min_input_voltage_volts":3.3}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('52fd33b4-6f0d-4960-ad07-995b4a85bbcc', (select id from public.component_categories where slug = 'video-transmitter'), 'Walksnail', 'Avatar HD Mini VTX V3', 'walksnail-avatar-hd-mini-vtx-v3', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se218e34ea3a7401e887d84b3bb7ade73e.jpg', '{"power_source":null,"video_system":"Walksnail Avatar","channel_count":null,"fc_connection":null,"frequency_band":"5.8GHz","transmitter_type":"digital","vtx_weight_grams":13.4,"antenna_connector":"U.FL","max_battery_cells":null,"min_battery_cells":null,"pit_mode_supported":null,"max_output_power_mw":500,"uart_count_required":null,"microphone_supported":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-19T18:19:37.946383+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('54844dd7-5c15-495e-9191-b206c96c4ab9', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Lollipop 4 V4 MMCX RHCP', 'foxeer-lollipop-4-v4-mmcx', 'Antenne omnidirectionnelle 5.5-6.0GHz RHCP 2.6dBi, connecteur MMCX, 60mm, revêtement doré pour meilleure conduction.', 'https://www.racedayquads.com/cdn/shop/files/foxeer-foxeer-lollipop-v4-5-8ghz-mmcx-antenna-2-pack-rhcp-black-antenna-30815239503985.jpg?v=1762443249', '{"vswr":1.07,"gain_dbi":2.6,"antenna_type":"Omni","polarization":"RHCP","connector_type":"MMCX","frequency_band":"5.5-6.0 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":60,"weather_resistant":null,"antenna_weight_grams":4.4,"max_input_power_watts":null}'::jsonb, '2026-09-20T09:41:33.509665+00:00', '2026-09-20T09:41:33.509665+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('554f9001-4ae6-4a36-8b6d-d39caf251da0', (select id from public.component_categories where slug = 'frame'), 'GEPRC', 'Vapor-X5', 'geprc-vapor-x5', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S6a855c162a2c41559b2d320f584f3b6dt.png', '{"frame_format":"squashed-x","wheelbase_mm":230,"camera_widths_mm":[19,20],"frame_weight_grams":185.6,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-07T18:12:04.564673+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('568df743-d675-4481-b000-807b0a3b7ba1', (select id from public.component_categories where slug = 'propeller'), 'Gemfan', 'Windancer T5043C 5043', 'gemfan-windancer-5043-t5043c', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc3110965fdfc4198a2a24d299c5f5deek.jpg', '{"material":"PC","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.3,"shaft_hole_mm":5,"diameter_inches":5,"hub_thickness_mm":7,"propeller_weight_grams":4.63}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5c7195c0-d9a1-4f2f-b842-b671bb7752a8', (select id from public.component_categories where slug = 'video-antenna'), 'Lumenier', 'AXII 2 U.FL LHCP', 'lumenier-axii-2-5-8ghz-lhcp-ufl', 'Antenne omnidirectionnelle 5.3-6.2GHz LHCP 2.2dBi, connecteur U.FL, câble RG178 45mm, ultra-légère 2.4g.', 'https://ae-pic-a1.aliexpress-media.com/kf/Sab5ec3300f0449a891ac2ba33036620eG.png', '{"vswr":1.5,"gain_dbi":2.2,"antenna_type":"Omni","polarization":"LHCP","connector_type":"U.FL","frequency_band":"5.3–6.2 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":45,"antenna_length_mm":77,"weather_resistant":null,"antenna_weight_grams":2.4,"max_input_power_watts":null}'::jsonb, '2026-09-06T20:23:01.247+00:00', '2026-09-06T20:23:01.247+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5d504ffd-8027-4b7c-ada2-7fe453fe667e', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Lollipop 4 V4 5.8GHz RHCP SMA', 'foxeer-lollipop-4-v4-5-8ghz-rhcp-sma', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S4106b4fbeace4ed09b0ab0cb2b61b8edm.jpg', '{"vswr":1.07,"gain_dbi":2.6,"antenna_type":"Omni","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":60,"weather_resistant":null,"antenna_weight_grams":7.2,"max_input_power_watts":null}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5dd10225-ee31-46e5-9017-09ffbb972690', (select id from public.component_categories where slug = 'esc'), 'Diatone', 'Mamba F55 4in1 55A 30.5x30.5', 'diatone-mamba-f55-55a-4in1-30x30', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S837d5ac909ef498baf07b7e539b022a8o.jpg', '{"esc_type":"4in1","firmware":"BLHeli_32 MAMBA F55_128K","esc_weight_grams":12,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":55}'::jsonb, '2026-08-11T12:17:22.079+00:00', '2026-08-19T07:27:40.35+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5eb355d6-2e86-41d2-8d79-3ae14d2eea18', (select id from public.component_categories where slug = 'video-transmitter'), 'HDZero', 'Race V3', 'hdzero-race-v3', 'Émetteur vidéo numérique HDZero pour le racing FPV, 720p/60fps et 1080p/30fps, 25/200mW commutables, connecteur antenne U.FL, montage stack 20x20mm.', 'https://ae-pic-a1.aliexpress-media.com/kf/Se9fb7a5cffa94230a8fe7960570a25d4J.jpg', '{"power_source":"regulated-fixed","video_system":"Digital","channel_count":48,"fc_connection":"MSP VTX","frequency_band":"5.8 GHz","transmitter_type":"Standalone VTX","vtx_weight_grams":5.5,"antenna_connector":"U.FL","max_battery_cells":null,"min_battery_cells":null,"pit_mode_supported":true,"max_output_power_mw":200,"uart_count_required":1,"microphone_supported":false}'::jsonb, '2026-09-06T19:50:32.973+00:00', '2026-09-19T18:19:26.754199+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5efb1403-6ed0-4759-975b-2204bfececdd', (select id from public.component_categories where slug = 'gps-module'), 'Beitian', 'BN-880 GPS + boussole', 'beitian-bn-880-gps-compass', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S2d6e5c2119db4fbe968bef1d8d7d52d50.jpg', '{"module_type":"GPS + boussole intégrée","antenna_type":null,"fc_connection":"UART","update_rate_hz":null,"gps_weight_grams":null,"compass_supported":true,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":5.5,"min_input_voltage_volts":3.6,"position_accuracy_meters":null,"supported_constellations":"GPS, GLONASS, Galileo, BeiDou"}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5f21a8a3-1f27-4404-a310-6fb0b673bcc7', (select id from public.component_categories where slug = 'motor'), 'T-Motor', 'Velox V2306 V3 1950KV', 't-motor-velox-v2306-v3-1950kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc53f31238df440f0a3ef516a7b35b858X.jpg', '{"kv":1950,"stator_width_mm":23,"mount_pattern_mm":"16x16","stator_height_mm":6,"max_battery_cells":6,"min_battery_cells":4,"shaft_diameter_mm":5,"motor_weight_grams":33.7,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-09-12T20:35:13.881212+00:00', '2026-09-12T20:35:13.881212+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('5f4fb61c-5c31-4083-8334-0f58bb6b933e', (select id from public.component_categories where slug = 'fpv-camera'), 'RunCam', 'Phoenix 2 SP', 'runcam-phoenix-2-sp', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S095ad120968f443b9520739e05f5a422y.jpg', '{"camera_type":"analog","sensor_type":"1/2.8\" Starlight CMOS","aspect_ratio":"4:3/16:9","video_system":"NTSC/PAL","camera_format":"19mm mini","frame_rate_fps":null,"camera_width_mm":19,"video_resolution":"1500TVL","camera_weight_grams":7.5,"low_light_supported":true,"field_of_view_degrees":155,"max_input_voltage_volts":36,"min_input_voltage_volts":5}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-08-20T20:13:28.548823+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('62a82a4d-7f36-48f0-a5bd-559bc97ccb83', (select id from public.component_categories where slug = 'motor'), 'iFlight', 'XING2 2207 1855KV', 'iflight-xing2-2207-1855kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S0201577eb5ed42d4ac0aa56290a706abO.jpg', '{"kv":1855,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":6,"shaft_diameter_mm":5,"motor_weight_grams":31.6,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('641c65d3-ffa7-4bb7-a8fb-7d1c11dd25b9', (select id from public.component_categories where slug = 'video-transmitter'), 'Eachine', 'TX805', 'eachine-tx805-vtx', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb9be899f1d2a4487a0d6a938fe9d73f2m.jpg', '{"power_source":null,"video_system":"PAL/NTSC","channel_count":40,"fc_connection":null,"frequency_band":"5.8G","transmitter_type":"analog","vtx_weight_grams":8,"antenna_connector":"MMCX","max_battery_cells":null,"min_battery_cells":null,"pit_mode_supported":true,"max_output_power_mw":800,"uart_count_required":1,"microphone_supported":null}'::jsonb, '2026-09-06T19:49:06.232+00:00', '2026-09-19T18:19:37.946383+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('6520566f-f40f-4a64-b0fb-873fca5a0848', (select id from public.component_categories where slug = 'propeller'), 'Gemfan', 'Hurricane 51433', 'gemfan-hurricane-51433', null, 'https://ae-pic-a1.aliexpress-media.com/kf/H33894257dbb640d2a5af33f618f7ab1bE.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.33,"shaft_hole_mm":5,"diameter_inches":5.1,"hub_thickness_mm":7,"propeller_weight_grams":3.8}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('6b0a9c4e-7d2a-4a59-90b3-3e1f3c69c35f', (select id from public.component_categories where slug = 'propeller'), 'DALPROP', 'Cyclone T5045C Pro 5045', 'dalprop-cyclone-t5045c-pro-5045', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sada7e9f4e1754eb3b001c4dd66daafc6D.jpg', '{"material":"PC+ABS","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.5,"shaft_hole_mm":5,"diameter_inches":5,"hub_thickness_mm":null,"propeller_weight_grams":5.4}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('6dcb9e97-41e4-4ac0-b8ed-e118a8d02f75', (select id from public.component_categories where slug = 'gps-module'), 'SpeedyBee', 'BZGNSS BZ-181 M10', 'speedybee-bzgnss-bz-181-m10', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S508388f2f92446179dd25025b51c6595S.jpg', '{"module_type":"GNSS M10 UBLOX","antenna_type":"Céramique","fc_connection":"UART","update_rate_hz":null,"gps_weight_grams":null,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":5,"min_input_voltage_volts":5,"position_accuracy_meters":null,"supported_constellations":"GPS, GLONASS, BeiDou, Galileo, SBAS, QZSS"}'::jsonb, '2026-08-21T13:55:09.393+00:00', '2026-08-21T13:55:09.393+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('6f9836aa-537f-4e9a-9043-4b7d2c2155d4', (select id from public.component_categories where slug = 'video-antenna'), 'Lumenier', 'AXII 2 5.8GHz RHCP U.FL', 'lumenier-axii-2-5-8ghz-rhcp-ufl', 'Antenne omnidirectionnelle 5.3-6.2GHz RHCP 2.2dBi, connecteur U.FL, câble RG178 45mm, ultra-légère 2.4g.', 'https://cdn.shopify.com/s/files/1/0698/9525/8342/files/axii-2-rhcp-ufl_1.jpg', '{"vswr":1.5,"gain_dbi":2.2,"antenna_type":"Omni","polarization":"RHCP","connector_type":"U.FL","frequency_band":"5.3–6.2 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":45,"antenna_length_mm":77,"weather_resistant":null,"antenna_weight_grams":2.4,"max_input_power_watts":null}'::jsonb, '2026-09-20T09:50:06.071814+00:00', '2026-09-20T09:50:06.071814+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('709c9fc0-3987-4a82-9c09-91f0cc25f56b', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Lollipop 4 Plus SMA RHCP', 'foxeer-lollipop-4-plus', 'Antenne omnidirectionnelle 5.5-6.0GHz RHCP 2.6dBi, connecteur SMA, 60mm, revêtement doré pour meilleure conduction.', 'https://ae-pic-a1.aliexpress-media.com/kf/S8d756ae54cbb40ceb005b4001581a999v.jpg', '{"vswr":1.07,"gain_dbi":2.6,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.5-6.0 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":60,"weather_resistant":null,"antenna_weight_grams":7.8,"max_input_power_watts":null}'::jsonb, '2026-09-06T20:12:52.261+00:00', '2026-09-06T20:12:52.261+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('70c64e1d-6258-4ad9-8cab-2c842564f21a', (select id from public.component_categories where slug = 'frame'), 'iFlight', 'Nazgul Evoque F5 V2 F5D', 'iflight-nazgul-evoque-f5-v2-f5d', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S37f736c3f1a941e6a4eb37319edf84eaJ.jpg', '{"frame_format":"deadcat","wheelbase_mm":223,"camera_widths_mm":null,"frame_weight_grams":242,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-07T18:12:04.564673+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('76133d1c-da86-443d-b51d-eaaaf3f8b0bc', (select id from public.component_categories where slug = 'gps-module'), 'Matek', 'M10Q-5883 GNSS + boussole', 'matek-m10q-5883-gnss-compass', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S7dcfed0c668b405bb6b309d5757cab04Y.jpg', '{"module_type":"GNSS + boussole QMC5883L","antenna_type":"Patch 15x15mm","fc_connection":"UART","update_rate_hz":null,"gps_weight_grams":null,"compass_supported":true,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":null,"min_input_voltage_volts":null,"position_accuracy_meters":null,"supported_constellations":"GNSS"}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('76f0c354-9db4-4d3a-9ad5-98e8642900fe', (select id from public.component_categories where slug = 'video-transmitter'), 'SpeedyBee', 'TX800', 'speedybee-tx800', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S87c267dabff041648cce362bbe75cf09U.jpg', '{"power_source":"regulated-fixed","video_system":"NTSC/PAL","channel_count":48,"fc_connection":"4-pin JST 1.0mm ou pastilles à souder","frequency_band":"5.8GHz","transmitter_type":"analog","vtx_weight_grams":5.6,"antenna_connector":"MMCX","max_battery_cells":null,"min_battery_cells":null,"pit_mode_supported":true,"max_output_power_mw":800,"uart_count_required":1,"microphone_supported":false}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-09-19T18:19:26.754199+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('7784e4ac-8c90-48db-93b4-4e3a97f53bb0', (select id from public.component_categories where slug = 'video-antenna'), 'HGLRC', 'Hammer Mini 2.5dBi MMCX RHCP', 'hglrc-hammer-mini-mmcx', 'Antenne 5.5-6.0GHz RHCP 2.5dBi, connecteur MMCX, longueur 87mm, pour freestyle/racing FPV.', 'https://www.rotorama.com/assets/images/3516f371861b10fb5420be2c7dfa99cf/8016-527_527.jpg', '{"vswr":1.5,"gain_dbi":2.5,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"MMCX","frequency_band":"5.5-6.0 GHz","impedance_ohms":50,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":87,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":50}'::jsonb, '2026-09-20T09:47:24.983344+00:00', '2026-09-20T09:47:24.983344+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('7b07a441-cfc8-4ca2-8976-f47f234e752d', (select id from public.component_categories where slug = 'battery'), 'TATTU', 'R-Line 5.0 6S 1550mAh 150C', 'tattu-r-line-5-0-6s-1550mah-150c', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S7bcccf99e446449a9e8da98a50c1bd8e4.jpg', '{"chemistry":"LiPo","cell_count":6,"capacity_mah":1550,"connector_type":"XT60","burst_discharge_c":null,"battery_weight_grams":250,"continuous_discharge_c":null}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('7bda8709-aa1d-472e-ab4d-7bd8c1f4617a', (select id from public.component_categories where slug = 'propeller'), 'Gemfan', 'Hurricane 51477', 'gemfan-hurricane-51477', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb43bbb3f9fab4f3dbd2d4a155be95cc1M.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.77,"shaft_hole_mm":5,"diameter_inches":5.1,"hub_thickness_mm":7,"propeller_weight_grams":4.15}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('82431898-69bd-41b9-9a0e-024bdcefff17', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Lollipop 4 Plus MMCX RHCP', 'foxeer-lollipop-4-plus-mmcx', 'Antenne omnidirectionnelle 5.5-6.0GHz RHCP 2.6dBi, connecteur MMCX, 60mm, revêtement doré pour meilleure conduction.', 'https://pyrodrone.com/cdn/shop/products/10-19-42-619c4fbe5a25d.images.800x800_955bfc98-94ca-4017-8f1a-21d7bd1107dc.jpg?v=1641249405', '{"vswr":1.07,"gain_dbi":2.6,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"MMCX","frequency_band":"5.5-6.0 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":60,"weather_resistant":null,"antenna_weight_grams":4.4,"max_input_power_watts":null}'::jsonb, '2026-09-20T09:37:20.855907+00:00', '2026-09-20T09:37:20.855907+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('83f41a2e-5989-4903-a7f5-33d015848c62', (select id from public.component_categories where slug = 'motor'), 'Emax', 'ECO II 2306 2400KV', 'emax-eco-ii-2306-2400kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S4379ba56259b464ba01a8896d4b94a21D.jpg', '{"kv":2400,"stator_width_mm":23,"mount_pattern_mm":"16x16","stator_height_mm":6,"max_battery_cells":6,"min_battery_cells":3,"shaft_diameter_mm":5,"motor_weight_grams":30.2,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-07T18:11:44.026387+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('847390a2-3540-4cc1-b652-550a48f5b5ad', (select id from public.component_categories where slug = 'battery'), 'Ovonic', '1300mAh 6S 100C', 'ovonic-1300mah-6s-100c', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S48864c3684664976a91e8aa1c4e23af4c.jpg', '{"chemistry":"LiPo","cell_count":6,"capacity_mah":1300,"connector_type":"XT60","burst_discharge_c":200,"battery_weight_grams":222.9,"continuous_discharge_c":100}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('8765bbbe-94b1-4708-850f-d01c6c2f91eb', (select id from public.component_categories where slug = 'propeller'), 'HQProp', 'Ethix S5', 'hqprop-ethix-s5', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se682688bc5254063ac16c69f6fbb885eO.jpg', '{"material":"PC","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4,"shaft_hole_mm":5,"diameter_inches":5,"hub_thickness_mm":6,"propeller_weight_grams":3.7}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('8cc89132-02fe-4e05-8824-cf256d614d6a', (select id from public.component_categories where slug = 'buzzer'), 'iFlight', 'YR50B_S Finder Buzzer', 'iflight-yr50b-s-finder-buzzer', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S520bca10383541688677e9a6d1628498P.jpg', '{"buzzer_type":"active","power_source":"5V (contrôleur de vol ou source externe 5V)","self_powered":false,"mounting_style":null,"sound_level_db":100,"control_interface":"câble 3 broches 1.0mm","max_battery_cells":null,"min_battery_cells":null,"buzzer_weight_grams":4,"backup_runtime_minutes":null,"lost_model_alarm_supported":true,"backup_battery_capacity_mah":null,"low_voltage_alarm_supported":null}'::jsonb, '2026-08-21T13:18:18.546+00:00', '2026-08-21T13:18:18.546+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('9088a612-478d-49b9-9b85-b57dc9724b6e', (select id from public.component_categories where slug = 'esc'), 'iFlight', 'BLITZ E55S 4-en-1 ESC', 'iflight-blitz-e55s-esc', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se5eb796950ef4fcda338a9b2887902a2s.jpg', '{"esc_type":"4-en-1","firmware":"BLHeli_S / Bluejay","esc_weight_grams":14.7,"mount_pattern_mm":"30.5x30.5mm (Φ4mm)","max_battery_cells":6,"min_battery_cells":2,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":55}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('90d73593-3e23-4e1b-8d56-1cea57271e0c', (select id from public.component_categories where slug = 'motor'), 'T-Motor', 'Velox V2207 V3 1750KV', 't-motor-velox-v2207-v3-1750kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sd115d451962f45cf8962e688db111419w.jpg', '{"kv":1750,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":5,"shaft_diameter_mm":5,"motor_weight_grams":37.3,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('94fa00dc-14f8-4df5-b1b7-fc8e5f29e2bb', (select id from public.component_categories where slug = 'video-transmitter'), 'TBS', 'Unify Pro32 DP', 'tbs-unify-pro32-dp', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Scc3d21297f4d405cbef21766b898e9ce8.jpg', '{"power_source":"direct-battery","video_system":"PAL/NTSC","channel_count":40,"fc_connection":null,"frequency_band":"5.8G","transmitter_type":"analog","vtx_weight_grams":8.7,"antenna_connector":"MMCX","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":null,"max_output_power_mw":3000,"uart_count_required":1,"microphone_supported":null}'::jsonb, '2026-09-06T15:37:29.831+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('9800cc34-fc4f-4f90-b674-c80e57ca028d', (select id from public.component_categories where slug = 'propeller'), 'HQProp', '5X4.3X3 V2S 5043', 'hqprop-5x4-3x3-v2s-5043', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S6e3faa956117434b927136cd44343c45H.jpg', '{"material":"PC","mount_type":"standard-shaft","blade_count":3,"pitch_inches":4.3,"shaft_hole_mm":5,"diameter_inches":5,"hub_thickness_mm":6.5,"propeller_weight_grams":3.8}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('980deb9c-bdd4-44b2-b571-36419a94ceeb', (select id from public.component_categories where slug = 'esc'), 'Foxeer', 'Reaper F4 Mini 128K 45A 4in1', 'foxeer-reaper-f4-45a-4in1', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S15fd9bd098114e46a08678913a688fb9a.jpg', '{"esc_type":"4in1","firmware":"BLHeli32 Foxeer Reaper F4 45A 128K","esc_weight_grams":10,"mount_pattern_mm":"20x20","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":45}'::jsonb, '2026-08-21T16:57:13.468+00:00', '2026-08-21T16:57:13.468+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('9a31a9c0-4a7f-45fc-b95b-5c4a94f1a88e', (select id from public.component_categories where slug = 'video-antenna'), 'RushFPV', 'Cherry II U.FL', 'rushfpv-cherry-2-ufl', null, 'https://rushfpv.net/cdn/shop/products/3_fbc5195e-3c4d-4b03-a29a-cd818d6cccd2_1200x1200.jpg', '{"vswr":1.3,"gain_dbi":1.8,"antenna_type":"monopole","polarization":"LHCP/RHCP","connector_type":"U.FL","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":82,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-09-19T12:28:18.225999+00:00', '2026-09-19T17:27:26.865252+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('9c41b5f6-210d-4561-b0f1-6325514317ff', (select id from public.component_categories where slug = 'frame'), 'DIATONE', 'Roma F5 V2', 'diatone-roma-f5-v2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb6f1d69938f045099c51411a41ddfc721.jpg', '{"frame_format":null,"wheelbase_mm":218,"camera_widths_mm":null,"frame_weight_grams":null,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-07T18:12:04.564673+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000001', (select id from public.component_categories where slug = 'gps-module'), 'BZGNSS', 'P18 Pro', 'bzgnss-p18-pro', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sfe3fbe8618494584baee298d7f2115252.jpg', '{"module_type":"GNSS","antenna_type":"ceramic patch","fc_connection":"UART","update_rate_hz":10,"gps_weight_grams":8.4,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":20,"max_input_voltage_volts":5,"min_input_voltage_volts":5,"position_accuracy_meters":2,"supported_constellations":"GPS/GLONASS/BeiDou/Galileo/QZSS"}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000002', (select id from public.component_categories where slug = 'gps-module'), 'HGLRC', 'M100 Pro', 'hglrc-m100-pro', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S0a61a2bae2074d498256427f11e8ec997.jpg', '{"module_type":"GNSS","antenna_type":"ceramic patch","fc_connection":"UART","update_rate_hz":10,"gps_weight_grams":7.9,"compass_supported":true,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":5.5,"min_input_voltage_volts":3.6,"position_accuracy_meters":null,"supported_constellations":"GPS/GLONASS/BeiDou/Galileo"}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000003', (select id from public.component_categories where slug = 'gps-module'), 'TBS', 'M10 GPS', 'tbs-m10-gps', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sbfe3c23a150d47df8dac48dce6ada8d10.jpg', '{"module_type":"GNSS","antenna_type":null,"fc_connection":"UART","update_rate_hz":18,"gps_weight_grams":8.5,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":5,"min_input_voltage_volts":5,"position_accuracy_meters":2,"supported_constellations":"GPS/GLONASS"}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000004', (select id from public.component_categories where slug = 'flight-controller'), 'HGLRC', 'SPECTER F722 Lite', 'hglrc-specter-f722-lite', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sa0d70ffba74d4174a1b755d817d668e9y.jpg', '{"mcu":"STM32F722","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":5,"has_barometer":true,"controller_type":"F7","fc_weight_grams":4,"mount_pattern_mm":"20x20","max_battery_cells":6,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000005', (select id from public.component_categories where slug = 'flight-controller'), 'GEPRC', 'GEP-F405-HD V2', 'geprc-gep-f405-hd-v2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S2597c52311f7474a8f2784dffe15aff3Y.jpg', '{"mcu":"STM32F405","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":false,"controller_type":"F4","fc_weight_grams":7.7,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a1b2c3d4-0001-4a11-9001-000000000006', (select id from public.component_categories where slug = 'flight-controller'), 'Foxeer', 'F722 V4', 'foxeer-f722-v4', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S9b99b45e7a614af3be1fbd5ee628f9ebK.jpg', '{"mcu":"STM32F722RET6","gyro":"ICM42688","has_osd":true,"firmware":"Betaflight","uart_count":5,"has_barometer":true,"controller_type":"F7","fc_weight_grams":7.7,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a22b07b7-b4c6-489c-9e4d-ccb2d371302e', (select id from public.component_categories where slug = 'video-antenna'), 'HGLRC', 'Long Range Hammer V2 LHCP', 'hglrc-long-range-hammer-v2-lhcp', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S551bbf6aca1c445d8390ad72c5ffdcbb4.jpg', '{"vswr":null,"gain_dbi":2.5,"antenna_type":"monopole","polarization":"LHCP","connector_type":"U.FL","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":130,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a236fa4c-f2c8-4c79-a16d-2b6acd4d0176', (select id from public.component_categories where slug = 'propeller'), 'Azure Power', 'SFP 5150', 'azure-power-sfp-5150', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sa4b308a49f4044a68d35bbb53c440afbY.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":5,"shaft_hole_mm":5,"diameter_inches":5.1,"hub_thickness_mm":null,"propeller_weight_grams":4.95}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a2f92048-a460-4d59-a8b3-b11b54a1787d', (select id from public.component_categories where slug = 'motor'), 'T-Motor', 'Velox V2207 V2 1750KV', 't-motor-velox-v2207-v2-1750kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S061a800c31df4ae5a0c7afbe594e4e81B.jpg', '{"kv":1750,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":5,"shaft_diameter_mm":5,"motor_weight_grams":35.1,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-07T18:11:44.026387+00:00', '2026-08-16T09:37:58.267769+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a5a2284a-93ef-4e71-8dbb-5bae6577d11e', (select id from public.component_categories where slug = 'video-transmitter'), 'RUSHFPV', 'TINY TANK Nano', 'rushfpv-tiny-tank-nano', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S81fffc417845409293eb672757c52f3e9.jpg', '{"power_source":"regulated-fixed","video_system":"Analog","channel_count":48,"fc_connection":"TBS SmartAudio","frequency_band":"5.8GHz","transmitter_type":"Standalone VTX","vtx_weight_grams":1.4,"antenna_connector":"U.FL","max_battery_cells":null,"min_battery_cells":null,"pit_mode_supported":true,"max_output_power_mw":350,"uart_count_required":1,"microphone_supported":null}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-09-19T18:19:26.754199+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('a9c23d90-5302-472f-9499-25a0d1d02917', (select id from public.component_categories where slug = 'battery'), 'TATTU', 'R-Line 3.0 6S 1300mAh 120C', 'tattu-r-line-3-0-6s-1300mah-120c', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sdc48379763934e7b903d6474bb45e550o.jpg', '{"chemistry":"LiPo","cell_count":6,"capacity_mah":1300,"connector_type":"XT60","burst_discharge_c":null,"battery_weight_grams":208,"continuous_discharge_c":null}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('abc2fae9-b801-4206-8628-1fe2e9f4c4db', (select id from public.component_categories where slug = 'video-transmitter'), 'Foxeer', 'Reaper Extreme 2.5W', 'foxeer-reaper-extreme-2-5w', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sbd016095f3a8429f88d0098cba89c898i.jpg', '{"power_source":"direct-battery","video_system":"PAL","channel_count":72,"fc_connection":null,"frequency_band":"5.8GHz","transmitter_type":"VTX","vtx_weight_grams":13,"antenna_connector":"MMCX","max_battery_cells":8,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":2500,"uart_count_required":1,"microphone_supported":true}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('acec60d2-9b24-4a42-8770-2445e3c0efe5', (select id from public.component_categories where slug = 'flight-controller'), 'Holybro', 'Kakute H7 V1.5 (H743)', 'holybro-kakute-h7-v1-5-h743', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S7b889b3044f04113a655b54cd50c8ca5V.jpg', '{"mcu":"STM32H743","gyro":"MPU6000","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"Kakute H7 V1.5","fc_weight_grams":8,"mount_pattern_mm":"30.5x30.5","max_battery_cells":8,"min_battery_cells":2,"motor_output_count":8,"blackbox_storage_mb":null}'::jsonb, '2026-08-21T17:10:32.22+00:00', '2026-08-21T17:10:32.22+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('adaa32d3-c627-4ee9-a495-3595240ec930', (select id from public.component_categories where slug = 'fpv-camera'), 'Caddx', 'Ratel 2', 'caddx-ratel-2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S2acf523426f94c94aaa3f7d621b67effR.jpg', '{"camera_type":"analog","sensor_type":"1/1.8\" Starlight","aspect_ratio":"16:9/4:3","video_system":"NTSC/PAL","camera_format":"19x19mm","frame_rate_fps":null,"camera_width_mm":null,"video_resolution":"1200TVL","camera_weight_grams":5.9,"low_light_supported":true,"field_of_view_degrees":165,"max_input_voltage_volts":40,"min_input_voltage_volts":5}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('af917ce8-9a4a-46c7-961e-92b6666ad3ea', (select id from public.component_categories where slug = 'esc'), 'T-Motor', 'F55A Pro II 4in1', 't-motor-f55a-pro-ii-4in1', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sf0b9ecffdc5e4a2a8b50f12fc70984bag.jpg', '{"esc_type":"4in1","firmware":"AM32","esc_weight_grams":17.5,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":75,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":55}'::jsonb, '2026-08-21T16:49:58.278+00:00', '2026-08-21T16:49:58.278+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('afd2fc9c-e0e1-4ff9-a39c-8c73e31cd455', (select id from public.component_categories where slug = 'video-transmitter'), 'TBS', 'Unify Pro32 HV MMCX', 'tbs-unify-pro32-hv', 'VTX analog haute tension 6-25V, 25/100/400/1000mW+, SmartAudio V2.1 & CRSF, PitMode, micro intégré, connecteur MMCX.', 'https://ae-pic-a1.aliexpress-media.com/kf/S277e1e4f610549fe90df304b1c595e93T.jpg', '{"power_source":"direct-battery","video_system":"PAL/NTSC","channel_count":40,"fc_connection":"SmartAudio/CRSF","frequency_band":"5.8GHz","transmitter_type":"analog","vtx_weight_grams":8.7,"antenna_connector":"MMCX","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":1000,"uart_count_required":1,"microphone_supported":true}'::jsonb, '2026-09-06T20:29:33.398+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('b1779fc7-221a-4970-acf1-1aad6f1122f2', (select id from public.component_categories where slug = 'fpv-camera'), 'Caddx', 'Polar Starlight', 'caddx-polar-starlight', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se13ce4e82086473c8185cb5293d1d245E.jpg', '{"camera_type":"digital","sensor_type":"1/1.8\" Starlight 2.3MP","aspect_ratio":"16:9","video_system":"Numérique HD (DJI Digital System, non NTSC/PAL)","camera_format":"mini","frame_rate_fps":60,"camera_width_mm":19,"video_resolution":"720p60","camera_weight_grams":9,"low_light_supported":true,"field_of_view_degrees":162,"max_input_voltage_volts":25.2,"min_input_voltage_volts":6}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-08-20T20:13:28.548823+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('b61a74b9-9352-449c-b5bd-b1670f93383f', (select id from public.component_categories where slug = 'radio-receiver'), 'RadioMaster', 'RP1 V2 ELRS 2.4GHz Nano', 'radiomaster-rp1-v2-elrs-2-4ghz-nano', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sd4856a11f42c4e5192afd6f9a3ff5c09k.jpg', '{"antenna_count":1,"fc_connection":"CRSF","receiver_type":"Nano","diversity_type":"Single","frequency_band":"2.4GHz","radio_protocol":"ELRS","failsafe_supported":null,"telemetry_supported":true,"uart_count_required":1,"receiver_weight_grams":2.2,"max_input_voltage_volts":5,"min_input_voltage_volts":5}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('b6b792bc-d0d5-4713-83cf-f30af204a8e3', (select id from public.component_categories where slug = 'fpv-camera'), 'Foxeer', 'T-Rex Micro', 'foxeer-t-rex-micro', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S7e54832283de4f0f98ac6b821a7dd07fm.jpg', '{"camera_type":"analog","sensor_type":"CMOS 2MP","aspect_ratio":"16:9/4:3","video_system":"NTSC/PAL","camera_format":"19x19mm","frame_rate_fps":null,"camera_width_mm":null,"video_resolution":"1500TVL","camera_weight_grams":8.6,"low_light_supported":true,"field_of_view_degrees":155,"max_input_voltage_volts":16,"min_input_voltage_volts":4.5}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('b89290bc-348a-4a45-9360-a5d8cee97d38', (select id from public.component_categories where slug = 'frame'), 'FlyFishRC', 'Volador II VX5 O4', 'flyfishrc-volador-ii-vx5-o4', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S3d1189f8f6ba44dbb709010711185f2aB.jpg', '{"frame_format":"freestyle-x","wheelbase_mm":225,"camera_widths_mm":[19,20],"frame_weight_grams":177.4,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('bc114672-f87b-4456-90bd-935f80ed25df', (select id from public.component_categories where slug = 'buzzer'), 'JHEMCU', 'JHE42B Finder Buzzer 110dB', 'jhemcu-jhe42b-finder-buzzer', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S5cc5e8063db743d2b1437cd46c9db2ae7.png', '{"buzzer_type":"active","power_source":"5V","self_powered":false,"mounting_style":null,"sound_level_db":110,"control_interface":null,"max_battery_cells":null,"min_battery_cells":null,"buzzer_weight_grams":null,"backup_runtime_minutes":null,"lost_model_alarm_supported":true,"backup_battery_capacity_mah":null,"low_voltage_alarm_supported":null}'::jsonb, '2026-08-21T13:31:37.476+00:00', '2026-08-21T13:31:37.476+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('bfa4ddee-30cd-4815-8334-6a897174e83a', (select id from public.component_categories where slug = 'esc'), 'SpeedyBee', 'BLS 55A 30x30 4in1', 'speedybee-bls-55a-4in1-30x30', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S87d50b20ef314a0cbd24d95750c7ef07j.jpg', '{"esc_type":"4in1","firmware":"BLHeli_S J-H-40","esc_weight_grams":23.5,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":70,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":55}'::jsonb, '2026-08-11T12:12:59.618+00:00', '2026-08-11T12:34:09.672+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('c10c9040-7ff3-4f1a-bea9-8e55c5fea6f9', (select id from public.component_categories where slug = 'motor'), 'iFlight', 'XING-E Pro 2207 2450KV', 'iflight-xing-e-pro-2207-2450kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/H5e21b807c06e4e0f8ed3d1e28949b87c8.jpg', '{"kv":2450,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":2,"shaft_diameter_mm":5,"motor_weight_grams":33.8,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-07T18:11:44.026387+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('c477dffb-4af3-45f1-ae50-c76481c3c3d4', (select id from public.component_categories where slug = 'frame'), 'SpeedyBee', 'Master 5 V2', 'speedybee-master-5-v2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S048dd9f1834648c39cb27b01d690d6d4Q.jpg', '{"frame_format":"deadcat","wheelbase_mm":226,"camera_widths_mm":[19,20],"frame_weight_grams":140,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('c4c2f45c-c534-4adf-b19a-bf38765a94c2', (select id from public.component_categories where slug = 'video-transmitter'), 'ImmersionRC', 'Tramp HV', 'immersionrc-tramp-hv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S7328faeff0b54227800ef3430f265181Q.jpg', '{"power_source":"direct-battery","video_system":"PAL/NTSC","channel_count":48,"fc_connection":"Tramp Telemetry","frequency_band":"5.8GHz","transmitter_type":"analog","vtx_weight_grams":4,"antenna_connector":"U.FL","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":600,"uart_count_required":1,"microphone_supported":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('c693fbe9-d31d-4ee0-ae93-882f7721f331', (select id from public.component_categories where slug = 'buzzer'), 'Générique', 'Buzzer actif 5V alarme modèle perdu', 'buzzer-actif-5v-generique', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S41ba1fe28b14476286c6203c6be38515O.jpg', '{"buzzer_type":"Buzzer actif","power_source":"5V","self_powered":false,"mounting_style":null,"sound_level_db":null,"control_interface":null,"max_battery_cells":null,"min_battery_cells":null,"buzzer_weight_grams":null,"backup_runtime_minutes":null,"lost_model_alarm_supported":true,"backup_battery_capacity_mah":null,"low_voltage_alarm_supported":null}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('c880e236-5483-4df3-8285-6d3cb4b7ba10', (select id from public.component_categories where slug = 'buzzer'), 'Vifly', 'Finder 2', 'vifly-finder-2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S42c7172ead9d45c2ad05374dca40c07d0.jpg', '{"buzzer_type":"active","power_source":"Batterie LiPo intégrée 80mAh rechargeable (fonctionne même batterie du drone débranchée)","self_powered":true,"mounting_style":null,"sound_level_db":105,"control_interface":null,"max_battery_cells":null,"min_battery_cells":null,"buzzer_weight_grams":5,"backup_runtime_minutes":1800,"lost_model_alarm_supported":true,"backup_battery_capacity_mah":80,"low_voltage_alarm_supported":null}'::jsonb, '2026-08-21T13:25:35.251+00:00', '2026-08-21T13:25:35.251+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('ca87cbc2-83ee-4af8-8113-c5112b19bf11', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Pagoda Pro MMCX RHCP 86mm', 'foxeer-pagoda-pro-mmcx-86mm', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sad366ac3a5af40219fc41a1e5a96763eR.jpg', '{"vswr":null,"gain_dbi":2,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"MMCX","frequency_band":"5.5-6.0 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":86,"weather_resistant":null,"antenna_weight_grams":11.5,"max_input_power_watts":null}'::jsonb, '2026-09-06T20:28:31.377+00:00', '2026-09-06T20:28:31.377+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('ccd49386-93f2-4746-a54c-fcd971014062', (select id from public.component_categories where slug = 'frame'), 'Axisflying', 'Manta 5 SE V2 Squashed X', 'axisflying-manta-5-se-v2-squashed-x', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S44f0c683d08f48139309eb3a3cff9af1w.jpg', '{"frame_format":"squashed-x","wheelbase_mm":223,"camera_widths_mm":[19,20],"frame_weight_grams":155,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20","30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-07T18:12:04.564673+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('cd4c55cc-440d-4244-83c1-eb994d8cd831', (select id from public.component_categories where slug = 'video-antenna'), 'RushFPV', 'Cherry II', 'rushfpv-cherry-2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb5e111f9a1814d40ac49cc2b5b5b83cbp.jpg', '{"vswr":null,"gain_dbi":1.8,"antenna_type":"monopole","polarization":"LHCP/RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":123,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('cf8c394a-e777-480c-a50b-81b1a4038484', (select id from public.component_categories where slug = 'gps-module'), 'BZGNSS', 'BZ-251 M10 QMC5883L', 'bzgnss-bz-251-m10-compass', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S93d51d70085a4b869bb73d8f966c8b52G.jpg', '{"module_type":"GNSS M10 QMC5883L","antenna_type":null,"fc_connection":"UART","update_rate_hz":null,"gps_weight_grams":12,"compass_supported":true,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":40,"max_input_voltage_volts":5,"min_input_voltage_volts":5,"position_accuracy_meters":null,"supported_constellations":"GNSS multi-constellation (5 constellations, détail non précisé par le vendeur)"}'::jsonb, '2026-08-21T13:59:08.435+00:00', '2026-08-21T13:59:08.435+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('d6ab74fa-dedc-4265-b9fa-72d1b89b8aad', (select id from public.component_categories where slug = 'video-antenna'), 'RushFPV', 'Cherry Stubby 5.8GHz LHCP SMA', 'rushfpv-cherry-stubby-5-8ghz-lhcp-sma', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se53861fc0a854faf8232d67efb6bc355H.jpg', '{"vswr":null,"gain_dbi":2.2,"antenna_type":"Omni","polarization":"LHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":20,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('d78befcf-8296-426d-b576-4f51ea8286d9', (select id from public.component_categories where slug = 'propeller'), 'HQProp', 'Ethix S3', 'hqprop-ethix-s3', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb586b48a68a34aa6bb658c8cd62d9a2eU.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":3.1,"shaft_hole_mm":5,"diameter_inches":5,"hub_thickness_mm":null,"propeller_weight_grams":3.6}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('d8122437-0e46-4aae-9d40-c5f206cc40c2', (select id from public.component_categories where slug = 'video-transmitter'), 'RUSHFPV', 'RUSH TANK SOLO 1.6W', 'rushfpv-rush-tank-solo-1-6w', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Se5ac31bba7754f05bf23ec190364dc93S.jpg', '{"power_source":"direct-battery","video_system":"PAL","channel_count":48,"fc_connection":"SmartAudio","frequency_band":"5.8GHz","transmitter_type":"VTX","vtx_weight_grams":12,"antenna_connector":"MMCX","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":1600,"uart_count_required":1,"microphone_supported":true}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('dfb945ad-d1e9-418e-84df-f7bee9a6fb3c', (select id from public.component_categories where slug = 'radio-receiver'), 'BETAFPV', 'SuperP Diversity ELRS 2.4GHz 14CH', 'betafpv-superp-diversity-elrs-2-4ghz-14ch', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S75e0f040b0554b4a9f9b4a4cd18e47cfD.jpg', '{"antenna_count":2,"fc_connection":"UART","receiver_type":"Diversity","diversity_type":"True diversity","frequency_band":"2.4GHz","radio_protocol":"ELRS","failsafe_supported":null,"telemetry_supported":true,"uart_count_required":1,"receiver_weight_grams":15.5,"max_input_voltage_volts":8.4,"min_input_voltage_volts":3.5}'::jsonb, '2026-08-10T08:37:47.43439+00:00', '2026-08-30T10:38:27.018438+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e0fb7679-fc30-4b4f-bf38-0d4d42dbc853', (select id from public.component_categories where slug = 'video-transmitter'), 'AKK', 'X2-Ultimate', 'akk-x2-ultimate', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S1c2031f5578143019cefe605c87666e8a.jpg', '{"power_source":"direct-battery","video_system":"PAL/NTSC","channel_count":null,"fc_connection":"SmartAudio","frequency_band":"5.8GHz","transmitter_type":"analog","vtx_weight_grams":6.8,"antenna_connector":"MMCX","max_battery_cells":6,"min_battery_cells":2,"pit_mode_supported":true,"max_output_power_mw":1200,"uart_count_required":1,"microphone_supported":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e22d3b2a-2fd9-458b-943c-d38ff30936c5', (select id from public.component_categories where slug = 'video-antenna'), 'Lumenier', 'AXII 2 5.8GHz RHCP MMCX', 'lumenier-axii-2-5-8ghz-rhcp-mmcx', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Scb5cc7e0071c45258d1d6c24044392280.jpg', '{"vswr":1.5,"gain_dbi":2.2,"antenna_type":"Omni","polarization":"RHCP","connector_type":"MMCX","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":45,"antenna_length_mm":78,"weather_resistant":null,"antenna_weight_grams":3,"max_input_power_watts":null}'::jsonb, '2026-08-09T21:22:15.554+00:00', '2026-08-09T21:22:15.554+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e402d7ff-f60a-4d00-acaf-8f3469b97662', (select id from public.component_categories where slug = 'frame'), 'GEPRC', 'Mark5 O4 Pro Wide X', 'geprc-mark5-o4-pro-wide-x', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S21783e4ce6924694a77f367f9fcb9831n.jpg', '{"frame_format":"squashed-x","wheelbase_mm":225,"camera_widths_mm":[20],"frame_weight_grams":165.1,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16","19x19"],"stack_mount_patterns_mm":["30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e41697d1-6af5-40b7-8d65-3da41aa16224', (select id from public.component_categories where slug = 'propeller'), 'Gemfan', 'Hurricane 51466 MCK V2', 'gemfan-hurricane-51466-mck-v2', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Seb6881cfd169485ead0d6725801579bdZ.jpg', '{"material":"PC","mount_type":"standard-shaft","blade_count":3,"pitch_inches":3.6,"shaft_hole_mm":5,"diameter_inches":5.1,"hub_thickness_mm":6.8,"propeller_weight_grams":4.2}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e4738a44-1e8e-4c2f-9cca-8f2ed4456d51', (select id from public.component_categories where slug = 'battery'), 'GNB', '1300mAh 6S 120C LiHV', 'gnb-1300mah-6s-120c-lihv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S0e8121d0a08d43529d13c2710b3d56306.jpg', '{"chemistry":"LiHV","cell_count":6,"capacity_mah":1300,"connector_type":"XT60","burst_discharge_c":240,"battery_weight_grams":189,"continuous_discharge_c":120}'::jsonb, '2026-08-07T20:13:28.525194+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e4fef503-6c3b-49eb-a6ff-bf45afcd8e6e', (select id from public.component_categories where slug = 'flight-controller'), 'JHEMCU', 'GHF405AIO-HD', 'jhemcu-ghf405aio-hd', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S4375616ca6ca44859355f3b408cb7ba37.jpg', '{"mcu":"STM32F405","gyro":"ICM-42688-P","has_osd":true,"firmware":"Betaflight","uart_count":5,"has_barometer":true,"controller_type":"GHF405AIO-HD","fc_weight_grams":7.1,"mount_pattern_mm":"25.5x25.5","max_battery_cells":6,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":8}'::jsonb, '2026-08-21T17:17:22.975+00:00', '2026-08-21T17:17:22.975+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e67b99e5-a7af-4292-95ae-80fd6d33d32c', (select id from public.component_categories where slug = 'radio-receiver'), 'iFlight', 'ELRS 2.4GHz 500mW Receiver', 'iflight-elrs-2-4ghz-500mw-receiver', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S82bf39615ee7498488103786a57bd2d2r.jpg', '{"antenna_count":1,"fc_connection":"SH1.0","receiver_type":"Standard","diversity_type":null,"frequency_band":"2.4GHz","radio_protocol":"ELRS","failsafe_supported":null,"telemetry_supported":true,"uart_count_required":1,"receiver_weight_grams":1.8,"max_input_voltage_volts":5,"min_input_voltage_volts":5}'::jsonb, '2026-08-10T07:37:02.299+00:00', '2026-08-30T10:31:20.305+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e6975c88-0bf7-4fcf-878c-e28779510957', (select id from public.component_categories where slug = 'video-antenna'), 'Foxeer', 'Pagoda Pro SMA RHCP 150mm', 'foxeer-pagoda-pro-150mm', 'Antenne omnidirectionnelle 5.5-6.0GHz RHCP 2dBi, connecteur SMA, 150mm, câble RG402 semi-rigide double gaine.', 'https://ae-pic-a1.aliexpress-media.com/kf/S4173a4f4311f4a049c94af1eebdd09eat.jpg', '{"vswr":null,"gain_dbi":2,"antenna_type":"Omnidirectional","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.5–6.0 GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":150,"weather_resistant":null,"antenna_weight_grams":15,"max_input_power_watts":null}'::jsonb, '2026-09-06T20:17:35.734+00:00', '2026-09-06T20:17:35.734+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e766865c-ae25-4d54-a409-a893b43c74b8', (select id from public.component_categories where slug = 'frame'), 'iFlight', 'Nazgul Evoque F5 V3', 'iflight-nazgul-evoque-f5-v3', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Seab1b8c013504ac7a66fb76de2798b59f.jpg', '{"frame_format":"deadcat","wheelbase_mm":236,"camera_widths_mm":[19,20],"frame_weight_grams":256,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16"],"stack_mount_patterns_mm":["20x20"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e806c20a-25f9-4fef-aed6-ab55beb35068', (select id from public.component_categories where slug = 'frame'), 'Lumenier', 'QAV-S 2 Joshua Bardwell SE', 'lumenier-qav-s-2-bardwell-se', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc598949cf2564bdfa94b45883ea1e1050.jpg', '{"frame_format":"true-x","wheelbase_mm":220,"camera_widths_mm":null,"frame_weight_grams":133,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16","19x19"],"stack_mount_patterns_mm":["20x20","30x30"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-09-12T20:35:13.881212+00:00', '2026-09-12T20:35:13.881212+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('e865114e-d95e-45ea-b6a9-5928ca6f78e2', (select id from public.component_categories where slug = 'fpv-camera'), 'Caddx', 'Ratel Pro', 'caddx-ratel-pro', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sb895f019602c41b795cb08196dc93af2O.jpg', '{"camera_type":"analog","sensor_type":"1/1.8\" Starlight","aspect_ratio":"16:9/4:3","video_system":"NTSC/PAL","camera_format":null,"frame_rate_fps":null,"camera_width_mm":null,"video_resolution":"1500TVL","camera_weight_grams":9.5,"low_light_supported":true,"field_of_view_degrees":125,"max_input_voltage_volts":27,"min_input_voltage_volts":4.5}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('eb54ce93-1807-48f3-bc10-d6e9da312a94', (select id from public.component_categories where slug = 'propeller'), 'HQProp', 'Juicy Prop J37', 'hqprop-juicy-prop-j37', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S1120cf1f812949fc878ac71b16d1417cL.jpg', '{"material":"polycarbonate","mount_type":"standard-shaft","blade_count":3,"pitch_inches":3.7,"shaft_hole_mm":5,"diameter_inches":4.9,"hub_thickness_mm":6,"propeller_weight_grams":3.4}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('ef847542-b0ce-4c51-b4e2-863ab543254a', (select id from public.component_categories where slug = 'esc'), 'Aikon', 'AK32 55A V3 4in1', 'aikon-ak32-55a-v3-4in1', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S3ddf94c3cb7c4f9b9488e935c7b3e60fc.jpg', '{"esc_type":"4in1","firmware":"BLHeli32","esc_weight_grams":18.5,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":70,"motor_output_count":4,"power_connector_type":null,"continuous_current_amps":55}'::jsonb, '2026-08-21T16:53:39.98+00:00', '2026-08-21T16:53:39.98+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('f1490395-e42f-466f-9e97-128ec5213b50', (select id from public.component_categories where slug = 'gps-module'), 'RCmall', 'BN-180 GPS GNSS céramique', 'rcmall-bn-180-gps-ceramic', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S718b417415ee466689e7cbc26b6d72578.jpg', '{"module_type":"GPS GNSS + antenne céramique","antenna_type":"Céramique 18x18x6.2mm","fc_connection":"UART","update_rate_hz":null,"gps_weight_grams":null,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":null,"min_input_voltage_volts":null,"position_accuracy_meters":null,"supported_constellations":"GNSS"}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('f21e53dc-2833-4df9-ab72-d4ba9f6dad24', (select id from public.component_categories where slug = 'gps-module'), 'Générique', 'BN-220 GPS + GLONASS double antenne', 'bn-220-gps-glonass-dual-antenna', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S86483c8c500049eba65d1f41d0330ab0y.jpg', '{"module_type":"GPS + GLONASS double antenne","antenna_type":null,"fc_connection":"UART (TTL)","update_rate_hz":null,"gps_weight_grams":5.3,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":5.5,"min_input_voltage_volts":3,"position_accuracy_meters":null,"supported_constellations":"GPS, GLONASS"}'::jsonb, '2026-08-12T16:46:32.622759+00:00', '2026-08-19T07:31:57.68218+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('f3a962a7-94d8-4b08-8ccf-0717effac2c1', (select id from public.component_categories where slug = 'video-transmitter'), 'TBS', 'Unify Pro32 Nano', 'tbs-unify-pro32-nano', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S786d8811451842b099478dbe34a1a58bx.jpg', '{"power_source":"direct-battery","video_system":"PAL","channel_count":40,"fc_connection":"SmartAudio/CRSF","frequency_band":"5.8GHz","transmitter_type":"VTX","vtx_weight_grams":1,"antenna_connector":"u.FL","max_battery_cells":3,"min_battery_cells":1,"pit_mode_supported":true,"max_output_power_mw":500,"uart_count_required":1,"microphone_supported":true}'::jsonb, '2026-08-08T08:50:18.70051+00:00', '2026-09-19T18:19:21.147827+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('f3f22afb-b3a8-4868-bc00-40a5de4eb402', (select id from public.component_categories where slug = 'motor'), 'iFlight', 'XING2 2207 1750KV', 'iflight-xing2-2207-1750kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S9db6ebaace254991891db9c4aab164dfA.jpg', '{"kv":1750,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":6,"shaft_diameter_mm":5,"motor_weight_grams":30.5,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-16T09:00:49.278947+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('f4974f6a-dc45-49b2-b8d3-fe9107e65fba', (select id from public.component_categories where slug = 'frame'), 'SpeedyBee', 'Mario 5', 'speedybee-mario-5', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S8a91be0634a943888c0a2a173f26a6101.jpg', '{"frame_format":"deadcat","wheelbase_mm":227,"camera_widths_mm":[19,20],"frame_weight_grams":129,"max_prop_size_inches":5,"motor_mount_patterns_mm":["16x16","19x19"],"stack_mount_patterns_mm":["30.5x30.5"],"digital_vtx_mount_patterns_mm":null}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-09-07T22:12:03.289699+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('facfb525-a5df-46d1-87f1-0d19d1b86aba', (select id from public.component_categories where slug = 'motor'), 'Emax', 'ECOIII 2207 2400KV', 'emax-ecoiii-2207-2400kv', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Scb991835361a4d8aa7c2cb83c8875b4bx.jpg', '{"kv":2400,"stator_width_mm":22,"mount_pattern_mm":"16x16","stator_height_mm":7,"max_battery_cells":6,"min_battery_cells":3,"shaft_diameter_mm":4,"motor_weight_grams":31.5,"propeller_mount_type":"standard-shaft"}'::jsonb, '2026-09-12T20:35:13.881212+00:00', '2026-09-12T20:35:13.881212+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('fc19e3c8-8558-4ddc-8d73-498b21d1ebcf', (select id from public.component_categories where slug = 'video-antenna'), 'RushFPV', 'Cherry II MMCX', 'rushfpv-cherry-2-mmcx', null, 'https://rushfpv.net/cdn/shop/products/3_fbc5195e-3c4d-4b03-a29a-cd818d6cccd2_1200x1200.jpg', '{"vswr":1.3,"gain_dbi":1.8,"antenna_type":"monopole","polarization":"LHCP/RHCP","connector_type":"MMCX","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":85,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-09-19T12:28:12.305335+00:00', '2026-09-19T17:27:26.865252+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('fd877f25-0871-4458-b9f7-2ee4bf799e5a', (select id from public.component_categories where slug = 'video-antenna'), 'Lumenier', 'AXII Patch 5.8GHz RHCP', 'lumenier-axii-patch-rhcp', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sc726473ce919419f9ac83f92ec374d0c2.jpg', '{"vswr":null,"gain_dbi":8.4,"antenna_type":"patch","polarization":"RHCP","connector_type":"SMA","frequency_band":"5.8GHz","impedance_ohms":null,"mounting_style":null,"cable_length_mm":null,"antenna_length_mm":35,"weather_resistant":null,"antenna_weight_grams":null,"max_input_power_watts":null}'::jsonb, '2026-09-12T22:03:17.542033+00:00', '2026-09-12T22:03:17.542033+00:00', null, 'active', null, false)
on conflict (id) do nothing;
insert into public.components (id, category_id, brand, model, slug, description, image_url, specifications, created_at, updated_at, price_cents, catalog_status, withdrawn_at, is_fixture)
values ('ff272651-3926-45b6-a0b7-bf297355a190', (select id from public.component_categories where slug = 'gps-module'), 'UWY', 'BN-880Q GPS+GLONASS', 'uwy-bn-880q-gps-glonass', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sbbf7a12317bd48b583137f37531b0c06o.jpg', '{"module_type":"GPS + GLONASS double antenne","antenna_type":null,"fc_connection":"UART (TTL)","update_rate_hz":null,"gps_weight_grams":null,"compass_supported":false,"uart_count_required":1,"hot_start_time_seconds":null,"cold_start_time_seconds":null,"max_input_voltage_volts":null,"min_input_voltage_volts":null,"position_accuracy_meters":null,"supported_constellations":"GPS, GLONASS"}'::jsonb, '2026-08-21T14:01:28.123+00:00', '2026-08-21T14:01:28.123+00:00', null, 'active', null, false)
on conflict (id) do nothing;

insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('2b40ceac-9df0-4299-b850-f7295c8014ea', 'fc-esc-stack', 'two-board-stack', 'SpeedyBee', 'F405 Mini BLS 35A 20x20 Stack', 'speedybee-f405-mini-20x20-stack', null, null, '20x20', 'connexion directe intégrée (pin-header, sans câblage)', null, 16.8, 'active', null, '2026-08-20T20:13:28.548823+00:00', '2026-08-20T20:13:28.548823+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('874dd313-8b3d-492f-87dd-d7aafac9a3d3', 'fc-esc-stack', 'two-board-stack', 'GEPRC', 'TAKER F405 BLS 50A', 'geprc-taker-f405-bls-50a-stack', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S729ceb9d82dc4b4b8885be1f3608949f7.jpg', '30.5x30.5', 'board-to-board', null, 21.4, 'active', null, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('b1b2c3d4-0002-4a11-9002-000000000001', 'fc-esc-stack', 'two-board-stack', 'iFlight', 'Blitz F7 Stack (E55)', 'iflight-blitz-f7-stack-e55', null, null, '30.5x30.5', 'board-to-board', null, 23.1, 'active', null, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('bdd41502-68c9-4635-999e-635739bd8f56', 'fc-esc-stack', 'two-board-stack', 'T-Motor', 'Velox F7 V45A Stack', 't-motor-velox-f7-v45a-stack', null, null, '30x30', 'board-to-board', null, 27.5, 'active', null, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('c7b54a11-7a08-482f-9b42-dad3e2aa6ea5', 'fc-esc-stack', 'two-board-stack', 'SoloGood', 'F722 60A Stack', 'sologood-f722-60a-stack', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S300be900be2643479dfbcbc16f3e767eE.jpg', '30.5x30.5', 'board-to-board', null, 23, 'active', null, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('c972e74b-d9db-433f-ae66-b67ad36cf68f', 'fc-esc-stack', 'two-board-stack', 'Diatone', 'Mamba MK4 F722 APP 55A', 'diatone-mamba-mk4-f722-app-55a', null, 'https://ae-pic-a1.aliexpress-media.com/kf/Sd5aed47d184040a781967f8318054519B.jpg', '30x30', 'board-to-board', null, 22, 'active', null, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('ef3255dc-6932-4d12-bc41-f82cf7b59ccd', 'fc-esc-stack', 'two-board-stack', 'SpeedyBee', 'F7 V3 BL32 50A Stack', 'speedybee-f7-v3-bl32-50a-stack', null, null, '30.5x30.5', 'board-to-board', null, 28.2, 'active', null, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('efb3201d-a9df-465d-ac53-08e808c24b37', 'fc-esc-stack', 'two-board-stack', 'SoloGood', 'F405 55A Stack', 'sologood-f405-55a-stack', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S1007f793046b4ce894616463820a747aN.jpg', '30.5x30.5', 'board-to-board', null, 20, 'active', null, '2026-08-06T17:00:51.952923+00:00', '2026-08-06T17:00:51.952923+00:00', false)
on conflict (id) do nothing;
insert into public.component_bundles (id, bundle_type, integration_mode, brand, model, slug, description, image_url, mount_pattern_mm, fc_esc_connection, stack_height_mm, total_weight_grams, catalog_status, withdrawn_at, created_at, updated_at, is_fixture)
values ('f43e4a9c-b461-4be0-b497-8c1a7a45a30d', 'fc-esc-stack', 'two-board-stack', 'SpeedyBee', 'F405 V4 BLS 55A', 'speedybee-f405-v4-bls-55a-stack', null, 'https://ae-pic-a1.aliexpress-media.com/kf/S2510d629095649e5a2df9afb0d27a8d5B.jpg', '30.5x30.5', 'board-to-board', null, 34, 'active', null, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00', false)
on conflict (id) do nothing;

insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('2b40ceac-9df0-4299-b850-f7295c8014ea', 'esc', '{"esc_type":"4-en-1","firmware":"BLHeli_S (J-H-40)","esc_weight_grams":7.2,"mount_pattern_mm":"20x20","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":45,"motor_output_count":4,"power_connector_type":"Non communiqué par le fabricant","continuous_current_amps":35}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-08-20T20:13:28.548823+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('2b40ceac-9df0-4299-b850-f7295c8014ea', 'flight-controller', '{"mcu":"F405","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight (SPEEDYBEEF405MINI)","uart_count":6,"has_barometer":true,"controller_type":"F405","fc_weight_grams":9.6,"mount_pattern_mm":"20x20","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":8}'::jsonb, '2026-08-20T20:13:28.548823+00:00', '2026-08-20T20:13:28.548823+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('874dd313-8b3d-492f-87dd-d7aafac9a3d3', 'esc', '{"esc_type":"4-en-1","firmware":"BLHeli_S","esc_weight_grams":13.7,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":55,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":50}'::jsonb, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('874dd313-8b3d-492f-87dd-d7aafac9a3d3', 'flight-controller', '{"mcu":"F405","gyro":"ICM42688-P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":false,"controller_type":"Standalone FC","fc_weight_grams":7.7,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('b1b2c3d4-0002-4a11-9002-000000000001', 'esc', '{"esc_type":"BLITZ E55","firmware":"BLHeli_32","esc_weight_grams":15.3,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":2,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":55}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('b1b2c3d4-0002-4a11-9002-000000000001', 'flight-controller', '{"mcu":"STM32F722","gyro":"ICM42688","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"BLITZ F7","fc_weight_grams":7.8,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-09-13T10:29:27.439211+00:00', '2026-09-13T10:29:27.439211+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('bdd41502-68c9-4635-999e-635739bd8f56', 'esc', '{"esc_type":"V45A V2","firmware":"BLHeli_32","esc_weight_grams":20,"mount_pattern_mm":"30x30","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":55,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":45}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('bdd41502-68c9-4635-999e-635739bd8f56', 'flight-controller', '{"mcu":"STM32F722","gyro":"MPU6000","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":false,"controller_type":"Velox F7","fc_weight_grams":7.5,"mount_pattern_mm":"30x30","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('c7b54a11-7a08-482f-9b42-dad3e2aa6ea5', 'esc', '{"esc_type":"4-in-1","firmware":"BLHeli_S","esc_weight_grams":14.9,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":60}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('c7b54a11-7a08-482f-9b42-dad3e2aa6ea5', 'flight-controller', '{"mcu":"STM32F722","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"SoloGood F722","fc_weight_grams":8.1,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('c972e74b-d9db-433f-ae66-b67ad36cf68f', 'esc', '{"esc_type":"4-in-1","firmware":"BLHeli_32","esc_weight_grams":14,"mount_pattern_mm":"30x30","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":55}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('c972e74b-d9db-433f-ae66-b67ad36cf68f', 'flight-controller', '{"mcu":"STM32F722","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"Mamba MK4 F722 APP","fc_weight_grams":8,"mount_pattern_mm":"30x30","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":16}'::jsonb, '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('ef3255dc-6932-4d12-bc41-f82cf7b59ccd', 'esc', '{"esc_type":"BL32 50A","firmware":"BLHeli_32","esc_weight_grams":19.2,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":55,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":50}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('ef3255dc-6932-4d12-bc41-f82cf7b59ccd', 'flight-controller', '{"mcu":"STM32F722","gyro":"BMI270","has_osd":true,"firmware":"Betaflight","uart_count":4,"has_barometer":true,"controller_type":"F7 V3","fc_weight_grams":9,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-09-12T21:24:22.370411+00:00', '2026-09-12T21:24:22.370411+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('efb3201d-a9df-465d-ac53-08e808c24b37', 'esc', '{"esc_type":"4-en-1","firmware":"BLHeli_S","esc_weight_grams":14,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":2,"burst_current_amps":65,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":55}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-06T17:00:51.952923+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('efb3201d-a9df-465d-ac53-08e808c24b37', 'flight-controller', '{"mcu":"F405","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":false,"controller_type":"Standalone FC","fc_weight_grams":6,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":2,"motor_output_count":4,"blackbox_storage_mb":8}'::jsonb, '2026-08-06T17:00:51.952923+00:00', '2026-08-06T17:00:51.952923+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('f43e4a9c-b461-4be0-b497-8c1a7a45a30d', 'esc', '{"esc_type":"4-en-1","firmware":"BLHeli_S","esc_weight_grams":23.5,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"burst_current_amps":70,"motor_output_count":4,"power_connector_type":"XT60","continuous_current_amps":55}'::jsonb, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00')
on conflict (bundle_id, role) do nothing;
insert into public.component_bundle_items (bundle_id, role, specifications, created_at, updated_at)
values ('f43e4a9c-b461-4be0-b497-8c1a7a45a30d', 'flight-controller', '{"mcu":"F405","gyro":"ICM42688P","has_osd":true,"firmware":"Betaflight","uart_count":6,"has_barometer":true,"controller_type":"Standalone FC","fc_weight_grams":10.5,"mount_pattern_mm":"30.5x30.5","max_battery_cells":6,"min_battery_cells":3,"motor_output_count":4,"blackbox_storage_mb":null}'::jsonb, '2026-08-07T18:11:23.88837+00:00', '2026-08-07T18:11:23.88837+00:00')
on conflict (bundle_id, role) do nothing;

insert into public.component_slug_aliases (id, component_id, alias_slug, reason, created_at)
values ('6b5a627e-3e80-4737-96dc-7db646586e25', 'e402d7ff-f60a-4d00-acaf-8f3469b97662', 'geprc-mark5-o4-air-unit-pro-dc-wide-x-arm', 'Ancien slug canonique conservé comme alias lors de la republication après réinitialisation de la base locale (config. commerciale wide-x, historique pré-reset).', '2026-08-06T17:00:51.952923+00:00')
on conflict (id) do nothing;

insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('00f2d47c-733e-488c-8567-a6457cbb1d3b', 'f3f22afb-b3a8-4868-bc00-40a5de4eb402', 'aliexpress', '1005008543618127', 'listing', null, 'FR', 'unknown', '24.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_x1c64bc0', '2026-09-23T09:42:26.556121+00:00', '2026-08-13T18:11:44.800563+00:00', '2026-08-13T18:11:44.800563+00:00', '2026-09-23T09:42:26.556121+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('016f89e8-5eb7-4428-b85e-5e8a1556a715', '70c64e1d-6258-4ad9-8cab-2c842564f21a', 'aliexpress', '1005012334041600', 'listing', null, 'FR', 'unavailable', '77.99', 'EUR', 'https://fr.aliexpress.com/item/1005012334041600.html?pdp_npi=6%40dis%21EUR%2187.69%2183.39%21%21%21667.88%21635.11%21%402151fce817860592393083494e0eda%2112000058130316181%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xd4b86fb', '2026-08-20T05:24:16.753386+00:00', '2026-08-06T23:36:53.523+00:00', '2026-08-07T18:12:04.564673+00:00', '2026-09-27T10:20:22.766803+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('046228e2-98af-4684-9c68-72c8e5a0d1c1', 'b61a74b9-9352-449c-b5bd-b1670f93383f', 'aliexpress', '1005010236373326', 'listing', null, 'FR', 'unknown', '20.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_xf0e8e2f', '2026-09-25T09:59:11.5553+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-25T09:59:11.5553+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('066893ce-ae04-4983-916e-b5065751acfe', '1380cdb8-e7dd-4cda-bf3c-ede6071d948f', 'aliexpress', '1005007635140899', 'listing', null, 'FR', 'unknown', '19.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_x6ef028e', '2026-09-25T09:59:21.546138+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-25T09:59:21.546138+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('09502347-e4f4-4f39-b980-7c16bb03d593', '6520566f-f40f-4a64-b0fb-873fca5a0848', 'aliexpress', '1005003554979008', 'listing', null, 'FR', 'unknown', '9.29', 'EUR', 'https://fr.aliexpress.com/item/1005003554979008.html?pdp_npi=6%40dis%21EUR%219.05%219.03%21%21%2110.26%2110.25%21%402140d36117892470212623271e0f30%2112000026267890865%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x1d3065f', '2026-09-26T09:40:16.849359+00:00', '2026-09-12T21:05:16.516+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-26T09:40:16.849359+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0a0278e3-db22-4f1a-8230-61c7c3984efd', 'f3a962a7-94d8-4b08-8ccf-0717effac2c1', 'aliexpress', '1005012869599386', 'listing', null, 'FR', 'unknown', '48.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x2a80b07', '2026-09-24T09:43:02.110312+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:43:02.110312+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0b8d2c8d-c90d-4d1d-86a6-dd44b91c8856', '506ee797-d1d1-4102-9036-a28630f31bdc', 'aliexpress', '1005010245655690', 'listing', null, 'FR', 'unknown', '18.49', 'EUR', 'https://fr.aliexpress.com/item/1005010245655690.html?pdp_npi=6%40dis%21EUR%2117.99%2117.99%21%21%21137.57%21137.56%21%4021013cc617880148514045651e0ef3%2112000051666207043%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xc18257c', '2026-09-24T09:39:39.485711+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-24T09:39:39.485711+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0bf74be0-30b2-485a-a818-4aec75a4c900', '121df44d-a387-4efd-bf90-2a59b6c818f7', 'aliexpress', '1005012831961883', 'listing', null, 'FR', 'unknown', '13.19', 'EUR', 'https://fr.aliexpress.com/item/1005012831961883.html?pdp_npi=6%40dis%21EUR%2114.32%2112.89%21%21%21108.73%2197.87%21%40210152bd17861433871744667e100d%2112000059455853449%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x03a82e3', '2026-09-24T09:40:00.715505+00:00', '2026-08-07T23:06:42.985+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-24T09:40:00.715505+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0c325ba0-23c4-4da6-93ad-2b2a89e00413', '5eb355d6-2e86-41d2-8d79-3ae14d2eea18', 'aliexpress', '1005012485601151', 'listing', null, 'FR', 'unknown', '107.69', 'EUR', 'https://fr.aliexpress.com/item/1005012485601151.html?pdp_npi=6%40dis%21EUR%21162.14%21105.39%21%21%211236.77%21803.89%21%400b8ded7b17887094724728540e121f%2112000058532478967%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xf3daa75', '2026-09-24T09:40:58.920169+00:00', '2026-09-06T19:50:32.973+00:00', '2026-09-06T19:50:32.973+00:00', '2026-09-24T09:40:58.920169+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0dbce5bd-7956-4e62-b52d-63528b88fd28', 'f1490395-e42f-466f-9e97-128ec5213b50', 'aliexpress', '1005011707744545', 'listing', null, 'FR', 'unknown', '22.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_xa8c5ec1', '2026-09-23T09:43:05.854312+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-23T09:43:05.854312+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0e36e728-4ac4-42c4-9688-851898aa6988', 'f21e53dc-2833-4df9-ab72-d4ba9f6dad24', 'aliexpress', '1005012039698372', 'listing', null, 'FR', 'unknown', '17.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x0417d99', '2026-09-25T09:57:28.254169+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-25T09:57:28.254169+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0f3770df-49ba-4599-b6e1-6bdc570c4005', 'a1b2c3d4-0001-4a11-9001-000000000006', 'aliexpress', '1005012759264110', 'listing', null, 'FR', 'unknown', '91.99', 'EUR', 'https://fr.aliexpress.com/item/1005012759264110.html?pdp_npi=6%40dis%21EUR%21237.87%2190.39%21%21%211810.27%21687.90%21%402141149b17892866950815300e11e4%2112000059279814123%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x887822d', '2026-09-24T09:40:19.316716+00:00', '2026-09-13T08:26:43.599+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-24T09:40:19.316716+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('0fa19f77-2561-4e01-801b-42a92b0de281', 'c10c9040-7ff3-4f1a-bea9-8e55c5fea6f9', 'aliexpress', '1005003491303505', 'listing', null, 'FR', 'unknown', '16.59', 'EUR', 'https://fr.aliexpress.com/item/1005003491303505.html?pdp_npi=6%40dis%21EUR%2117.25%2116.39%21%21%2119.42%2118.45%21%4021013cc017861143515332264e0fe8%2112000026034001447%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xd54f2a1', '2026-09-24T09:41:28.861667+00:00', '2026-08-07T14:55:00.8+00:00', '2026-08-07T18:11:44.026387+00:00', '2026-09-24T09:41:28.861667+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('127dec6b-dc1d-4204-96d8-89274e26a0ad', 'dfb945ad-d1e9-418e-84df-f7bee9a6fb3c', 'aliexpress', '1005012196313542', 'listing', null, 'FR', 'unknown', '46.99', 'EUR', 'https://fr.aliexpress.com/item/1005012196313542.html?pdp_npi=6%40dis%21EUR%2192.29%2147.99%21%21%21702.36%21365.22%21%402140f88817863491132241164e10e3%2112000057751234075%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x3bc2963', '2026-09-23T09:40:43.715886+00:00', '2026-08-10T08:30:16.724+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-23T09:40:43.715886+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('12a13d8f-933c-4ee9-bfe9-0e0b6669c6ff', '90d73593-3e23-4e1b-8d56-1cea57271e0c', 'aliexpress', '1005012873165092', 'listing', null, 'FR', 'unknown', '14.39', 'EUR', 'https://fr.aliexpress.com/item/1005012873165092.html?pdp_npi=6%40dis%21EUR%2124.15%2114.49%21%21%21184.63%21110.78%21%4021013cc017880142743967835e106c%2112000059624882485%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x505067a', '2026-09-12T08:59:36.697174+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-27T10:21:12.660847+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('12cf70bb-6586-4916-bbd8-77c5ea7e2a17', '502bd039-c3cf-45aa-9408-58c94dc20982', 'aliexpress', '4001203900722', 'listing', null, 'FR', 'unknown', '20.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x1e3c18a', '2026-09-24T09:40:42.420406+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:40:42.420406+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('13fb5328-ed07-4417-89f7-099589888e25', 'abc2fae9-b801-4206-8628-1fe2e9f4c4db', 'aliexpress', '1005010434816428', 'listing', null, 'FR', 'unknown', '53.99', 'EUR', 'https://fr.aliexpress.com/item/1005010434816428.html?pdp_npi=6%40dis%21EUR%2152.99%2152.99%21%21%21402.35%21402.35%21%4021013cc017861434231833780e102a%2112000052394960458%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xa791736', '2026-09-24T09:40:31.154947+00:00', '2026-08-07T23:10:41.534+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-24T09:40:31.154947+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('160f34b5-882a-4abb-81e7-34d845544127', 'a1b2c3d4-0001-4a11-9001-000000000002', 'aliexpress', '1005012589442061', 'listing', null, 'FR', 'unknown', '19.49', 'EUR', 'https://fr.aliexpress.com/item/1005012589442061.html?pdp_npi=6%40dis%21EUR%2120.66%2118.59%21%21%21157.23%21141.48%21%402140d36217892864983496827e0f70%2112000058756837462%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x7d4239a', '2026-09-23T09:42:00.439948+00:00', '2026-09-13T08:08:35.117+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-23T09:42:00.439948+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('168cc1da-bc8f-4cac-9b0f-76b52905c806', '641c65d3-ffa7-4bb7-a8fb-7d1c11dd25b9', 'aliexpress', '1005007174743672', 'listing', null, 'FR', 'unknown', '41.79', 'EUR', 'https://fr.aliexpress.com/item/1005007174743672.html?pdp_npi=6%40dis%21EUR%2140.73%2138.39%21%21%2146.27%2143.61%21%402140d36117887096545522955e0cbe%2112000039702987398%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x0c6652f', '2026-09-24T09:40:15.50032+00:00', '2026-09-06T19:49:06.232+00:00', '2026-09-06T19:49:06.232+00:00', '2026-09-24T09:40:15.50032+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('17c878eb-376d-413b-b0f8-ae9c35dfdf80', 'e402d7ff-f60a-4d00-acaf-8f3469b97662', 'aliexpress', '1005010684532653', 'listing', null, 'FR', 'unavailable', '63.39', 'EUR', 'https://fr.aliexpress.com/item/1005010684532653.html?pdp_npi=6%40dis%21EUR%2174.58%2163.39%21%21%21568.01%21482.79%21%402141149b17860235058173470e0ebd%2112000053185116283%21affd%21%21%21%211%210%21', null, '2026-08-12T20:39:20.49579+00:00', '2026-08-06T13:49:37.793+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-27T10:19:59.323006+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('180a5518-24be-483c-8edb-904d66857334', 'd8122437-0e46-4aae-9d40-c5f206cc40c2', 'aliexpress', '1005010626133291', 'listing', null, 'FR', 'unknown', '55.99', 'EUR', 'https://fr.aliexpress.com/item/1005010626133291.html?pdp_npi=6%40dis%21EUR%2154.99%2154.99%21%21%21417.54%21417.54%21%402101611117861434112551708e1008%2112000053014771289%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe073739', '2026-09-23T09:43:20.432777+00:00', '2026-08-07T23:09:30.859+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-23T09:43:20.432777+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('18a0ac02-db7d-4c35-99e5-bd9e355767ce', 'e67b99e5-a7af-4292-95ae-80fd6d33d32c', 'aliexpress', '1005012650055755', 'listing', null, 'FR', 'unavailable', '34.59', 'EUR', 'https://fr.aliexpress.com/item/1005012650055755.html?pdp_npi=6%40dis%21EUR%2137.19%2137.19%21%21%21282.38%21282.38%21%402140f89017863102161748490e1166%2112000058946141860%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4ae0ccd', '2026-09-17T09:48:24.528775+00:00', '2026-08-10T07:37:02.299+00:00', '2026-08-10T07:37:02.299+00:00', '2026-09-26T09:40:50.755286+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('19cc2041-3bf0-406a-ad44-14681732b3e5', '5c7195c0-d9a1-4f2f-b842-b671bb7752a8', 'aliexpress', '1005004709433993', 'listing', null, 'FR', 'unavailable', '29.39', 'EUR', 'https://fr.aliexpress.com/item/1005004709433993.html?pdp_npi=6%40dis%21EUR%2136.74%2129.39%21%21%2141.74%2133.39%21%402140f89017887259884907754e104c%2112000030184758659%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x0648bac', '2026-09-06T20:19:49.382+00:00', '2026-09-06T20:23:01.247+00:00', '2026-09-06T20:23:01.247+00:00', '2026-09-27T10:20:34.94457+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('1a99e585-9ea6-4d6d-a78e-2b41e858b50c', '568df743-d675-4481-b000-807b0a3b7ba1', 'aliexpress', '1005006114343359', 'listing', null, 'FR', 'unknown', '16.49', 'EUR', null, 'https://s.click.aliexpress.com/e/_x74d5da3', '2026-09-26T09:40:24.568668+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-26T09:40:24.568668+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('1cff6740-eb80-4817-9873-ae6e87a807b0', 'af917ce8-9a4a-46c7-961e-92b6666ad3ea', 'aliexpress', '1005010484631510', 'listing', null, 'FR', 'unknown', '105.99', 'EUR', 'https://fr.aliexpress.com/item/1005010484631510.html?pdp_npi=6%40dis%21EUR%21102.99%21102.99%21%21%21790.41%21790.41%21%402140d33617873308853703543e0db0%2112000052561550591%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2dd41e8', '2026-09-24T09:42:38.031488+00:00', '2026-08-21T16:49:58.278+00:00', '2026-08-21T16:49:58.278+00:00', '2026-09-24T09:42:38.031488+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('1d3796f4-2aa2-48da-81a8-9a4e83ccfade', 'f3a962a7-94d8-4b08-8ccf-0717effac2c1', 'aliexpress', '1005011933580807', 'listing', null, 'FR', 'unknown', '46.19', 'EUR', 'https://fr.aliexpress.com/item/1005011933580807.html?pdp_npi=6%40dis%21EUR%2146.99%2146.99%21%21%2152.89%2152.89%21%40210152bd17861434364506602e0f7c%2112000057068904301%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x701d6bd', '2026-09-24T09:42:57.985873+00:00', '2026-08-07T23:11:49.395+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-24T09:42:57.985873+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('1e57d6b0-dcf4-4e9b-89a9-c182b6a9cc73', '76133d1c-da86-443d-b51d-eaaaf3f8b0bc', 'aliexpress', '1005008615529307', 'listing', null, 'FR', 'unknown', '76.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x222eb9b', '2026-09-24T09:41:59.223104+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:41:59.223104+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('1f6d3045-6792-4fc2-bfdf-d73a0f7d7275', 'e766865c-ae25-4d54-a409-a893b43c74b8', 'aliexpress', '1005010206626582', 'listing', null, 'FR', 'unknown', '93.69', 'EUR', 'https://fr.aliexpress.com/item/1005010206626582.html?pdp_npi=6%40dis%21EUR%2192.06%2183.39%21%21%21104.10%2194.30%21%4021013cc617871765556657325e0eb2%2112000051518655823%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x548b089', '2026-09-25T09:58:45.119895+00:00', '2026-08-19T22:03:35.34+00:00', '2026-08-20T20:50:17.439555+00:00', '2026-09-25T09:58:45.119895+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('26d8d72d-3947-4f07-a673-29c13e7f2f25', 'ff272651-3926-45b6-a0b7-bf297355a190', 'aliexpress', '1005011866570780', 'listing', null, 'FR', 'unavailable', '17.19', 'EUR', 'https://fr.aliexpress.com/item/1005011866570780.html?pdp_npi=6%40dis%21EUR%2117.19%2117.19%21%21%21131.93%21131.93%21%402140da8b17873208102766951e10e4%2112000056828436388%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb537add', '2026-08-21T14:00:11.194+00:00', '2026-08-21T14:01:28.123+00:00', '2026-08-21T14:01:28.123+00:00', '2026-09-27T10:21:27.655449+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2838bf4d-758b-45bd-b958-6836cf311291', '6dcb9e97-41e4-4ac0-b8ed-e118a8d02f75', 'aliexpress', '1005012599114844', 'listing', null, 'FR', 'unknown', '16.59', 'EUR', 'https://fr.aliexpress.com/item/1005012599114844.html?pdp_npi=6%40dis%21EUR%2115.72%2114.19%21%21%21120.62%21108.90%21%4021013cc017873202686245976e0ee8%2112000058777701228%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xcaff7c0', '2026-09-24T09:42:29.519028+00:00', '2026-08-21T13:55:09.393+00:00', '2026-08-21T13:55:09.393+00:00', '2026-09-24T09:42:29.519028+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2885bac3-56dd-4c29-a667-8d6c11bbd1c0', '1c62c43b-25ca-4f2a-9774-308945239966', 'aliexpress', '1005012212119435', 'listing', null, 'FR', 'unknown', '94.69', 'EUR', 'https://fr.aliexpress.com/item/1005012212119435.html?pdp_npi=6%40dis%21EUR%21233.47%2193.39%21%21%211776.79%21710.73%21%402140d36217892437117404330e0d5a%2112000057769177740%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x5ca5093', '2026-09-22T09:38:10.584076+00:00', '2026-09-12T20:19:19.241+00:00', '2026-09-12T20:35:13.881212+00:00', '2026-09-27T10:21:21.046857+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2889f651-ef09-45dc-b607-6b6e93cbbaea', '0a0088c4-b42d-4ef0-843d-f9f919667ca0', 'aliexpress', '1005012301795272', 'listing', null, 'FR', 'unavailable', '29.59', 'EUR', 'https://fr.aliexpress.com/item/1005012301795272.html?pdp_npi=6%40dis%21EUR%2136.99%2129.59%21%21%21281.51%21225.19%21%402140d33617863490880381215e0f3c%2112000058009879415%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x8833325', '2026-08-10T08:04:49.079+00:00', '2026-08-10T08:22:09.692+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-26T09:41:06.793881+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('28cdcc10-5f30-4f29-8ef1-48a090b280d9', '76133d1c-da86-443d-b51d-eaaaf3f8b0bc', 'aliexpress', '1005010161096008', 'listing', null, 'FR', 'unknown', '41.79', 'EUR', null, 'https://s.click.aliexpress.com/e/_x138fb91', '2026-09-22T09:37:11.793132+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-22T09:37:11.793132+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2a6a0262-21ae-4958-8aa2-003676d7ef64', '62a82a4d-7f36-48f0-a5bd-559bc97ccb83', 'aliexpress', '1005012429414170', 'listing', null, 'FR', 'unknown', '22.19', 'EUR', 'https://fr.aliexpress.com/item/1005012429414170.html?pdp_npi=6%40dis%21EUR%2136.05%2121.99%21%21%21275.61%21168.12%21%402151fd2c17880131013108923e0f6c%2112000058444426158%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x1d23d9c', '2026-09-21T10:22:05.908856+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-27T10:20:28.552651+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2cae3f7f-eed8-4ca9-bb0f-6e1ea6c568ff', '4c4eccc8-c033-42f1-893d-64184d960d64', 'aliexpress', '1005011720046521', 'listing', null, 'FR', 'unknown', '45.39', 'EUR', 'https://fr.aliexpress.com/item/1005011720046521.html?pdp_npi=6%40dis%21EUR%2144.39%2144.39%21%21%2150.35%2150.35%21%402140f89017892463045111810e108e%2112000056344799043%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xa69c5e3', '2026-09-24T09:41:39.074275+00:00', '2026-09-12T20:57:37.206+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-24T09:41:39.074275+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2ce209c7-9711-44ed-b42e-f510ced5f739', 'cf8c394a-e777-480c-a50b-81b1a4038484', 'aliexpress', '1005012831084550', 'listing', null, 'FR', 'unavailable', '25.99', 'EUR', 'https://fr.aliexpress.com/item/1005012831084550.html?pdp_npi=6%40dis%21EUR%2146.64%2116.79%21%21%21357.94%21128.85%21%402151fd2c17873206680633630e0d7d%2112000059436227625%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2388ca9', '2026-09-22T09:35:30.887663+00:00', '2026-08-21T13:59:08.435+00:00', '2026-08-21T13:59:08.435+00:00', '2026-09-27T10:19:13.748264+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('2ff166c6-1aea-450d-9368-4a41e5dc18d3', '709c9fc0-3987-4a82-9c09-91f0cc25f56b', 'aliexpress', '1005009444293664', 'listing', null, 'FR', 'unknown', '31.99', 'EUR', 'https://fr.aliexpress.com/item/1005009444293664.html?pdp_npi=6%40dis%21EUR%2154.70%2128.99%21%21%2162.14%2132.93%21%402151fd2c17887248192918746e1410%2112000049119914120%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xbaba7e1', '2026-09-25T09:57:51.525651+00:00', '2026-09-06T20:12:52.261+00:00', '2026-09-06T20:12:52.261+00:00', '2026-09-25T09:57:51.525651+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('310ec3fd-764a-47ea-98f3-54520e3e7ef8', 'e806c20a-25f9-4fef-aed6-ab55beb35068', 'aliexpress', '1005012806407913', 'listing', null, 'FR', 'unknown', '124.39', 'EUR', 'https://fr.aliexpress.com/item/1005012806407913.html?pdp_npi=6%40dis%21EUR%21121.99%21121.99%21%21%21928.39%21928.39%21%4021013cc017892437193486883e0cd3%2112000059439268335%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xf71f44b', '2026-09-24T09:41:48.096447+00:00', '2026-09-12T20:20:18.783+00:00', '2026-09-12T20:35:13.881212+00:00', '2026-09-24T09:41:48.096447+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('31a0e1ff-b72f-49b4-a0d8-d4cfe3194ae6', '7b07a441-cfc8-4ca2-8976-f47f234e752d', 'aliexpress', '1005006812153391', 'listing', null, 'FR', 'unknown', '49.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x690c0d2', '2026-09-21T10:23:11.289751+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-21T10:23:11.289751+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('32721588-4554-41eb-9c62-0b418efafedb', '76f0c354-9db4-4d3a-9ad5-98e8642900fe', 'aliexpress', '1005009185800076', 'listing', null, 'FR', 'unknown', '38.99', 'EUR', 'https://fr.aliexpress.com/item/1005009185800076.html?pdp_npi=6%40dis%21EUR%2189.15%2142.79%21%21%21683.14%21327.89%21%402151fd2c17872076521061091e0cd7%2112000048230156711%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4642c47', '2026-09-25T09:59:37.580733+00:00', '2026-08-20T16:52:29.988+00:00', '2026-08-20T21:20:48.053807+00:00', '2026-09-25T09:59:37.580733+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('342344b6-016b-4cbd-b259-bd5e1fa1eda4', '3ef09382-1476-4df8-b461-adb92ee9b479', 'aliexpress', '1005012586355254', 'listing', null, 'FR', 'unknown', '117.69', 'EUR', 'https://fr.aliexpress.com/item/1005012586355254.html?pdp_npi=6%40dis%21EUR%21115.39%21115.39%21%21%21878.16%21878.16%21%402140f89017863531701216829e0d66%2112000058761243652%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x982d03d', '2026-09-24T09:41:52.901325+00:00', '2026-08-11T12:19:32.07+00:00', '2026-08-11T12:19:32.07+00:00', '2026-09-24T09:41:52.901325+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('35d711c1-c634-4da8-a2c1-b89ff21877e4', 'a9c23d90-5302-472f-9499-25a0d1d02917', 'aliexpress', '1005006108141749', 'listing', null, 'FR', 'unknown', '41.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x4a61369', '2026-09-24T09:42:43.890406+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-24T09:42:43.890406+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('370b1447-dbbf-4942-80f1-8c56526edb42', 'e865114e-d95e-45ea-b6a9-5928ca6f78e2', 'aliexpress', '1005012444448558', 'listing', null, 'FR', 'unknown', '48.39', 'EUR', 'https://fr.aliexpress.com/item/1005012444448558.html?pdp_npi=6%40dis%21EUR%2192.32%2143.39%21%21%21702.59%21330.22%21%402140f88817892496402358412e0f6e%2112000058657900465%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x67cf3c9', '2026-09-24T09:40:04.73417+00:00', '2026-09-12T21:47:56.185+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:40:04.73417+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('37bf5dfd-c6dc-4122-83aa-9a0fe79c29f5', 'a5a2284a-93ef-4e71-8dbb-5bae6577d11e', 'aliexpress', '1005012233341324', 'listing', null, 'FR', 'unknown', '63.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_xcff010e', '2026-09-22T09:37:40.714855+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-22T09:37:40.714855+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('38549791-29e5-4635-b789-372a2bd1b817', '095c5e25-eead-4f34-85a0-4870ee39262e', 'aliexpress', '1005010683839576', 'listing', null, 'FR', 'unknown', '34.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_xf661bd3', '2026-09-24T09:40:29.53205+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:40:29.53205+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('38bebe87-0969-4dd1-9b4e-ef5112c10ca5', 'eb54ce93-1807-48f3-bc10-d6e9da312a94', 'aliexpress', '1005011907952174', 'listing', null, 'FR', 'unknown', '4.19', 'EUR', 'https://fr.aliexpress.com/item/1005011907952174.html?pdp_npi=6%40dis%21EUR%217.90%213.79%21%21%2160.12%2128.84%21%4021013cc617892470254477157e0f17%2112000057063176520%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x47637a7', '2026-09-24T09:41:23.709317+00:00', '2026-09-12T21:06:04.207+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-24T09:41:23.709317+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('3a69962d-0332-4c20-a376-ce074e2a10d5', '7b07a441-cfc8-4ca2-8976-f47f234e752d', 'aliexpress', '1005012477568631', 'listing', null, 'FR', 'unknown', '30.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x6c546a0', '2026-09-17T09:49:59.606785+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-26T09:41:51.727889+00:00', 1)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('3d7e5007-cdd7-4189-baee-64ae778c53af', '45f575e5-56e5-45ad-b117-cc472de21d3c', 'aliexpress', '1005008743044210', 'listing', null, 'FR', 'unknown', '93.99', 'EUR', 'https://fr.aliexpress.com/item/1005008743044210.html?pdp_npi=6%40dis%21EUR%2192.39%2192.39%21%21%21104.27%21104.27%21%402140f88817860253949841798e0eb2%2112000046482843535%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x3950ed1', '2026-09-24T09:41:33.814964+00:00', '2026-08-21T12:28:11.776+00:00', '2026-08-21T12:28:11.776+00:00', '2026-09-24T09:41:33.814964+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('3ff9c0bd-9087-4a46-b2f8-6ea5e35d780b', 'a1b2c3d4-0001-4a11-9001-000000000004', 'aliexpress', '1005010528735203', 'listing', null, 'FR', 'unknown', '48.59', 'EUR', 'https://fr.aliexpress.com/item/1005010528735203.html?pdp_npi=6%40dis%21EUR%2147.79%2147.79%21%21%2154.20%2154.20%21%402140d33617892865464043362e0e5a%2112000052708313627%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4620411', '2026-09-24T09:41:05.175386+00:00', '2026-09-13T08:25:09.925+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-24T09:41:05.175386+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('42522347-920a-4ff9-9a96-c22791374140', '4a2aaf9e-747d-4708-a068-8b3103b0aba7', 'aliexpress', '1005009999883460', 'listing', null, 'FR', 'unavailable', '124.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_xe7e5c12', '2026-09-17T09:48:08.711117+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-26T09:40:40.478122+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('428d8d76-d271-4951-8941-dac259ac4cfc', 'a9c23d90-5302-472f-9499-25a0d1d02917', 'aliexpress', '1005010195268438', 'listing', null, 'FR', 'unknown', '89.39', 'EUR', 'https://fr.aliexpress.com/item/1005010195268438.html?pdp_npi=6%40dis%21EUR%2192.65%2188.99%21%21%21705.60%21677.76%21%402102f1cd17860342283512738e102c%2112000051482849376%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x6a2a6d2', '2026-09-11T09:19:13.538976+00:00', '2026-08-06T16:39:03.555+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-27T10:21:14.457129+00:00', 1)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('43c06757-3418-4dd5-9184-10062e47134e', 'e6975c88-0bf7-4fcf-878c-e28779510957', 'aliexpress', '1005008802880475', 'listing', null, 'FR', 'unknown', '6.99', 'EUR', 'https://fr.aliexpress.com/item/1005008802880475.html?pdp_npi=6%40dis%21EUR%2110.74%215.69%21%21%2112.20%216.46%21%402140da8b17887256244015386e12fb%2112000046725333884%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x5c9422e', '2026-09-18T09:20:20.658476+00:00', '2026-09-06T20:17:35.734+00:00', '2026-09-06T20:17:35.734+00:00', '2026-09-18T09:20:20.658476+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4473d3b7-496c-47b4-bb3b-629abe730c2b', 'e0fb7679-fc30-4b4f-bf38-0d4d42dbc853', 'aliexpress', '32857755645', 'listing', null, 'FR', 'unknown', '29.19', 'EUR', 'https://fr.aliexpress.com/item/32857755645.html?pdp_npi=6%40dis%21EUR%2128.59%2128.59%21%21%2132.43%2132.43%21%402140da8b17892494953576866e1170%2165705728374%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x953bb52', '2026-09-24T09:39:37.483913+00:00', '2026-09-12T21:54:10.252+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:39:37.483913+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('44c5e266-bb46-42ee-865f-fd325562b9e3', 'c693fbe9-d31d-4ee0-ae93-882f7721f331', 'aliexpress', '1005012865294323', 'listing', null, 'FR', 'unavailable', '1.85', 'EUR', 'https://fr.aliexpress.com/item/1005012865294323.html?pdp_npi=6%40dis%21EUR%211.86%211.86%21%21%2114.15%2114.15%21%402101611117864705180014340e0e3a%2112000059540575052%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x08991b1', '2026-08-21T05:26:03.899347+00:00', '2026-08-11T19:19:33.252+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-27T10:19:10.389321+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('45cc76f8-3cbd-434b-ae55-8d6a0576e2aa', 'e22d3b2a-2fd9-458b-943c-d38ff30936c5', 'aliexpress', '1005012848671119', 'listing', null, 'FR', 'unknown', '24.39', 'EUR', 'https://fr.aliexpress.com/item/1005012848671119.html?pdp_npi=6%40dis%21EUR%2126.66%2123.99%21%21%21202.43%21182.16%21%402141149b17863101841006879e0f42%2112000059546812311%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x18547d5', '2026-09-24T09:41:43.722349+00:00', '2026-08-09T21:22:15.554+00:00', '2026-08-09T21:22:15.554+00:00', '2026-09-24T09:41:43.722349+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('484c72f4-2ff4-4e14-b41f-2b7429609c62', 'a22b07b7-b4c6-489c-9e4d-ccb2d371302e', 'aliexpress', '1005012412099574', 'listing', null, 'FR', 'unknown', '8.39', 'EUR', 'https://fr.aliexpress.com/item/1005012412099574.html?pdp_npi=6%40dis%21EUR%2115.49%217.59%21%21%21117.88%2157.76%21%402141149b17892493573521912e1323%2112000058306131463%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x948cc51', '2026-09-23T09:41:58.742821+00:00', '2026-09-12T21:52:41.772+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-23T09:41:58.742821+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('48a6b251-4adb-4ec9-8ff0-93f05e5f7a7e', '50957029-8a77-497a-beb3-d2c02438f7fb', 'aliexpress', '1005009542931264', 'listing', null, 'FR', 'unknown', '45.79', 'EUR', 'https://fr.aliexpress.com/item/1005009542931264.html?pdp_npi=6%40dis%21EUR%2182.57%2144.59%21%21%2193.17%2150.31%21%402102f1cd17863491035052569e0e9c%2112000049418433484%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x407b262', '2026-09-24T09:42:50.040545+00:00', '2026-08-10T08:26:47.673+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-24T09:42:50.040545+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('499f9882-f2c6-4f7b-9fb9-15d3be98cf3b', '447d8cbc-d633-4933-8e3b-1427826a05c0', 'aliexpress', '1005011581690001', 'listing', null, 'FR', 'unknown', '48.59', 'EUR', 'https://fr.aliexpress.com/item/1005011581690001.html?pdp_npi=6%40dis%21EUR%2147.74%2138.19%21%21%21362.49%21289.98%21%402140d36217861436055273901e0fbc%2112000055976879042%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xbdf3d38', '2026-09-24T09:39:33.749823+00:00', '2026-08-07T23:13:15.354+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-24T09:39:33.749823+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('49c11194-de53-43e0-be63-bb87c7171d91', 'f1490395-e42f-466f-9e97-128ec5213b50', 'aliexpress', '1005012432529460', 'listing', null, 'FR', 'unavailable', '22.79', 'EUR', null, 'https://s.click.aliexpress.com/e/_xd5f3f40', '2026-08-16T07:56:11.837+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-27T10:20:51.446668+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4ac72e27-a019-440c-9aaf-f199d83e7bbe', 'c477dffb-4af3-45f1-ae50-c76481c3c3d4', 'aliexpress', '1005008886935089', 'listing', null, 'FR', 'unknown', '81.39', 'EUR', 'https://fr.aliexpress.com/item/1005008886935089.html?pdp_npi=6%40dis%21EUR%2179.91%2172.39%21%21%2190.36%2181.86%21%402140da8b17871754755197756e0e0e%2112000047084715598%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x604a6c1', '2026-09-25T09:59:35.511207+00:00', '2026-08-19T21:47:06.275+00:00', '2026-08-20T20:50:17.439555+00:00', '2026-09-25T09:59:35.511207+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4b1a2369-e794-4a63-8cc7-c1cc2937c1a1', '121df44d-a387-4efd-bf90-2a59b6c818f7', 'aliexpress', '1005007635569095', 'listing', null, 'FR', 'unknown', '19.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x896779c', '2026-09-22T09:35:33.756822+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-22T09:35:33.756822+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4c431dca-90fd-4c77-81ce-86f9a3189c93', '4a2aaf9e-747d-4708-a068-8b3103b0aba7', 'aliexpress', '1005009044389134', 'listing', null, 'FR', 'unknown', '124.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_x6757043', '2026-09-24T09:41:10.980973+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:41:10.980973+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4ce92a48-4ce0-4647-9118-4d36bec1a5a9', 'e4738a44-1e8e-4c2f-9cca-8f2ed4456d51', 'aliexpress', '1005009304166572', 'listing', null, 'FR', 'unknown', '19.89', 'EUR', 'https://fr.aliexpress.com/item/1005009304166572.html?pdp_npi=6%40dis%21EUR%2119.57%2117.89%21%21%21148.57%21135.83%21%402151fca717861310236948455e0de2%2112000048679611994%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xf8bdcb7', '2026-09-21T10:21:35.974424+00:00', '2026-08-07T19:32:01.823+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-26T09:40:30.878211+00:00', 1)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4d1a13c1-41b1-4d86-a1e5-4ae5545e6751', 'f4974f6a-dc45-49b2-b8d3-fe9107e65fba', 'aliexpress', '1005011667497984', 'listing', null, 'FR', 'unknown', '61.99', 'EUR', 'https://fr.aliexpress.com/item/1005011667497984.html?pdp_npi=6%40dis%21EUR%21118.49%2155.69%21%21%21903.81%21424.79%21%402140d36217871723716301050e0f94%2112000056192063604%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb216b1e', '2026-09-24T09:42:32.762103+00:00', '2026-08-19T21:35:19.75+00:00', '2026-08-20T20:50:17.439555+00:00', '2026-09-24T09:42:32.762103+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4eba59de-c2d3-4bef-8cc4-c686adecce68', 'd6ab74fa-dedc-4265-b9fa-72d1b89b8aad', 'aliexpress', '1005012633620756', 'listing', null, 'FR', 'unknown', '11.49', 'EUR', 'https://fr.aliexpress.com/item/1005012633620756.html?pdp_npi=6%40dis%21EUR%2111.05%2110.99%21%21%2112.47%2112.40%21%402140d33617863490984764449e0e55%2112000058911598055%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x32fca4d', '2026-09-24T09:42:15.546653+00:00', '2026-08-10T08:25:04.867+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-24T09:42:15.546653+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4f72bb7d-cb66-4321-93ae-868d07b6e94e', 'a1b2c3d4-0001-4a11-9001-000000000001', 'aliexpress', '1005012881862096', 'listing', null, 'FR', 'unknown', '20.19', 'EUR', 'https://fr.aliexpress.com/item/1005012881862096.html?pdp_npi=6%40dis%21EUR%2139.31%2117.69%21%21%21299.16%21134.62%21%402151fce817892864781987911e0df8%2112000059629618655%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x8d2185c', '2026-09-27T10:19:15.369657+00:00', '2026-09-13T08:07:57.114+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-27T10:19:15.369657+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('4fa5580a-0703-425d-a357-db383bd5d2ab', '4446bb7b-4ec0-4132-943a-dc22a763a841', 'aliexpress', '33038980709', 'listing', null, 'FR', 'unknown', '23.59', 'EUR', 'https://fr.aliexpress.com/item/33038980709.html?pdp_npi=6%40dis%21EUR%2143.75%2123.19%21%21%2149.62%2126.30%21%402151fce817892463788754574e1008%2167341902564%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x5002fb6', '2026-09-23T09:43:03.710679+00:00', '2026-09-12T20:58:47.475+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-23T09:43:03.710679+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('52d2e678-e0ef-4a15-81c5-ae3e8162fc26', '0df816b0-6c73-46d6-ac3f-7f237cb9d27b', 'aliexpress', '1005012702865656', 'listing', null, 'FR', 'unknown', '47.99', 'EUR', 'https://fr.aliexpress.com/item/1005012702865656.html?pdp_npi=6%40dis%21EUR%2146.99%2146.99%21%21%21357.61%21357.61%21%402151fd2c17863490832351233e0ec7%2112000059103269553%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xc0942f6', '2026-09-25T09:59:57.275718+00:00', '2026-08-10T08:20:32.941+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-25T09:59:57.275718+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('5544a8c8-7dec-45d0-b4bc-21109b42ea77', '76133d1c-da86-443d-b51d-eaaaf3f8b0bc', 'aliexpress', '1005006201205529', 'listing', null, 'FR', 'unknown', '53.39', 'EUR', 'https://fr.aliexpress.com/item/1005006201205529.html?pdp_npi=6%40dis%21EUR%2152.39%2152.39%21%21%21398.40%21398.40%21%402140f88817864705135811615e1104%2112000036245537982%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x8661975', '2026-09-24T09:41:56.453843+00:00', '2026-08-11T19:14:38.042+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-24T09:41:56.453843+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('573df9eb-112e-47b4-9326-6caa1601931b', 'd78befcf-8296-426d-b576-4f51ea8286d9', 'aliexpress', '1005006772236977', 'listing', null, 'FR', 'unknown', '4.89', 'EUR', 'https://fr.aliexpress.com/item/1005006772236977.html?pdp_npi=6%40dis%21EUR%214.19%214.19%21%21%2131.89%2131.89%21%402140f89017892470379831419e1133%2112000038255793374%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4e83188', '2026-09-24T09:41:17.785521+00:00', '2026-09-12T21:07:49.241+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-24T09:41:17.785521+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('59286b4a-e8b5-4120-bec7-b5d5afe9e83f', 'ef847542-b0ce-4c51-b4e2-863ab543254a', 'aliexpress', '1005004749190371', 'listing', null, 'FR', 'unknown', '89.69', 'EUR', 'https://fr.aliexpress.com/item/1005004749190371.html?pdp_npi=6%40dis%21EUR%21109.24%2187.39%21%21%21124.73%2199.78%21%402102f1cd17873311383517478e1028%2112000056068055158%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb71ebd9', '2026-09-25T09:57:14.635961+00:00', '2026-08-21T16:53:39.98+00:00', '2026-08-21T16:53:39.98+00:00', '2026-09-25T09:57:14.635961+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('59f4d958-0e87-4c0a-ad0f-dee87c372f9a', '9c41b5f6-210d-4561-b0f1-6325514317ff', 'aliexpress', '1005010787686386', 'listing', null, 'FR', 'unavailable', '81.99', 'EUR', 'https://fr.aliexpress.com/item/1005010787686386.html?pdp_npi=6%40dis%21EUR%2182.39%2182.39%21%21%2192.98%2192.98%21%40212a7b8d17860542871043036e0e41%2112000053506481829%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x75443a2', '2026-09-04T09:19:44.770156+00:00', '2026-08-06T23:21:05.128+00:00', '2026-08-07T18:12:04.564673+00:00', '2026-09-27T10:19:25.725649+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('5bf2820a-5cbb-49ac-9072-968db05b9d9e', 'e4fef503-6c3b-49eb-a6ff-bf45afcd8e6e', 'aliexpress', '1005010740863890', 'listing', null, 'FR', 'unknown', '58.99', 'EUR', 'https://fr.aliexpress.com/item/1005010740863890.html?pdp_npi=6%40dis%21EUR%2157.99%2157.99%21%21%21445.05%21445.05%21%402140da8b17873325637313039e0dac%2112000053363563429%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xa503ebd', '2026-09-23T09:42:37.70506+00:00', '2026-08-21T17:17:22.975+00:00', '2026-08-21T17:17:22.975+00:00', '2026-09-23T09:42:37.70506+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('5f4f7f49-019a-4672-b374-c07d1f78bffa', 'e41697d1-6af5-40b7-8d65-3da41aa16224', 'aliexpress', '1005007636184200', 'listing', null, 'FR', 'unknown', '4.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x91a2292', '2026-09-22T09:36:12.822207+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-22T09:36:12.822207+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('62f9a8f3-7716-4ae5-9590-a99e233a300d', 'e41697d1-6af5-40b7-8d65-3da41aa16224', 'aliexpress', '1005010797241744', 'listing', null, 'FR', 'unknown', '3.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_x6e2922f', '2026-09-23T09:41:41.797461+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-23T09:41:41.797461+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('6359b9a7-0267-4644-95ad-3aff2467d81e', '8765bbbe-94b1-4708-850f-d01c6c2f91eb', 'aliexpress', '1005010754101656', 'listing', null, 'FR', 'unknown', '8.49', 'EUR', null, 'https://s.click.aliexpress.com/e/_x9f4eccd', '2026-09-22T09:36:44.157395+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-22T09:36:44.157395+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('66e2602b-06f1-4178-8e53-6c154692ef9e', '447d8cbc-d633-4933-8e3b-1427826a05c0', 'aliexpress', '1005011966093669', 'listing', null, 'FR', 'unknown', '67.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_xef46045', '2026-09-23T09:40:29.177224+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-23T09:40:29.177224+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('6a7813c9-87e8-4a6b-81c0-b22701c5428c', 'a5a2284a-93ef-4e71-8dbb-5bae6577d11e', 'aliexpress', '1005011961769066', 'listing', null, 'FR', 'unknown', '45.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_x20bcbad', '2026-09-24T09:42:23.226928+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:42:23.226928+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('6c672940-c5c9-4264-a8bc-4930bf02bdcc', '5dd10225-ee31-46e5-9017-09ffbb972690', 'aliexpress', '1005011593734686', 'listing', null, 'FR', 'unknown', '51.39', 'EUR', 'https://fr.aliexpress.com/item/1005011593734686.html?pdp_npi=6%40dis%21EUR%2183.98%2150.39%21%21%21639.12%21383.49%21%402140da8b17863531653255046e0e22%2112000056008385487%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x35d7739', '2026-09-21T10:20:49.302378+00:00', '2026-08-11T12:17:22.079+00:00', '2026-08-11T12:17:22.079+00:00', '2026-09-21T10:20:49.302378+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('6d352f65-a173-4b1d-92f1-16a2947c2680', '5f4fb61c-5c31-4083-8334-0f58bb6b933e', 'aliexpress', '1005012514422962', 'listing', null, 'FR', 'unknown', '47.19', 'EUR', 'https://fr.aliexpress.com/item/1005012514422962.html?pdp_npi=6%40dis%21EUR%2145.82%2139.19%21%21%21351.12%21300.31%21%400b8ded7b17872448934293922e1079%2112000058570207433%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4913b17', '2026-09-24T09:42:09.031072+00:00', '2026-08-20T16:56:34.446+00:00', '2026-08-20T21:20:48.053807+00:00', '2026-09-24T09:42:09.031072+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('6d911af8-4f82-4e55-aba4-2a49ff9083e3', 'acec60d2-9b24-4a42-8770-2445e3c0efe5', 'aliexpress', '1005012782200944', 'listing', null, 'FR', 'unknown', '85.99', 'EUR', 'https://fr.aliexpress.com/item/1005012782200944.html?pdp_npi=6%40dis%21EUR%21157.91%2183.69%21%21%21180.30%2195.56%21%400b8ded7b17873321575114506e0da4%2112000059301725501%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x5e4ec42', '2026-09-24T09:41:07.916585+00:00', '2026-08-21T17:10:32.22+00:00', '2026-08-21T17:10:32.22+00:00', '2026-09-24T09:41:07.916585+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('700f75ba-03a8-4e7f-880d-04f931b8dc46', '5efb1403-6ed0-4759-975b-2204bfececdd', 'aliexpress', '1005009075509626', 'listing', null, 'FR', 'unknown', '35.19', 'EUR', 'https://fr.aliexpress.com/item/1005009075509626.html?pdp_npi=6%40dis%21EUR%2131.79%2131.79%21%21%2135.85%2135.85%21%4021013cc617864705069374906e0d04%2112000047826869296%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2d5d493', '2026-09-24T09:39:44.639719+00:00', '2026-08-11T19:06:39.538+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-24T09:39:44.639719+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('70b6c115-11c1-4ba1-81e0-0e1e86d2c47a', '9800cc34-fc4f-4f90-b674-c80e57ca028d', 'aliexpress', '1005011690725135', 'listing', null, 'FR', 'unknown', '3.19', 'EUR', 'https://fr.aliexpress.com/item/1005011690725135.html?pdp_npi=6%40dis%21EUR%213.15%212.99%21%21%2123.94%2122.68%21%40214114e317861316986624497e0d6c%2112000056252277109%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xc0d49d2', '2026-09-07T09:53:08.770812+00:00', '2026-08-07T19:43:35.124+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-07T09:53:08.770812+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('725fee77-28ba-4aca-9ff5-60243695e401', '3ab55257-f309-4068-a670-960f5f093650', 'aliexpress', '1005010306004566', 'listing', null, 'FR', 'unknown', '6.29', 'EUR', 'https://fr.aliexpress.com/item/1005010306004566.html?pdp_npi=6%40dis%21EUR%215.59%215.59%21%21%2142.64%2142.64%21%402140f89017887243475643120e106d%2112000051872245112%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xfbfe138', '2026-09-24T09:41:01.060289+00:00', '2026-09-06T19:58:07.285+00:00', '2026-09-06T19:58:07.285+00:00', '2026-09-24T09:41:01.060289+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('76758bba-58e1-47b2-a152-0fcc77265269', 'fc19e3c8-8558-4ddc-8d73-498b21d1ebcf', 'wrekd', 'cherry-ii-antenna-mmcx-j-choose-polarization', 'listing', null, 'FR', 'unknown', '7.83', 'EUR', 'https://wrekd.com/products/cherry-ii-antenna-mmcx-j-choose-polarization', null, '2026-09-19T17:33:54.508037+00:00', '2026-09-19T17:33:54.508037+00:00', '2026-09-19T12:28:12.305335+00:00', '2026-09-19T17:33:54.508037+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('7751bdd6-b4e5-48e3-b2cf-928f56339fce', '13a10da2-1f26-422f-b3be-95fdf40b793f', 'aliexpress', '1005008626749433', 'listing', null, 'FR', 'unknown', '3.79', 'EUR', 'https://fr.aliexpress.com/item/1005008626749433.html?pdp_npi=6%40dis%21EUR%213.49%213.49%21%21%213.94%213.94%21%402140d36217864705160332079e0d22%2112000046009006125%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe77c0ab', '2026-09-23T09:42:48.867525+00:00', '2026-08-11T19:17:39.82+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-23T09:42:48.867525+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('776624ea-e5ee-4612-af71-2300025708e8', '94fa00dc-14f8-4df5-b1b7-fc8e5f29e2bb', 'aliexpress', '1005010788959413', 'listing', null, 'FR', 'unknown', '92.69', 'EUR', 'https://fr.aliexpress.com/item/1005010788959413.html?pdp_npi=6%40dis%21EUR%21113.36%2190.69%21%21%21864.68%21691.76%21%402101611117887088939991207e0e60%2112000053512280388%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x257aec5', '2026-09-24T09:42:53.932254+00:00', '2026-09-06T15:37:29.831+00:00', '2026-09-06T15:37:29.831+00:00', '2026-09-24T09:42:53.932254+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('79023c78-9d64-4aca-a454-08462ed265e6', '8cc89132-02fe-4e05-8824-cf256d614d6a', 'aliexpress', '1005008561058952', 'listing', null, 'FR', 'unknown', '6.79', 'EUR', 'https://fr.aliexpress.com/item/1005008561058952.html?pdp_npi=6%40dis%21EUR%216.09%216.09%21%21%2146.74%2146.74%21%402140f89017873181798902688e10a0%2112000045726968539%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x992bc67', '2026-09-23T09:42:32.626645+00:00', '2026-08-21T13:18:18.546+00:00', '2026-08-21T13:18:18.546+00:00', '2026-09-23T09:42:32.626645+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('79c53785-d547-4856-b1bd-d952a6088ec1', 'f3f22afb-b3a8-4868-bc00-40a5de4eb402', 'aliexpress', '1005005611180263', 'listing', null, 'FR', 'unknown', '26.39', 'EUR', 'https://fr.aliexpress.com/item/1005005611180263.html?pdp_npi=6%40dis%21EUR%2135.82%2125.79%21%21%21272.81%21196.42%21%402140f88817860258156366343e10e3%2112000033744317060%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xca2c25b', '2026-09-24T09:41:31.732723+00:00', '2026-08-06T16:27:50.664+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-24T09:41:31.732723+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('7c5f4504-783f-4581-bcbe-d28c757b0afc', '847390a2-3540-4cc1-b652-550a48f5b5ad', 'aliexpress', '1005007951605375', 'listing', null, 'FR', 'unknown', '49.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x4792d8b', '2026-09-23T09:42:57.883148+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-23T09:42:57.883148+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('80549468-d5ad-41a3-ab89-969732c43e95', 'c4c2f45c-c534-4adf-b19a-bf38765a94c2', 'aliexpress', '1005012330510257', 'listing', null, 'FR', 'unknown', '56.69', 'EUR', 'https://fr.aliexpress.com/item/1005012330510257.html?pdp_npi=6%40dis%21EUR%2155.69%2155.69%21%21%2163.16%2163.16%21%40210152bd17892494620404916e0c3b%2112000058087853453%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb37914f', '2026-09-24T09:41:37.438343+00:00', '2026-09-12T21:53:28.722+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:41:37.438343+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('83d897fa-23da-4ec5-a358-51d8bd3c1ddd', '502bd039-c3cf-45aa-9408-58c94dc20982', 'aliexpress', '1005009735920293', 'listing', null, 'FR', 'unknown', '22.79', 'EUR', 'https://fr.aliexpress.com/item/1005009735920293.html?pdp_npi=6%40dis%21EUR%2122.39%2122.39%21%21%2125.26%2125.26%21%402140d36117863491086727594e0ff0%2112000049989871875%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2a95bcc', '2026-09-24T09:40:44.067011+00:00', '2026-08-10T08:28:34.854+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-24T09:40:44.067011+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('863cb70e-9efc-4e33-a7ec-df2193da9e62', 'e41697d1-6af5-40b7-8d65-3da41aa16224', 'aliexpress', '1005012118887952', 'listing', null, 'FR', 'unknown', '3.49', 'EUR', 'https://fr.aliexpress.com/item/1005012118887952.html?pdp_npi=6%40dis%21EUR%213.49%213.49%21%21%2126.50%2126.50%21%402151fce817861318771373496e0fa0%2112000057556701852%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xea55757', '2026-09-11T09:18:12.297386+00:00', '2026-08-07T19:46:23.362+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-11T09:18:12.297386+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('86a2f4b6-917b-4fc1-987c-37586990324a', '1b97a48f-a4ce-4148-9333-39f82c62f9f9', 'aliexpress', '1005011593815844', 'listing', null, 'FR', 'unknown', '41.39', 'EUR', 'https://fr.aliexpress.com/item/1005011593815844.html?pdp_npi=6%40dis%21EUR%2167.65%2140.59%21%21%21514.45%21308.67%21%4021013cc617864705194727798e0da9%2112000056008809519%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2788c55', '2026-09-24T09:40:11.946856+00:00', '2026-08-11T19:30:43.172+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-24T09:40:11.946856+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('88ac4371-2314-4d23-90a1-98e8e8988e29', 'abc2fae9-b801-4206-8628-1fe2e9f4c4db', 'aliexpress', '1005007170144048', 'listing', null, 'FR', 'unknown', '61.69', 'EUR', null, 'https://s.click.aliexpress.com/e/_x59fa072', '2026-09-25T09:58:00.865008+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-25T09:58:00.865008+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('8a444f97-9456-40ac-ad7a-3d3546af61a7', 'a5a2284a-93ef-4e71-8dbb-5bae6577d11e', 'aliexpress', '1005012563061848', 'listing', null, 'FR', 'unknown', '35.39', 'EUR', 'https://fr.aliexpress.com/item/1005012563061848.html?pdp_npi=6%40dis%21EUR%2134.62%2134.59%21%21%21263.68%21263.44%21%402140d36217860347861054164e10bc%2112000058708609389%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x85efbe9', '2026-09-24T09:42:21.151646+00:00', '2026-08-06T16:48:56.621+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-24T09:42:21.151646+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('8c14e5f4-4ae0-48fb-a380-d1475f06290a', '568df743-d675-4481-b000-807b0a3b7ba1', 'aliexpress', '1005010121850896', 'listing', null, 'FR', 'unknown', '2.89', 'EUR', 'https://fr.aliexpress.com/item/1005010121850896.html?pdp_npi=6%40dis%21EUR%212.87%212.70%21%21%2121.88%2120.52%21%40210152bd17860346525112089e0eca%2112000051216867881%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x796e001', '2026-09-08T09:17:56.003083+00:00', '2026-08-06T16:45:56.355+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-27T10:19:57.089648+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('8ce42990-d10c-4dbd-86e8-f18887e41e6e', '9a31a9c0-4a7f-45fc-b95b-5c4a94f1a88e', 'wrekd', 'rushfpv-cherry-ii-5-8ghz-locking-u-fl-antenna-2-pack-choose-polarization', 'listing', null, 'FR', 'unknown', '7.83', 'EUR', 'https://wrekd.com/products/rushfpv-cherry-ii-5-8ghz-locking-u-fl-antenna-2-pack-choose-polarization', null, '2026-09-19T17:33:54.508037+00:00', '2026-09-19T17:33:54.508037+00:00', '2026-09-19T12:28:18.225999+00:00', '2026-09-19T17:33:54.508037+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('8d0f0a05-5309-41e8-83ae-0376b4a17406', 'c693fbe9-d31d-4ee0-ae93-882f7721f331', 'aliexpress', '1005012786813253', 'listing', null, 'FR', 'unavailable', '3.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_xf0fb103', '2026-08-15T21:34:07.193+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-27T10:19:12.897949+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('8f634a8c-e85d-448b-b2f4-d4b048fc279c', 'a2f92048-a460-4d59-a8b3-b11b54a1787d', 'aliexpress', '1005009219304138', 'listing', null, 'FR', 'unknown', '18.29', 'EUR', 'https://fr.aliexpress.com/item/1005009219304138.html?pdp_npi=6%40dis%21EUR%2117.99%2117.99%21%21%21136.60%21136.60%21%402140da8b17860956024573042e0f16%2112000048356199414%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x49e5fcb', '2026-09-24T09:42:39.652463+00:00', '2026-08-07T14:42:01.016+00:00', '2026-08-07T18:11:44.026387+00:00', '2026-09-24T09:42:39.652463+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9109c72b-71ff-49c7-848a-bec786be8dfc', '1380cdb8-e7dd-4cda-bf3c-ede6071d948f', 'aliexpress', '1005007551619189', 'listing', null, 'FR', 'unknown', '22.79', 'EUR', null, 'https://s.click.aliexpress.com/e/_x4e56073', '2026-09-22T09:37:31.991061+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-22T09:37:31.991061+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('91bfc622-60ad-4a5b-aa63-482aa3f12c34', 'e402d7ff-f60a-4d00-acaf-8f3469b97662', 'aliexpress', '1005009810120496', 'listing', null, 'FR', 'unavailable', '70.69', 'EUR', null, 'https://s.click.aliexpress.com/e/_x4378169', '2026-08-16T07:55:12.257+00:00', '2026-08-13T19:27:35.426+00:00', '2026-08-13T19:27:35.426+00:00', '2026-09-26T09:40:26.978393+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('94c34991-ab82-4ec2-ae97-ab3fc7f99d9d', '447d8cbc-d633-4933-8e3b-1427826a05c0', 'aliexpress', '1005010291434566', 'listing', null, 'FR', 'unknown', '92.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_xe39489b', '2026-09-24T09:39:35.568006+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:39:35.568006+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('986bd9fe-9035-4a47-932c-1d1ffb8d9099', 'b1779fc7-221a-4970-acf1-1aad6f1122f2', 'aliexpress', '1005012855966892', 'listing', null, 'FR', 'unknown', '145.99', 'EUR', 'https://fr.aliexpress.com/item/1005012855966892.html?pdp_npi=6%40dis%21EUR%21142.05%21130.69%21%21%211088.51%211001.46%21%402141315917872450303704564e10d7%2112000059546940583%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe394c22', '2026-09-24T09:40:02.364454+00:00', '2026-08-20T16:59:38.216+00:00', '2026-08-20T21:20:48.053807+00:00', '2026-09-24T09:40:02.364454+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9bd23f7d-527d-443d-b088-21bd3b688bfa', 'f1490395-e42f-466f-9e97-128ec5213b50', 'aliexpress', '1005012903304897', 'listing', null, 'FR', 'unavailable', '18.79', 'EUR', 'https://fr.aliexpress.com/item/1005012903304897.html?pdp_npi=6%40dis%21EUR%2141.95%2120.99%21%21%21319.00%21159.62%21%402140d33617864705116022472e0e34%2112000059695844012%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x7788096', '2026-08-20T05:24:30.648518+00:00', '2026-08-11T19:12:47.76+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-27T10:20:52.295401+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9d50babb-367b-4180-8189-91f77cfd50b4', '980deb9c-bdd4-44b2-b571-36419a94ceeb', 'aliexpress', '1005012580165186', 'listing', null, 'FR', 'unknown', '80.99', 'EUR', 'https://fr.aliexpress.com/item/1005012580165186.html?pdp_npi=6%40dis%21EUR%21123.98%2174.39%21%21%21951.50%21570.92%21%402151fca717873313545763786e1096%2112000058779668624%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb2de302', '2026-09-23T09:41:29.595207+00:00', '2026-08-21T16:57:13.468+00:00', '2026-08-21T16:57:13.468+00:00', '2026-09-23T09:41:29.595207+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9e1bc2ae-fd04-41c3-9f5e-f8037e38ac90', '5d504ffd-8027-4b7c-ada2-7fe453fe667e', 'aliexpress', '1005006691758914', 'listing', null, 'FR', 'unknown', '32.19', 'EUR', 'https://fr.aliexpress.com/item/1005006691758914.html?pdp_npi=6%40dis%21EUR%2139.74%2131.79%21%21%2144.84%2135.87%21%402140f88817863490931906917e0ef4%2112000038024430304%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x219c179', '2026-09-24T09:40:22.060271+00:00', '2026-08-10T08:23:39.206+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-24T09:40:22.060271+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9ed0a148-e8f5-4ee2-acab-53ba149f437c', '502bd039-c3cf-45aa-9408-58c94dc20982', 'aliexpress', '1005011691434580', 'listing', null, 'FR', 'unknown', '21.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_xc2f5f66', '2026-09-24T09:40:40.486837+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:40:40.486837+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('9f8ccfb2-8256-4acc-a0d4-cf1c5a5c02d1', '7bda8709-aa1d-472e-ab4d-7bd8c1f4617a', 'aliexpress', '1005011867947874', 'listing', null, 'FR', 'unknown', '3.79', 'EUR', 'https://fr.aliexpress.com/item/1005011867947874.html?pdp_npi=6%40dis%21EUR%214.22%214.19%21%21%2132.09%2131.86%21%402140da8b17892473252634077e10b7%2112000056840188085%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x115f60e', '2026-09-23T09:41:43.504685+00:00', '2026-09-12T21:09:32.942+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-23T09:41:43.504685+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a2aac743-519b-4341-9ada-916613589707', 'fd877f25-0871-4458-b9f7-2ee4bf799e5a', 'aliexpress', '1005010687885340', 'listing', null, 'FR', 'unknown', '48.19', 'EUR', 'https://fr.aliexpress.com/item/1005010687885340.html?pdp_npi=6%40dis%21EUR%2178.65%2147.19%21%21%21598.55%21359.13%21%40212a7b8d17892493491486252e0faf%2112000053194504004%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2ed1f3b', '2026-09-24T09:41:46.472907+00:00', '2026-09-12T21:50:58.203+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:41:46.472907+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a38f0670-0dac-4fed-834f-cc60d31725ed', 'a1b2c3d4-0001-4a11-9001-000000000005', 'aliexpress', '1005008456297264', 'listing', null, 'FR', 'unknown', '33.39', 'EUR', 'https://fr.aliexpress.com/item/1005008456297264.html?pdp_npi=6%40dis%21EUR%2139.75%2132.99%21%21%2145.08%2137.41%21%402141315917892866906465628e0e37%2112000045214279848%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4838d1d', '2026-09-17T09:47:43.821965+00:00', '2026-09-13T08:25:55.697+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-27T10:19:57.99766+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a490e6c6-741f-49df-b65a-c02c34b5b093', '27cefe78-b6fd-4171-a042-822378bee757', 'aliexpress', '1005011781947032', 'listing', null, 'FR', 'unknown', '59.69', 'EUR', 'https://fr.aliexpress.com/item/1005011781947032.html?pdp_npi=6%40dis%21EUR%21101.15%2160.69%21%21%21768.03%21460.82%21%402140d33617861433992247531e0d4d%2112000056542422462%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x9c49f3e', '2026-09-24T09:40:38.579476+00:00', '2026-08-07T23:07:54.114+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-24T09:40:38.579476+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a4b3582c-10d6-49f3-b8bb-b6561f4e2893', '554f9001-4ae6-4a36-8b6d-d39caf251da0', 'aliexpress', '1005012282604964', 'listing', null, 'FR', 'unknown', '74.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x20613b7', '2026-09-22T09:36:21.421897+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-27T10:20:00.837994+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a5ce01d0-ac64-4f41-95fa-cc4ce80fcb6d', 'ca87cbc2-83ee-4af8-8113-c5112b19bf11', 'aliexpress', '1005012491265039', 'listing', null, 'FR', 'unknown', '9.69', 'EUR', 'https://fr.aliexpress.com/item/1005012491265039.html?pdp_npi=6%40dis%21EUR%219.49%219.49%21%21%2110.78%2110.78%21%402141315917887263448608912e0dd4%2112000058544562670%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe55a4f5', '2026-09-17T09:47:04.780251+00:00', '2026-09-06T20:28:31.377+00:00', '2026-09-06T20:28:31.377+00:00', '2026-09-17T09:47:04.780251+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a5d94129-f2b5-430c-a55c-e10f1944feac', '83f41a2e-5989-4903-a7f5-33d015848c62', 'aliexpress', '1005005742842264', 'listing', null, 'FR', 'unknown', '22.99', 'EUR', 'https://fr.aliexpress.com/item/1005005742842264.html?pdp_npi=6%40dis%21EUR%2120.68%2119.99%21%21%21157.00%21151.78%21%402141315917861139150733068e0e63%2112000034182804083%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xff2ce34', '2026-09-23T09:41:09.725667+00:00', '2026-08-07T14:50:12.15+00:00', '2026-08-07T18:11:44.026387+00:00', '2026-09-23T09:41:09.725667+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('a6d43755-037d-4d66-9eed-fb595e79c157', '6b0a9c4e-7d2a-4a59-90b3-3e1f3c69c35f', 'aliexpress', '1005010212168009', 'listing', null, 'FR', 'unknown', '55.69', 'EUR', null, 'https://s.click.aliexpress.com/e/_x49d3efb', '2026-09-24T09:40:07.498217+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-24T09:40:07.498217+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('aa28dd24-592e-4dfd-b81d-dcf4aefd806b', 'b61a74b9-9352-449c-b5bd-b1670f93383f', 'aliexpress', '1005012757345643', 'listing', null, 'FR', 'unknown', '27.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x6f03b61', '2026-09-23T09:43:00.029525+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-23T09:43:00.029525+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('aaea98ae-33fc-4b69-8f2b-9521c44a25c4', 'd8122437-0e46-4aae-9d40-c5f206cc40c2', 'aliexpress', '1005012239783229', 'listing', null, 'FR', 'unknown', '87.69', 'EUR', null, 'https://s.click.aliexpress.com/e/_xa45e7ff', '2026-09-24T09:42:17.634874+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:42:17.634874+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('abd0e512-834b-4011-b7cb-9b2db56a5967', 'bc114672-f87b-4456-90bd-935f80ed25df', 'aliexpress', '1005006648512501', 'listing', null, 'FR', 'unknown', '7.79', 'EUR', 'https://fr.aliexpress.com/item/1005006648512501.html?pdp_npi=6%40dis%21EUR%216.90%216.89%21%21%217.88%217.87%21%402140f88817873189990227572e0dec%2112000037920195089%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xd3802c8', '2026-09-25T09:58:55.928169+00:00', '2026-08-21T13:31:37.476+00:00', '2026-08-21T13:31:37.476+00:00', '2026-09-25T09:58:55.928169+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('abfd4c44-5880-4615-b588-a31e77aa4771', 'a236fa4c-f2c8-4c79-a16d-2b6acd4d0176', 'aliexpress', '1005012799859429', 'listing', null, 'FR', 'unknown', '11.29', 'EUR', 'https://fr.aliexpress.com/item/1005012799859429.html?pdp_npi=6%40dis%21EUR%2111.04%2110.99%21%21%2184.05%2183.64%21%402140d33617892470342986519e1079%2112000059383497727%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x433d829', '2026-09-21T10:20:22.035081+00:00', '2026-09-12T21:07:14.343+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-21T10:20:22.035081+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ad5c2db3-b611-4668-adb6-dddd62bc385d', '847390a2-3540-4cc1-b652-550a48f5b5ad', 'aliexpress', '1005007952514517', 'listing', null, 'FR', 'unknown', '27.39', 'EUR', 'https://fr.aliexpress.com/item/1005007952514517.html?pdp_npi=6%40dis%21EUR%2126.88%2124.79%21%21%21204.12%21188.23%21%40210152bd17861306230952578e0e04%2112000043004080443%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x693b603', '2026-09-22T09:37:17.824937+00:00', '2026-08-07T19:26:06.275+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-22T09:37:17.824937+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('adf812af-1e4d-4228-9c51-abdfd3509e09', '2b05b73c-c907-413b-872a-5d10509193f6', 'aliexpress', '1005012717807837', 'listing', null, 'FR', 'unknown', '84.69', 'EUR', 'https://fr.aliexpress.com/item/1005012717807837.html?pdp_npi=6%40dis%21EUR%21216.82%2182.39%21%21%211664.01%21632.31%21%402102f1cd17873316616664058e0d95%2112000059169708732%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x9ed85d3', '2026-09-24T09:41:54.533849+00:00', '2026-08-21T17:07:18.069+00:00', '2026-08-21T17:07:18.069+00:00', '2026-09-24T09:41:54.533849+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('aee0c1cb-2f40-4dc4-9494-3b466d0bdf61', '9800cc34-fc4f-4f90-b674-c80e57ca028d', 'aliexpress', '1005010552250665', 'listing', null, 'FR', 'unknown', '8.29', 'EUR', null, 'https://s.click.aliexpress.com/e/_xe471753', '2026-09-17T09:48:10.66547+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-17T09:48:10.66547+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('af695d6c-195b-4e98-b2e0-c153d2bbcbf5', 'cd4c55cc-440d-4244-83c1-eb994d8cd831', 'aliexpress', '1005008642092180', 'listing', null, 'FR', 'unknown', '12.19', 'EUR', 'https://fr.aliexpress.com/item/1005008642092180.html?pdp_npi=6%40dis%21EUR%2122.87%2111.89%21%21%21174.05%2190.49%21%402151fca717892493532994463e0cee%2112000046065600385%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x45953e6', '2026-09-24T09:42:13.472029+00:00', '2026-09-12T21:52:01.227+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:42:13.472029+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('af9446b1-b09f-44cc-ae29-25712616b63d', '095c5e25-eead-4f34-85a0-4870ee39262e', 'aliexpress', '1005009829280125', 'listing', null, 'FR', 'unavailable', '29.19', 'EUR', 'https://fr.aliexpress.com/item/1005009829280125.html?pdp_npi=6%40dis%21EUR%2128.58%2127.19%21%21%21217.69%21207.08%21%402151fd2c17860343933721196e0d9e%2112000050298371980%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x1879cd8', '2026-09-23T09:41:22.711629+00:00', '2026-08-06T16:43:37.849+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-27T10:19:39.569559+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b176d16c-cec0-4ee8-a750-88504e32a714', 'abc2fae9-b801-4206-8628-1fe2e9f4c4db', 'aliexpress', '1005006540836690', 'listing', null, 'FR', 'unknown', '56.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x221c741', '2026-09-24T09:40:33.464963+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:40:33.464963+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b32312bd-61c3-4e19-847a-fd8ed9bc640a', '8765bbbe-94b1-4708-850f-d01c6c2f91eb', 'aliexpress', '1005009296013283', 'listing', null, 'FR', 'unknown', '4.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x9477f2c', '2026-09-23T09:42:16.284626+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-23T09:42:16.284626+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b4ad14e7-be4f-4c69-ae4a-50137a643597', 'bfa4ddee-30cd-4815-8334-6a897174e83a', 'aliexpress', '1005008902931995', 'listing', null, 'FR', 'unknown', '53.39', 'EUR', 'https://fr.aliexpress.com/item/1005008902931995.html?pdp_npi=6%40dis%21EUR%2152.39%2152.39%21%21%2159.12%2159.12%21%40214114e317863531558747687e0dcf%2112000047133446712%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2181a73', '2026-09-24T09:42:25.522807+00:00', '2026-08-11T12:12:59.618+00:00', '2026-08-11T12:12:59.618+00:00', '2026-09-24T09:42:25.522807+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b56321ad-b003-48d3-be79-2fa3f7d1384e', '38c0bfda-646c-4e34-b457-6deb9ef9d4fe', 'aliexpress', '1005012591174872', 'listing', null, 'FR', 'unknown', '40.99', 'EUR', 'https://fr.aliexpress.com/item/1005012591174872.html?pdp_npi=6%40dis%21EUR%2140.40%2139.19%21%21%21306.76%21297.57%21%402140d36217861433521294181e0eee%2112000058760495821%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x881a0eb', '2026-09-27T10:19:37.369729+00:00', '2026-08-07T23:04:28.947+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-27T10:19:37.369729+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b5a1e2e2-b83d-454e-a30a-fc559c184ac1', '49c36712-949e-488a-a9a9-b2b536770269', 'aliexpress', '1005009627168129', 'listing', null, 'FR', 'unknown', '17.99', 'EUR', 'https://fr.aliexpress.com/item/1005009627168129.html?pdp_npi=6%40dis%21EUR%2135.58%2117.79%21%21%21270.78%21135.39%21%402140f88817892470300058553e0d5d%2112000049676533607%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb89ca55', '2026-09-17T09:46:42.959476+00:00', '2026-09-12T21:06:39.191+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-17T09:46:42.959476+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b63f7037-a555-4fec-90d6-47878e7d75a6', '554f9001-4ae6-4a36-8b6d-d39caf251da0', 'aliexpress', '1005012640125644', 'listing', null, 'FR', 'unknown', '90.69', 'EUR', 'https://fr.aliexpress.com/item/1005012640125644.html?pdp_npi=6%40dis%21EUR%21111.74%2189.39%21%21%21848.44%21678.74%21%402151fce817860947677258715e0e14%2112000058905907971%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x0951342', '2026-09-23T09:41:52.867592+00:00', '2026-08-07T09:31:23.262+00:00', '2026-08-07T18:12:04.564673+00:00', '2026-09-23T09:41:52.867592+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b6460b90-6872-471c-9fe7-0a72e25480a1', '8765bbbe-94b1-4708-850f-d01c6c2f91eb', 'aliexpress', '1005011955627281', 'listing', null, 'FR', 'unknown', '2.92', 'EUR', 'https://fr.aliexpress.com/item/1005011955627281.html?pdp_npi=6%40dis%21EUR%212.83%212.83%21%21%213.18%213.18%21%400b8ded7b17861321935096333e0da4%2112000057121593516%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x551d460', '2026-09-24T09:41:21.028355+00:00', '2026-08-07T19:55:12.036+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-24T09:41:21.028355+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b655ade0-f3ed-4b7f-8983-925188d19d24', 'adaa32d3-c627-4ee9-a495-3595240ec930', 'aliexpress', '1005011654832770', 'listing', null, 'FR', 'unavailable', '30.79', 'EUR', 'https://fr.aliexpress.com/item/1005011654832770.html?pdp_npi=6%40dis%21EUR%2130.59%2130.59%21%21%21232.80%21232.80%21%40210152bd17892492262453932e0cc1%2112000056165172116%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x8c5b17c', '2026-09-14T10:15:02.433555+00:00', '2026-09-12T21:46:23.951+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-27T10:19:18.94905+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('b993cd62-be9f-4e4d-814b-cac24bfaf793', 'facfb525-a5df-46d1-87f1-0d19d1b86aba', 'aliexpress', '1005009141914705', 'listing', null, 'FR', 'unavailable', '19.49', 'EUR', 'https://fr.aliexpress.com/item/1005009141914705.html?pdp_npi=6%40dis%21EUR%2120.31%2119.29%21%21%2123.04%2121.88%21%40210152bd17892440462134563e0c3b%2112000048066957640%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x14fd89c', '2026-09-18T09:20:13.785159+00:00', '2026-09-12T20:30:09.418+00:00', '2026-09-12T20:35:13.881212+00:00', '2026-09-26T09:39:54.566269+00:00', 4)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ba44f013-f03b-4cab-b041-bb90c68c773a', '31f227ec-bca0-49cf-94c3-5a24b047321e', 'aliexpress', '1005011821621443', 'listing', null, 'FR', 'unknown', '56.69', 'EUR', 'https://fr.aliexpress.com/item/1005011821621443.html?pdp_npi=6%40dis%21EUR%21109.20%2155.69%21%21%21831.05%21423.82%21%40214114e317892493450647571e10e3%2112000056696936033%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xcedbd85', '2026-09-23T09:43:57.157928+00:00', '2026-09-12T21:49:37.693+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-23T09:43:57.157928+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('bc98979e-1f52-4e34-9145-3c601c15e6bb', '5efb1403-6ed0-4759-975b-2204bfececdd', 'aliexpress', '1005010666838171', 'listing', null, 'FR', 'unknown', '32.59', 'EUR', null, 'https://s.click.aliexpress.com/e/_x9ca8e7e', '2026-09-24T09:39:46.692972+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:39:46.692972+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('bdf1eb17-4f01-4bda-9c4d-3e2d11f51e83', '7b07a441-cfc8-4ca2-8976-f47f234e752d', 'aliexpress', '1005006791807549', 'listing', null, 'FR', 'unknown', '93.39', 'EUR', 'https://fr.aliexpress.com/item/1005006791807549.html?pdp_npi=6%40dis%21EUR%2191.60%2187.99%21%21%21695.50%21668.11%21%402141315917861315137377323e1119%2112000038315999263%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xa7e6437', '2026-09-24T09:42:46.62435+00:00', '2026-08-07T19:40:35.075+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-24T09:42:46.62435+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('bebaafcf-36f6-4fed-a8bb-7da23244acea', 'f21e53dc-2833-4df9-ab72-d4ba9f6dad24', 'aliexpress', '1005007545384144', 'listing', null, 'FR', 'unknown', '12.49', 'EUR', 'https://fr.aliexpress.com/item/1005007545384144.html?pdp_npi=6%40dis%21EUR%2129.41%2120.59%21%21%21223.65%21156.58%21%402140f89017864705093994897e0f77%2112000041235488339%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2f4cce2', '2026-09-21T10:20:31.967262+00:00', '2026-08-11T19:10:42.746+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-21T10:20:31.967262+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('c1d5c3f0-8b77-47d7-9d68-e8c94874071a', '52fd33b4-6f0d-4960-ad07-995b4a85bbcc', 'aliexpress', '1005012246217068', 'listing', null, 'FR', 'unknown', '91.39', 'EUR', 'https://fr.aliexpress.com/item/1005012246217068.html?pdp_npi=6%40dis%21EUR%2189.39%2189.39%21%21%21101.38%21101.38%21%402101611117892494694144331e0cb2%2112000057859505804%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xcddff1c', '2026-09-24T09:43:07.20263+00:00', '2026-09-12T21:54:53.383+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:43:07.20263+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('c2e432b5-6402-4f3e-94b6-a7f638f8b716', '6b0a9c4e-7d2a-4a59-90b3-3e1f3c69c35f', 'aliexpress', '1005010212011636', 'listing', null, 'FR', 'unavailable', '31.79', 'EUR', 'https://fr.aliexpress.com/item/1005010212011636.html?pdp_npi=6%40dis%21EUR%2131.59%2131.59%21%21%21239.86%21239.86%21%402141149b17861326833067465e0d11%2112000051539889184%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xffec7b8', '2026-09-17T09:46:41.011248+00:00', '2026-08-07T20:03:29.577+00:00', '2026-08-07T20:13:28.525194+00:00', '2026-09-27T10:19:22.114071+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('c47d9099-0b6b-4177-badd-b3b8969bfcbf', 'c693fbe9-d31d-4ee0-ae93-882f7721f331', 'aliexpress', '1005012857717979', 'listing', null, 'FR', 'unknown', '4.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_x7adf826', '2026-09-23T09:40:50.381183+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-27T10:19:11.567298+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('c52dd1c8-e010-46f1-9e51-64ac5a59d07c', 'bfa4ddee-30cd-4815-8334-6a897174e83a', 'aliexpress', '1005005912121294', 'listing', null, 'FR', 'unknown', '48.99', 'EUR', null, 'https://s.click.aliexpress.com/e/_x48ad10e', '2026-09-24T09:42:27.440809+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:42:27.440809+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ce5d9aa7-84af-46e2-bbc1-da22158ae39d', 'a1b2c3d4-0001-4a11-9001-000000000003', 'aliexpress', '1005009394235197', 'listing', null, 'FR', 'unknown', '42.39', 'EUR', 'https://fr.aliexpress.com/item/1005009394235197.html?pdp_npi=6%40dis%21EUR%2151.74%2141.39%21%21%2158.68%2146.94%21%402151fce817892865275875310e0fa6%2112000048965658193%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x9a18b99', '2026-09-25T09:59:48.664816+00:00', '2026-09-13T08:11:47.19+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-25T09:59:48.664816+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('d2183c3b-0129-42b0-b851-e54874736f02', 'afd2fc9c-e0e1-4ff9-a39c-8c73e31cd455', 'aliexpress', '1005009088013602', 'listing', null, 'FR', 'unknown', '81.39', 'EUR', 'https://fr.aliexpress.com/item/1005009088013602.html?pdp_npi=6%40dis%21EUR%21129.04%2168.39%21%21%21146.59%2177.69%21%402151fce817887262678174722e0d34%2112000047864373508%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xbfaac7e', '2026-09-24T09:42:56.016653+00:00', '2026-09-06T20:29:33.398+00:00', '2026-09-06T20:29:33.398+00:00', '2026-09-24T09:42:56.016653+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('d3f37f4d-99e0-4cc8-b03d-8070e62f98c5', '5f21a8a3-1f27-4404-a310-6fb0b673bcc7', 'aliexpress', '1005010013077106', 'listing', null, 'FR', 'unknown', '15.19', 'EUR', 'https://fr.aliexpress.com/item/1005010013077106.html?pdp_npi=6%40dis%21EUR%2124.82%2114.89%21%21%21188.89%21113.32%21%402140d33617892438234313550e0e20%2112000050841382658%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x01fb4b7', '2026-09-23T09:43:37.624947+00:00', '2026-09-12T20:28:04.827+00:00', '2026-09-12T20:35:13.881212+00:00', '2026-09-27T10:21:13.546591+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('d9eae1e2-3066-4d8f-87f2-acec7ccb6897', 'b89290bc-348a-4a45-9360-a5d8cee97d38', 'aliexpress', '1005012984887544', 'listing', null, 'FR', 'unknown', '71.69', 'EUR', 'https://fr.aliexpress.com/item/1005012984887544.html?pdp_npi=6%40dis%21EUR%2177.77%2169.99%21%21%21594.57%21535.09%21%402140d36117880124760684081e0fcf%2112000059982118040%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb12e0e0', '2026-09-23T09:41:12.927682+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-23T09:41:12.927682+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('da7059f9-7158-467a-83fb-d2ae098328c5', '095c5e25-eead-4f34-85a0-4870ee39262e', 'aliexpress', '1005009096852943', 'listing', null, 'FR', 'unknown', '35.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x1353782', '2026-09-24T09:40:27.889131+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:40:27.889131+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('db65d885-9946-4b85-a462-5d2b0567b9d0', '9088a612-478d-49b9-9b85-b57dc9724b6e', 'aliexpress', '1005012385185281', 'listing', null, 'FR', 'unknown', '66.39', 'EUR', 'https://fr.aliexpress.com/item/1005012385185281.html?pdp_npi=6%40dis%21EUR%2150.39%2150.39%21%21%21383.19%21383.19%21%402141315917864705236503228e0d9e%2112000058237457410%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x54a8004', '2026-09-23T09:42:18.993358+00:00', '2026-08-11T19:36:04.624+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-23T09:42:18.993358+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('dbedf2b6-5f5e-4eca-94b1-e22373f7bae1', '43c36519-f05a-4886-9c70-739e70939e2e', 'aliexpress', '1005011956159432', 'listing', null, 'FR', 'unknown', '184.99', 'EUR', 'https://fr.aliexpress.com/item/1005011956159432.html?pdp_npi=6%40dis%21EUR%21259.99%21181.99%21%21%211978.62%211385.01%21%4021013cc017888139323774776e102d%2112000057145283308%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x9c65bf9', '2026-09-23T09:41:06.464663+00:00', '2026-09-07T20:54:15.646+00:00', '2026-09-07T20:54:15.646+00:00', '2026-09-27T10:19:27.088739+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('dce7efec-82b0-4f45-994d-94cb31ded47d', '568df743-d675-4481-b000-807b0a3b7ba1', 'aliexpress', '1005003086517254', 'listing', null, 'FR', 'unknown', '16.69', 'EUR', null, 'https://s.click.aliexpress.com/e/_x4d19b24', '2026-09-24T09:40:51.298628+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-24T09:40:51.298628+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('dd8fe0a6-4796-4ffe-90ab-6875f75ba07c', '4a2aaf9e-747d-4708-a068-8b3103b0aba7', 'aliexpress', '1005009723344408', 'listing', null, 'FR', 'unavailable', '116.69', 'EUR', 'https://fr.aliexpress.com/item/1005009723344408.html?pdp_npi=6%40dis%21EUR%21195.98%2197.99%21%21%21221.15%21110.58%21%402140da8b17863531606483873e1060%2112000049953978997%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xcac8803', '2026-09-09T09:21:07.790849+00:00', '2026-08-11T12:16:01.709+00:00', '2026-08-11T12:16:01.709+00:00', '2026-09-27T10:20:09.974795+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('de246085-0e69-4ac1-9d42-843cbc08b7ce', 'f3a962a7-94d8-4b08-8ccf-0717effac2c1', 'aliexpress', '1005012877090001', 'listing', null, 'FR', 'unknown', '50.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x9cff9c6', '2026-09-24T09:43:00.049169+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:43:00.049169+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('dfefe7ab-97bf-4d2c-a24e-0fc14f7d6cd7', '27cefe78-b6fd-4171-a042-822378bee757', 'aliexpress', '1005012588209625', 'listing', null, 'FR', 'unknown', '58.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x688e0ea', '2026-09-25T09:58:06.766473+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-25T09:58:06.766473+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('e0cc21eb-fdc7-4d07-88aa-da6bdd2abebe', 'ccd49386-93f2-4746-a54c-fcd971014062', 'aliexpress', '1005011894998799', 'listing', null, 'FR', 'unknown', '85.39', 'EUR', 'https://fr.aliexpress.com/item/1005011894998799.html?pdp_npi=6%40dis%21EUR%2198.81%2183.99%21%21%21750.27%21637.74%21%402140d33617860926700361925e0efa%2112000056921281607%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xca6b622', '2026-09-24T09:39:41.123179+00:00', '2026-08-07T08:54:19.711+00:00', '2026-08-07T18:12:04.564673+00:00', '2026-09-24T09:39:41.123179+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('e4470f77-fee3-40cd-ab74-4bfc65a05bbf', '1380cdb8-e7dd-4cda-bf3c-ede6071d948f', 'aliexpress', '1005008543666962', 'listing', null, 'FR', 'unknown', '18.89', 'EUR', 'https://fr.aliexpress.com/item/1005008543666962.html?pdp_npi=6%40dis%21EUR%2132.05%2118.59%21%21%21243.36%21141.16%21%40210152bd17861433745216487e1098%2112000045641567748%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x40272c8', '2026-09-23T09:43:11.570226+00:00', '2026-08-07T23:05:32.326+00:00', '2026-08-08T08:50:18.70051+00:00', '2026-09-23T09:43:11.570226+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('e5801e6a-4db7-4fcb-9bf6-788c94b6166e', '3670b600-5b60-43fe-a71d-793ce5fb7ce5', 'aliexpress', '1005008826731599', 'listing', null, 'FR', 'unknown', '77.39', 'EUR', 'https://fr.aliexpress.com/item/1005008826731599.html?pdp_npi=6%40dis%21EUR%2175.99%2175.99%21%21%2185.70%2185.70%21%40214114e317864705219248837e0e53%2112000049360097773%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x2038eb1', '2026-09-25T09:58:27.983765+00:00', '2026-08-11T19:33:40.847+00:00', '2026-08-12T16:46:32.622759+00:00', '2026-09-25T09:58:27.983765+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('e74f168d-f79f-461a-96e6-bef4764e45c4', '12add2c3-135b-43da-ae96-46954f14abec', 'aliexpress', '1005012933242875', 'listing', null, 'FR', 'unknown', '34.79', 'EUR', 'https://fr.aliexpress.com/item/1005012933242875.html?pdp_npi=6%40dis%21EUR%2167.98%2133.99%21%21%21521.72%21260.86%21%402140d33617873191944005596e0ed9%2112000059753787953%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xeb73566', '2026-09-22T09:35:17.564639+00:00', '2026-08-31T16:03:55.498+00:00', '2026-08-31T16:03:55.498+00:00', '2026-09-27T10:19:02.506646+00:00', 2)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('e9be13e1-322c-4505-86e6-825fce85c42c', 'b6b792bc-d0d5-4713-83cf-f30af204a8e3', 'aliexpress', '1005009079656861', 'listing', null, 'FR', 'unknown', '76.69', 'EUR', 'https://fr.aliexpress.com/item/1005009079656861.html?pdp_npi=6%40dis%21EUR%21142.25%2175.39%21%21%21161.34%2185.51%21%4021013cc017892492344734790e0ebe%2112000047840609301%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xdf400fb', '2026-09-24T09:40:36.285848+00:00', '2026-09-12T21:48:34.658+00:00', '2026-09-12T22:03:17.542033+00:00', '2026-09-24T09:40:36.285848+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ec8342b5-a87c-4d3c-97e4-ae44d30b03f4', 'c880e236-5483-4df3-8285-6d3cb4b7ba10', 'aliexpress', '1005007161970519', 'listing', null, 'FR', 'unknown', '10.49', 'EUR', 'https://fr.aliexpress.com/item/1005007161970519.html?pdp_npi=6%40dis%21EUR%2119.60%2110.39%21%21%2122.38%2111.86%21%402140f88817873184498957601e10c2%2112000039658568832%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x7f7587f', '2026-09-14T10:18:38.719002+00:00', '2026-08-21T13:25:35.251+00:00', '2026-08-21T13:25:35.251+00:00', '2026-09-27T10:21:28.845376+00:00', 1)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('f087ac56-19d2-4afa-8426-dd66cd77765d', '5efb1403-6ed0-4759-975b-2204bfececdd', 'aliexpress', '1005010323937190', 'listing', null, 'FR', 'unavailable', '32.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_xb79c48e', '2026-08-15T21:33:55.31+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-27T10:19:06.100085+00:00', 5)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('f4224d50-ac92-4ddf-8395-468377099d93', 'f21e53dc-2833-4df9-ab72-d4ba9f6dad24', 'aliexpress', '1005008557736596', 'listing', null, 'FR', 'unknown', '25.19', 'EUR', null, 'https://s.click.aliexpress.com/e/_x58a6107', '2026-09-24T09:39:52.79377+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:39:52.79377+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('f8458e15-c4be-4eca-9b7e-b335fa7dd987', 'd8122437-0e46-4aae-9d40-c5f206cc40c2', 'aliexpress', '1005006256956146', 'listing', null, 'FR', 'unknown', '58.39', 'EUR', null, 'https://s.click.aliexpress.com/e/_x57ddaef', '2026-09-23T09:43:18.630771+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-23T09:43:18.630771+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('f8bea6a2-d933-4971-8959-d479aa13fcfd', 'b61a74b9-9352-449c-b5bd-b1670f93383f', 'aliexpress', '1005012738178636', 'listing', null, 'FR', 'unknown', '26.59', 'EUR', 'https://fr.aliexpress.com/item/1005012738178636.html?pdp_npi=6%40dis%21EUR%2157.75%2120.79%21%21%21439.50%21158.22%21%402140f88817863491179818970e0dec%2112000059216520482%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x54f53f8', '2026-09-24T09:42:02.295749+00:00', '2026-08-10T08:32:04.116+00:00', '2026-08-10T08:37:47.43439+00:00', '2026-09-24T09:42:02.295749+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('fd9bb79a-32fd-4164-b7e4-31997d1a340f', '9800cc34-fc4f-4f90-b674-c80e57ca028d', 'aliexpress', '1005006328299993', 'listing', null, 'FR', 'unknown', '8.05', 'EUR', null, 'https://s.click.aliexpress.com/e/_xaa05fcc', '2026-09-24T09:41:15.695988+00:00', '2026-08-13T20:04:19.761+00:00', '2026-08-13T20:04:19.761+00:00', '2026-09-24T09:41:15.695988+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ff2e331a-903c-4c2b-bac5-c8f12e9c19ff', '13a10da2-1f26-422f-b3be-95fdf40b793f', 'aliexpress', '1005010404135721', 'listing', null, 'FR', 'unknown', '4.49', 'EUR', null, 'https://s.click.aliexpress.com/e/_x9d8e46b', '2026-09-24T09:41:50.838209+00:00', '2026-08-14T16:56:35.82+00:00', '2026-08-14T16:56:35.82+00:00', '2026-09-24T09:41:50.838209+00:00', 0)
on conflict (id) do nothing;
insert into public.component_market_offers (id, public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, missing_product_streak)
values ('ff66d343-8dd0-471f-88fe-00079dea0e4e', '6f9836aa-537f-4e9a-9043-4b7d2c2155d4', 'lumenier', 'lumenier-axii-2-u-fl-5-8ghz-antenna-rhcp', 'listing', null, 'FR', 'unknown', '22.63', 'EUR', 'https://www.lumenier.com/products/lumenier-axii-2-u-fl-5-8ghz-antenna-rhcp', null, '2026-09-20T09:50:06.071814+00:00', '2026-09-20T09:50:06.071814+00:00', '2026-09-20T09:50:06.071814+00:00', '2026-09-20T09:50:06.071814+00:00', 0)
on conflict (id) do nothing;

insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('3abc77c5-0da2-4053-b976-4953163acde3', 'c972e74b-d9db-433f-ae66-b67ad36cf68f', 'aliexpress', '1005010071971664', 'FR', 'unknown', '111.99', 'EUR', 'https://fr.aliexpress.com/item/1005010071971664.html?pdp_npi=6%40dis%21EUR%21109.39%21109.39%21%21%21836.32%21836.32%21%402140f89017880153271091968e101c%2112000051034846693%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x4e5f002', '2026-09-25T10:00:01.506269+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-25T10:00:01.506269+00:00', 'listing', null, 0)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('4d97a453-a2a3-4ca5-9884-8fb9645734f4', '874dd313-8b3d-492f-87dd-d7aafac9a3d3', 'aliexpress', '1005005943980273', 'FR', 'unknown', '35.39', 'EUR', 'https://fr.aliexpress.com/item/1005005943980273.html?pdp_npi=6%40dis%21EUR%2166.13%2134.39%21%21%2174.43%2138.71%21%400b8ded7b17861253853298534e0eed%2112000036820835537%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xfd8e6de', '2026-09-24T09:43:09.94248+00:00', '2026-08-07T17:58:52.971+00:00', '2026-08-07T18:11:23.88837+00:00', '2026-09-24T09:43:09.94248+00:00', 'listing', null, 0)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('639703e3-7215-44a2-903a-75b93abf693d', 'ef3255dc-6932-4d12-bc41-f82cf7b59ccd', 'aliexpress', '1005012492130400', 'FR', 'unavailable', '71.99', 'EUR', 'https://fr.aliexpress.com/item/1005012492130400.html?pdp_npi=6%40dis%21EUR%2178.97%2177.39%21%21%21600.99%21588.97%21%402101611117892468422337285e0f79%2112000058507221769%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x75242c3', '2026-09-17T09:50:31.06378+00:00', '2026-09-12T21:16:35.759+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-27T10:21:37.053265+00:00', 'listing', null, 5)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('9799f940-8c58-483a-94c5-32c6d1aeba4f', 'b1b2c3d4-0002-4a11-9002-000000000001', 'aliexpress', '1005012529250656', 'FR', 'unknown', '67.69', 'EUR', 'https://fr.aliexpress.com/item/1005012529250656.html?pdp_npi=6%40dis%21EUR%21165.97%2166.39%21%21%211263.09%21505.25%21%40210152bd17892864393667487e0c5e%2112000058632930671%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x750ac1f', '2026-09-23T09:44:07.008271+00:00', '2026-09-13T08:05:55.347+00:00', '2026-09-13T10:29:27.439211+00:00', '2026-09-23T09:44:07.008271+00:00', 'listing', null, 0)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('9cb3e6df-2a18-444d-b846-1f009d0e5b95', 'efb3201d-a9df-465d-ac53-08e808c24b37', 'aliexpress', '1005009339067208', 'FR', 'unavailable', '27.59', 'EUR', 'https://fr.aliexpress.com/item/1005009339067208.html?pdp_npi=6%40dis%21EUR%2130.70%2128.99%21%21%21233.80%21220.79%21%4021013cc017860337181575707e1131%2112000048802627449%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xc778b57', '2026-08-20T05:24:53.303059+00:00', '2026-08-06T16:36:22.232+00:00', '2026-08-06T17:00:51.952923+00:00', '2026-09-27T10:21:32.623565+00:00', 'listing', null, 4)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('9d649a66-86ad-4292-8910-3a961288caa6', '2b40ceac-9df0-4299-b850-f7295c8014ea', 'aliexpress', '1005011668441288', 'FR', 'unknown', '87.99', 'EUR', 'https://fr.aliexpress.com/item/1005011668441288.html?pdp_npi=6%40dis%21EUR%21225.50%2185.69%21%21%211727.97%21656.63%21%402151fd2c17872064941582556e0d3c%2112000056197026850%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_x87eb3c7', '2026-09-24T09:43:14.598439+00:00', '2026-08-20T06:22:50.741+00:00', '2026-08-20T20:13:28.548823+00:00', '2026-09-24T09:43:14.598439+00:00', 'listing', null, 0)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('a316a034-9438-4e17-aa06-f33137d62685', 'c7b54a11-7a08-482f-9b42-dad3e2aa6ea5', 'aliexpress', '1005009295911662', 'FR', 'unavailable', '72.99', 'EUR', 'https://fr.aliexpress.com/item/1005009295911662.html?pdp_npi=6%40dis%21EUR%21151.44%2172.69%21%21%211157.80%21555.74%21%402151fd2c17880398542913600e0cd7%2112000048650970430%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe52d8af', '2026-09-11T09:19:29.780707+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-08-30T08:44:16.042101+00:00', '2026-09-27T10:21:33.936378+00:00', 'listing', null, 5)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('ec9fbbe9-e778-45a1-9f46-68a04b8fce52', 'bdd41502-68c9-4635-999e-635739bd8f56', 'aliexpress', '1005012878494123', 'FR', 'unknown', '140.69', 'EUR', 'https://fr.aliexpress.com/item/1005012878494123.html?pdp_npi=6%40dis%21EUR%21137.99%21137.99%21%21%21156.50%21156.50%21%402140d36117892477103907767e0e07%2112000059577999758%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xe47193f', '2026-09-24T09:43:19.565039+00:00', '2026-09-12T21:17:16.183+00:00', '2026-09-12T21:24:22.370411+00:00', '2026-09-24T09:43:19.565039+00:00', 'listing', null, 0)
on conflict (id) do nothing;
insert into public.component_bundle_market_offers (id, public_bundle_id, provider, external_product_id, country_code, availability_status, price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, created_at, updated_at, offer_scope, provider_variant_id, missing_product_streak)
values ('fb155e4d-fda7-4fcf-80a7-ed0f1cb71b28', 'f43e4a9c-b461-4be0-b497-8c1a7a45a30d', 'aliexpress', '1005008055581329', 'FR', 'unknown', '83.39', 'EUR', 'https://fr.aliexpress.com/item/1005008055581329.html?pdp_npi=6%40dis%21EUR%2182.40%2182.39%21%21%2192.74%2192.73%21%402151fce817861245800844132e109e%2112000043466893132%21affd%21%21%21%211%210%21', 'https://s.click.aliexpress.com/e/_xb47b9a8', '2026-09-24T09:43:16.510484+00:00', '2026-08-07T17:44:59.892+00:00', '2026-08-07T18:11:23.88837+00:00', '2026-09-24T09:43:16.510484+00:00', 'listing', null, 0)
on conflict (id) do nothing;

commit;
-- <<< SNAPSHOT DU CATALOGUE PUBLIC
