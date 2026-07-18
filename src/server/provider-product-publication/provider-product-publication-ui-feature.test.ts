import { describe, expect, it } from "vitest";
import {
  canUseProviderProductWithdrawalUiFeature,
  isProviderProductPublicationUiFeatureEnabled,
  isProviderProductWithdrawalUiFeatureEnabled,
} from "./provider-product-publication-ui-feature";

describe("provider product publication and withdrawal UI feature gates", () => {
  it("disables withdrawal when the variable is absent", () => {
    expect(isProviderProductWithdrawalUiFeatureEnabled({})).toBe(false);
  });

  it("disables withdrawal for 0", () => {
    expect(
      isProviderProductWithdrawalUiFeatureEnabled({
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "0",
      }),
    ).toBe(false);
  });

  it("disables withdrawal for false", () => {
    expect(
      isProviderProductWithdrawalUiFeatureEnabled({
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "false",
      }),
    ).toBe(false);
  });

  it("enables withdrawal only for 1", () => {
    expect(
      isProviderProductWithdrawalUiFeatureEnabled({
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "1",
      }),
    ).toBe(true);
    expect(
      isProviderProductWithdrawalUiFeatureEnabled({
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "true",
      }),
    ).toBe(false);
  });

  it("allows withdrawal only when publication and withdrawal gates are both 1", () => {
    expect(
      canUseProviderProductWithdrawalUiFeature({
        PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED: "1",
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "1",
      }),
    ).toBe(true);
    expect(
      canUseProviderProductWithdrawalUiFeature({
        PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED: "0",
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "1",
      }),
    ).toBe(false);
    expect(
      canUseProviderProductWithdrawalUiFeature({
        PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED: "1",
        PROVIDER_PRODUCT_WITHDRAWAL_UI_ENABLED: "0",
      }),
    ).toBe(false);
  });

  it("keeps publication gate semantics unchanged", () => {
    expect(
      isProviderProductPublicationUiFeatureEnabled({
        PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED: "1",
      }),
    ).toBe(true);
    expect(
      isProviderProductPublicationUiFeatureEnabled({
        PROVIDER_PRODUCT_PUBLICATION_UI_ENABLED: "false",
      }),
    ).toBe(false);
  });
});
