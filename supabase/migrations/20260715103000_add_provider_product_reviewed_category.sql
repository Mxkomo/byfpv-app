begin;

alter table private.provider_products
  add column reviewed_category text;

alter table private.provider_products
  add constraint provider_products_reviewed_category_check
    check (
      reviewed_category is null
      or reviewed_category in (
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

create index provider_products_reviewed_category_idx
  on private.provider_products(reviewed_category);

alter table private.provider_product_review_events
  add column previous_reviewed_category text,
  add column next_reviewed_category text;

alter table private.provider_product_review_events
  add constraint provider_product_review_events_previous_reviewed_category_check
    check (
      previous_reviewed_category is null
      or previous_reviewed_category in (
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
    ),
  add constraint provider_product_review_events_next_reviewed_category_check
    check (
      next_reviewed_category is null
      or next_reviewed_category in (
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
