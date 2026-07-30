begin;

update private.provider_products
set
  classification_category = null,
  classification_confidence = null
where
  (classification_category is null)
  <>
  (classification_confidence is null);

alter table private.provider_products
  add constraint provider_products_classification_category_confidence_pair_check
  check (
    (classification_category is null)
    =
    (classification_confidence is null)
  );

commit;
