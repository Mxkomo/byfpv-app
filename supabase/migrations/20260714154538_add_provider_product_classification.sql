begin;

alter table private.provider_products
  add column classification_category text,
  add column classification_confidence text,
  add column classification_score integer,
  add column classification_reasons jsonb,
  add column classified_at timestamptz,
  add column classification_version text;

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
        'unknown'
      )
    ),
  add constraint provider_products_classification_confidence_check
    check (
      classification_confidence is null
      or classification_confidence in ('high', 'medium', 'low')
    ),
  add constraint provider_products_classification_score_check
    check (
      classification_score is null
      or classification_score between 0 and 100
    ),
  add constraint provider_products_classification_reasons_is_array
    check (
      classification_reasons is null
      or jsonb_typeof(classification_reasons) = 'array'
    ),
  add constraint provider_products_classification_version_not_blank
    check (
      classification_version is null
      or btrim(classification_version) <> ''
    );

create index provider_products_classification_version_idx
  on private.provider_products(classification_version);

create index provider_products_classification_category_idx
  on private.provider_products(classification_category);

commit;
