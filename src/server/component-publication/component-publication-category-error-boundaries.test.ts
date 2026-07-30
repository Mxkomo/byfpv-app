import { describe, expect, it } from "vitest";
import {
  BatteryPublicationError,
  toSafeBatteryPublicationRepositoryError,
} from "../battery-publication/battery-publication-errors";
import {
  EscPublicationError,
  toSafeEscPublicationRepositoryError,
} from "../esc-publication/esc-publication-errors";
import {
  FlightControllerPublicationError,
  toSafeFlightControllerPublicationRepositoryError,
} from "../flight-controller-publication/flight-controller-publication-errors";
import {
  MotorPublicationError,
  toSafeMotorPublicationRepositoryError,
} from "../motor-publication/motor-publication-errors";
import {
  PropellerPublicationError,
  toSafePropellerPublicationRepositoryError,
} from "../propeller-publication/propeller-publication-errors";
import { ComponentPublicationError } from "./component-publication-errors";

const adapters = [
  {
    ErrorType: BatteryPublicationError,
    safe: toSafeBatteryPublicationRepositoryError,
    foreign: new MotorPublicationError("draft-not-ready", "foreign"),
  },
  {
    ErrorType: EscPublicationError,
    safe: toSafeEscPublicationRepositoryError,
    foreign: new MotorPublicationError("draft-not-ready", "foreign"),
  },
  {
    ErrorType: FlightControllerPublicationError,
    safe: toSafeFlightControllerPublicationRepositoryError,
    foreign: new MotorPublicationError("draft-not-ready", "foreign"),
  },
  {
    ErrorType: MotorPublicationError,
    safe: toSafeMotorPublicationRepositoryError,
    foreign: new PropellerPublicationError(
      "publication-not-ready",
      "foreign",
    ),
  },
  {
    ErrorType: PropellerPublicationError,
    safe: toSafePropellerPublicationRepositoryError,
    foreign: new MotorPublicationError("draft-not-ready", "foreign"),
  },
] as const;

describe("category publication repository error boundaries", () => {
  it.each(adapters)(
    "$ErrorType.name preserves its own errors and common foundation errors",
    ({ ErrorType, safe }) => {
      const categoryError = new ErrorType(
        "repository-error" as never,
        "safe category error",
      );
      const commonError = new ComponentPublicationError(
        "slug-conflict",
        "safe common error",
      );

      expect(safe(categoryError, "fallback")).toBe(categoryError);
      expect(safe(commonError, "fallback")).toBe(commonError);
    },
  );

  it.each(adapters)(
    "$ErrorType.name encapsulates errors owned by another category",
    ({ ErrorType, safe, foreign }) => {
      const result = safe(foreign, "safe fallback");

      expect(result).toBeInstanceOf(ErrorType);
      expect(result).not.toBe(foreign);
      expect(result).toMatchObject({
        code: "repository-error",
        message: "safe fallback",
      });
    },
  );

  it.each(adapters)(
    "$ErrorType.name never exposes an unknown PostgreSQL message",
    ({ safe }) => {
      const secret = "postgres://user:password@host/db SELECT private.secret";
      const result = safe(new Error(secret), "safe fallback");

      expect(result).toMatchObject({
        code: "repository-error",
        message: "safe fallback",
      });
      expect(result.message).not.toContain(secret);
    },
  );
});
