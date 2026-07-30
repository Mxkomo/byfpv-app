import {
  closeReviewFixtureDatabase,
  seedReviewFixtures,
  verifyReviewFixtures,
} from "./review-fixtures.mjs";

try {
  await seedReviewFixtures();
  const fixtures = await verifyReviewFixtures();
  console.log(
    `Fixtures Review prêtes : ${fixtures.nominal.length} produits nominaux, ${fixtures.builderSupportFixtures.length} composants complémentaires et ${fixtures.scenarios.length} scénarios.`,
  );
} finally {
  await closeReviewFixtureDatabase();
}
