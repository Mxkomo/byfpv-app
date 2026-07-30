import {
  closeReviewFixtureDatabase,
  verifyPublishedReviewFixtures,
} from "./review-fixtures.mjs";

try {
  const fixtures = await verifyPublishedReviewFixtures();
  console.log(
    `Publications Review vérifiées : ${fixtures.nominalPublications.length} produits nominaux et ${fixtures.publishedBuilderSupport.length} composants complémentaires publiés.`,
  );
  console.log(`Comptages SQL : ${JSON.stringify(fixtures.counts)}.`);
} finally {
  await closeReviewFixtureDatabase();
}
