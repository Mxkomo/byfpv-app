begin;

alter table private.provider_products
  drop constraint provider_products_classification_category_check;

alter table private.provider_products
  add constraint provider_products_classification_category_check
    check (
      classification_category is null
      or classification_category in (
        'frame',
        'propeller',
        'motor',
        'battery',
        'esc',
        'flight-controller',
        'radio-receiver',
        'video-transmitter',
        'gps-module',
        'buzzer',
        'fpv-camera',
        'video-antenna',
        'fc-esc-stack',
        'unknown'
      )
    );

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
        'buzzer',
        'fc-esc-stack'
      )
    );

commit;
