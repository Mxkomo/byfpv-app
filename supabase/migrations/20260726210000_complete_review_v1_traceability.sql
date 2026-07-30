begin;

alter table private.provider_products
  drop constraint provider_products_reviewed_category_check,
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
        'buzzer',
        'fc-esc-stack'
      )
    );

alter table private.provider_product_review_events
  drop constraint provider_product_review_events_previous_reviewed_category_check,
  drop constraint provider_product_review_events_next_reviewed_category_check,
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
        'buzzer',
        'fc-esc-stack'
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
        'buzzer',
        'fc-esc-stack'
      )
    );

alter table private.provider_product_structured_spec_source_events
  add constraint provider_product_structured_spec_source_events_id_product_key
    unique (id, provider_product_id);

alter table private.provider_product_publications
  add column structured_spec_source_event_id uuid,
  add constraint provider_product_publications_structured_source_event_fkey
    foreign key (structured_spec_source_event_id, provider_product_id)
    references private.provider_product_structured_spec_source_events(
      id,
      provider_product_id
    )
    on delete restrict;

create index provider_product_publications_structured_source_event_idx
  on private.provider_product_publications(structured_spec_source_event_id);

commit;
