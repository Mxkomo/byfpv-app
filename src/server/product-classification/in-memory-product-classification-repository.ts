import type {
  ProductClassificationRepository,
  ProviderProductForClassification,
} from "./product-classification-types";
import type { ProductClassificationResult } from "./fpv-product-classifier";

export type InMemoryClassifiedProviderProduct =
  ProviderProductForClassification & {
    classification: ProductClassificationResult | null;
    classifiedAt: Date | null;
  };

function cloneProduct(
  product: InMemoryClassifiedProviderProduct,
): InMemoryClassifiedProviderProduct {
  return {
    ...product,
    rawPayload: structuredClone(product.rawPayload),
    classification: product.classification
      ? structuredClone(product.classification)
      : null,
  };
}

export function createInMemoryProductClassificationRepository(
  initialProducts: ProviderProductForClassification[],
) {
  const products = new Map<string, InMemoryClassifiedProviderProduct>();

  for (const product of initialProducts) {
    products.set(product.id, {
      ...product,
      rawPayload: structuredClone(product.rawPayload),
      classification: null,
      classifiedAt: null,
    });
  }

  const repository: ProductClassificationRepository = {
    async getUnclassifiedProducts(input) {
      return Array.from(products.values())
        .filter(
          (product) =>
            product.classificationVersion === null ||
            product.classificationVersion !== input.classifierVersion,
        )
        .slice(0, input.limit)
        .map(cloneProduct);
    },

    async saveClassification(input) {
      const product = products.get(input.productId);

      if (!product) {
        return;
      }

      products.set(input.productId, {
        ...product,
        classification: structuredClone(input.result),
        classificationVersion: input.classifierVersion,
        classifiedAt: input.classifiedAt,
      });
    },
  };

  return {
    repository,
    get products() {
      return Array.from(products.values()).map(cloneProduct);
    },
  };
}
