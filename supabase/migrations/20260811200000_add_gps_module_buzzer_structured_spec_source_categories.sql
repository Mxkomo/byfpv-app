begin;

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
      'buzzer'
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
      'buzzer-draft-v1'
    )
  );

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
      'buzzer'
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
      'buzzer-draft-v1'
    )
  );

commit;
