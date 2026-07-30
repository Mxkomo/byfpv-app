import {
  closeReviewFixtureDatabase,
  verifyReviewFixtures,
} from "./review-fixtures.mjs";

try {
  const fixtures = await verifyReviewFixtures();
  console.log(
    `Fixtures Review vérifiées : ${fixtures.nominal.length} produits nominaux complets, ${fixtures.builderSupportFixtures.length} composants complémentaires et ${fixtures.scenarios.length} scénarios.`,
  );
  console.log(
    `Configuration historique vérifiée : ${fixtures.historicalSavedConfiguration.builds[0].name}.`,
  );
  console.log(`Comptages SQL : ${JSON.stringify(fixtures.counts)}.`);
} finally {
  await closeReviewFixtureDatabase();
}
