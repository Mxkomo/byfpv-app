begin;

alter table private.provider_product_spec_extractions
  drop constraint provider_product_spec_extractions_category_check;

alter table private.provider_product_spec_extractions
  add constraint provider_product_spec_extractions_category_check
  check (
    category in (
      'frame',
      'motor',
      'propeller',
      'battery',
      'esc',
      'flight-controller',
      'radio-receiver',
      'video-transmitter',
      'fpv-camera',
      'video-antenna',
      'gps-module',
      'buzzer'
    )
  );

commit;
