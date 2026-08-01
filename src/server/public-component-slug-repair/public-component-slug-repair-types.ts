export type PublicComponentSlugRepairInput = {
  componentId: string;
  providerProductId: string;
  publicationId: string;
  expectedOldSlug: string;
  newSlug: string;
  expectedBrand: string;
  expectedModel: string;
  expectedCategory: "motor";
  expectedStructuredSourceRevision: number;
  reason: string;
  createdBy: string;
};

export type PublicComponentSlugRepairComponent = {
  id: string;
  category: string;
  brand: string;
  model: string;
  slug: string;
  catalogStatus: string;
};

export type PublicComponentSlugRepairPublication = {
  id: string;
  providerProductId: string;
  publicComponentId: string | null;
  publicationStatus: string;
  structuredSourceRevision: number | null;
};

export type PublicComponentSlugAlias = {
  componentId: string;
  aliasSlug: string;
};

export type PublicComponentSlugRepairTransaction = {
  lockComponent(componentId: string): Promise<PublicComponentSlugRepairComponent | null>;
  lockSlugNamespaces(slugs: string[]): Promise<void>;
  getPublication(publicationId: string): Promise<PublicComponentSlugRepairPublication | null>;
  findComponentBySlug(slug: string): Promise<{ id: string } | null>;
  findAlias(slug: string): Promise<PublicComponentSlugAlias | null>;
  hasEquivalentIdentityEvent(input: PublicComponentSlugRepairInput): Promise<boolean>;
  updateCanonicalSlug(input: {
    componentId: string;
    expectedOldSlug: string;
    newSlug: string;
  }): Promise<void>;
  insertAlias(input: {
    componentId: string;
    aliasSlug: string;
    reason: string;
  }): Promise<void>;
  insertIdentityEvent(input: PublicComponentSlugRepairInput): Promise<void>;
};

export type PublicComponentSlugRepairRepository = {
  withTransaction<T>(
    operation: (transaction: PublicComponentSlugRepairTransaction) => Promise<T>,
  ): Promise<T>;
};

export type PublicComponentSlugRepairResult = {
  componentId: string;
  oldSlug: string;
  newSlug: string;
  changed: boolean;
  dryRun: boolean;
  publicationId: string;
  publicationStatus: "published";
  structuredSourceRevision: number;
};
