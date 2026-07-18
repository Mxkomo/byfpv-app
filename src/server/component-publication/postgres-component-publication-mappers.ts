const COMPONENTS_SLUG_UNIQUE_CONSTRAINT = "components_slug_key";

export function isComponentPublicationComponentsSlugUniqueViolation(
  error: unknown,
) {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const postgresError = error as {
    code?: unknown;
    constraint?: unknown;
  };

  return (
    postgresError.code === "23505" &&
    postgresError.constraint === COMPONENTS_SLUG_UNIQUE_CONSTRAINT
  );
}
