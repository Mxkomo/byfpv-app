import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import {
  createInMemoryComponentPublicationRepository,
  type ComponentPublicationMemoryTransaction,
} from "../component-publication";
import type {
  ProviderProductPublication,
  ProviderProductPublicationEvent,
} from "../provider-product-publication";
import type {
  FramePublicationPublicCategory,
  FramePublicationPublicComponent,
  FramePublicationRepository,
  FramePublicationSlugConflict,
  FramePublicationSource,
  FramePublicationTransaction,
} from "./frame-publication-types";

type FailureMode = "component" | "publication" | "event" | "repository" | null;

function cloneSpecifications(
  specifications: FrameSpecifications,
): FrameSpecifications {
  return {
    ...specifications,
    motor_mount_patterns_mm: [...specifications.motor_mount_patterns_mm],
    stack_mount_patterns_mm: [...specifications.stack_mount_patterns_mm],
    camera_widths_mm: specifications.camera_widths_mm
      ? [...specifications.camera_widths_mm]
      : null,
  };
}

function cloneSource(source: FramePublicationSource): FramePublicationSource {
  return {
    providerProduct: {
      ...source.providerProduct,
      classification: source.providerProduct.classification
        ? { ...source.providerProduct.classification }
        : null,
    },
    extraction: source.extraction
      ? source.extraction.category === "frame"
        ? {
            ...source.extraction,
            specifications: {
              supportedPropSizeIn:
                source.extraction.specifications.supportedPropSizeIn
                  ? {
                      ...source.extraction.specifications.supportedPropSizeIn,
                    }
                  : undefined,
              wheelbaseMm: source.extraction.specifications.wheelbaseMm
                ? { ...source.extraction.specifications.wheelbaseMm }
                : undefined,
            },
          }
        : { ...source.extraction }
      : null,
  };
}

function cloneComponent(
  component: FramePublicationPublicComponent,
): FramePublicationPublicComponent {
  return {
    ...component,
    specifications: cloneSpecifications(component.specifications),
  };
}

function toFrameTransaction(
  transaction: ComponentPublicationMemoryTransaction<
    FramePublicationSource,
    FrameSpecifications
  >,
  foundationFailureError: unknown,
): FramePublicationTransaction {
  return {
    publicationRepository: transaction.publicationRepository,
    lockProviderProductForPublication(input) {
      return transaction.lockProviderProductForPublication(input);
    },
    async getFramePublicationSource(input) {
      const source = await transaction.getPublicationSource({
        providerProductId: input.providerProductId,
      });

      if (!source) {
        return null;
      }

      const cloned = cloneSource(source);

      if (
        cloned.extraction &&
        cloned.extraction.extractorVersion !== input.extractorVersion
      ) {
        return {
          providerProduct: cloned.providerProduct,
          extraction: null,
        };
      }

      return cloned;
    },
    getPublicationByProviderProductId(input) {
      return transaction.getPublicationByProviderProductId(input);
    },
    async getPublicCategoryBySlug(input) {
      const category = await transaction.getPublicCategoryBySlug(input);

      return category?.slug === "frame"
        ? { id: category.id, slug: "frame" }
        : null;
    },
    findPublicComponentSlugConflict(input) {
      return transaction.findPublicComponentSlugConflict(input);
    },
    async createPublicComponent(input) {
      const component = await transaction.createPublicComponent(input);

      return cloneComponent({
        ...component,
        specifications: input.specifications,
      });
    },
    publishProviderProduct(input) {
      if (foundationFailureError !== undefined) {
        throw foundationFailureError;
      }

      return transaction.publishProviderProduct(input);
    },
  };
}

export function createInMemoryFramePublicationRepository({
  sources = [],
  categories = [{ id: "category-frame", slug: "frame" }],
  components = [],
  slugConflicts = [],
  publications = [],
  events = [],
  failAfterComponentCreate = null,
  foundationFailureError,
  transactionFailureError,
}: {
  sources?: readonly FramePublicationSource[];
  categories?: readonly FramePublicationPublicCategory[];
  components?: readonly FramePublicationPublicComponent[];
  slugConflicts?: readonly FramePublicationSlugConflict[];
  publications?: readonly ProviderProductPublication[];
  events?: readonly ProviderProductPublicationEvent[];
  failAfterComponentCreate?: FailureMode;
  foundationFailureError?: unknown;
  transactionFailureError?: unknown;
} = {}) {
  const memory = createInMemoryComponentPublicationRepository<
    FramePublicationSource,
    FrameSpecifications
  >({
    sources: sources.map(cloneSource),
    sourceId: (source) => source.providerProduct.id,
    categories,
    components: components.map(cloneComponent),
    slugConflicts,
    publications,
    events,
    failAfterComponentCreate,
  });

  const repository: FramePublicationRepository = {
    async withTransaction(operation) {
      if (transactionFailureError !== undefined) {
        throw transactionFailureError;
      }

      return memory.repository.withTransaction((transaction) =>
        operation(toFrameTransaction(transaction, foundationFailureError)),
      );
    },
  };

  return {
    repository,
    get components() {
      return memory.components.map((component) =>
        cloneComponent(component as FramePublicationPublicComponent),
      );
    },
    get publications() {
      return memory.publications;
    },
    get events() {
      return memory.events;
    },
    get operationLog() {
      return memory.operationLog;
    },
  };
}
