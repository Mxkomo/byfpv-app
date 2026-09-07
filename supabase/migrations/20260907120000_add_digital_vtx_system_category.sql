begin;

-- New category: digital-vtx-system (integrated proprietary digital video
-- systems sold as a kit — DJI O4, Walksnail Avatar HD, HDZero when sold as
-- a bundle rather than as separate components). Infrastructure only: this
-- migration does not add the category to the builder's selectable slots
-- (BuilderComponentRouteSlug) — that's a separate, larger decision still
-- pending (replace vs. coexist with video-transmitter/video-antenna/
-- radio-receiver in a build).

insert into public.component_categories (
  slug,
  name,
  description
)
values
  (
    'digital-vtx-system',
    'Système vidéo numérique',
    'Système vidéo numérique propriétaire intégré (DJI O4, Walksnail Avatar HD, HDZero...) vendu en kit plutôt qu''en composants séparés.'
  )
on conflict (slug) do nothing;

-- private.provider_products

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
      'digital-vtx-system',
      'unknown'
    )
  );

alter table private.provider_products
  drop constraint provider_products_reviewed_category_check;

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
      'buzzer',
      'fc-esc-stack',
      'digital-vtx-system'
    )
  );

-- private.provider_product_review_events

alter table private.provider_product_review_events
  drop constraint provider_product_review_events_previous_reviewed_category_check;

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
      'buzzer',
      'fc-esc-stack',
      'digital-vtx-system'
    )
  );

alter table private.provider_product_review_events
  drop constraint provider_product_review_events_next_reviewed_category_check;

alter table private.provider_product_review_events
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
      'fc-esc-stack',
      'digital-vtx-system'
    )
  );

-- private.provider_product_spec_extractions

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
      'fc-esc-stack',
      'digital-vtx-system'
    )
  );

-- private.provider_product_structured_spec_sources

alter table private.provider_product_structured_spec_sources
  drop constraint provider_product_structured_spec_sources_category_check;

alter table private.provider_product_structured_spec_sources
  add constraint provider_product_structured_spec_sources_category_check
  check (
    category in (
      'fc-esc-stack',
      'flight-controller',
      'esc',
      'motor',
      'frame',
      'battery',
      'propeller',
      'fpv-camera',
      'video-transmitter',
      'video-antenna',
      'radio-receiver',
      'gps-module',
      'buzzer',
      'digital-vtx-system'
    )
  );

alter table private.provider_product_structured_spec_sources
  drop constraint provider_product_structured_spec_sources_version_check;

alter table private.provider_product_structured_spec_sources
  add constraint provider_product_structured_spec_sources_version_check
  check (
    source_version in (
      'fc-esc-stack-draft-v1',
      'flight-controller-draft-v1',
      'esc-draft-v1',
      'motor-draft-v1',
      'frame-draft-v1',
      'battery-draft-v1',
      'propeller-draft-v1',
      'fpv-camera-draft-v1',
      'video-transmitter-draft-v1',
      'video-antenna-draft-v1',
      'radio-receiver-draft-v1',
      'gps-module-draft-v1',
      'buzzer-draft-v1',
      'digital-vtx-system-draft-v1'
    )
  );

-- private.provider_product_structured_spec_source_events

alter table private.provider_product_structured_spec_source_events
  drop constraint provider_product_structured_spec_source_events_category_check;

alter table private.provider_product_structured_spec_source_events
  add constraint provider_product_structured_spec_source_events_category_check
  check (
    category in (
      'fc-esc-stack',
      'flight-controller',
      'esc',
      'motor',
      'frame',
      'battery',
      'propeller',
      'fpv-camera',
      'video-transmitter',
      'video-antenna',
      'radio-receiver',
      'gps-module',
      'buzzer',
      'digital-vtx-system'
    )
  );

alter table private.provider_product_structured_spec_source_events
  drop constraint provider_product_structured_spec_source_events_version_check;

alter table private.provider_product_structured_spec_source_events
  add constraint provider_product_structured_spec_source_events_version_check
  check (
    source_version in (
      'fc-esc-stack-draft-v1',
      'flight-controller-draft-v1',
      'esc-draft-v1',
      'motor-draft-v1',
      'frame-draft-v1',
      'battery-draft-v1',
      'propeller-draft-v1',
      'fpv-camera-draft-v1',
      'video-transmitter-draft-v1',
      'video-antenna-draft-v1',
      'radio-receiver-draft-v1',
      'gps-module-draft-v1',
      'buzzer-draft-v1',
      'digital-vtx-system-draft-v1'
    )
  );

-- Backfill digital_vtx_mount_patterns_mm (new nullable Frame field) on every
-- existing frame row: FrameSpecificationsSchema requires the key present
-- (nullable, not optional) — same pattern as when frame_weight_grams,
-- camera_widths_mm and frame_format were added.
update public.components
set specifications = specifications || '{"digital_vtx_mount_patterns_mm": null}'::jsonb
where category_id = (select id from public.component_categories where slug = 'frame')
  and not (specifications ? 'digital_vtx_mount_patterns_mm');

commit;
