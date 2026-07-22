import type { Sql, TransactionSql } from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FlightControllerPublicationRepository } from "./flight-controller-publication-types";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  autonomous: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("postgres", async (importOriginal) => ({
  ...(await importOriginal<typeof import("postgres")>()),
  default: mocks.connect,
}));

vi.mock("../component-publication/postgres-component-publication-repository", () => ({
  createPostgresComponentPublicationRepository: mocks.autonomous,
  createPostgresComponentPublicationTransactionRepository: mocks.transaction,
}));

import {
  createPostgresFlightControllerPublicationRepository,
  createPostgresFlightControllerPublicationTransactionRepository,
} from "./postgres-flight-controller-publication-repository";

function repository(name: string): FlightControllerPublicationRepository {
  return {
    async withTransaction() {
      throw new Error(`${name} sentinel`);
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.autonomous.mockReturnValue(repository("autonomous"));
  mocks.transaction.mockReturnValue(repository("transaction"));
});

describe("postgres flight controller publication repository factories", () => {
  it("reuses injected Sql and the common publication foundation", () => {
    const sql = { begin: vi.fn(), end: vi.fn() } as unknown as Sql;
    const config = { databaseUrl: "postgres://not-contacted.test/byfpv" };

    const result = createPostgresFlightControllerPublicationRepository({
      config,
      sql,
    });

    expect(result).toBe(mocks.autonomous.mock.results[0]?.value);
    expect(mocks.autonomous.mock.calls[0]?.[0]).toMatchObject({ config, sql });
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(sql.end).not.toHaveBeenCalled();
  });

  it("reuses exact TransactionSql without connection, begin, or end", () => {
    const effects = { begin: vi.fn(), end: vi.fn() };
    const transaction = effects as unknown as TransactionSql;

    const result =
      createPostgresFlightControllerPublicationTransactionRepository({
        transaction,
      });

    expect(result).toBe(mocks.transaction.mock.results[0]?.value);
    expect(mocks.transaction.mock.calls[0]?.[0]).toMatchObject({ transaction });
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(effects.begin).not.toHaveBeenCalled();
    expect(effects.end).not.toHaveBeenCalled();
  });

  it("configures flight-controller and validates all 13 public specifications", () => {
    createPostgresFlightControllerPublicationTransactionRepository({
      transaction: {} as TransactionSql,
    });
    const configuration = mocks.transaction.mock.calls[0]?.[0].configuration;
    const specifications = {
      controller_type: "standalone",
      mcu: "F405",
      gyro: "BMI270",
      uart_count: 5,
      motor_output_count: 8,
      min_battery_cells: 3,
      max_battery_cells: 6,
      mount_pattern_mm: "30.5x30.5",
      firmware: "Betaflight",
      has_osd: true,
      blackbox_storage_mb: 16,
      has_barometer: false,
      fc_weight_grams: 8.2,
    };

    expect(configuration.category).toBe("flight-controller");
    expect(configuration.parsePublicSpecifications(specifications)).toEqual(
      specifications,
    );
    expect(() => configuration.parsePublicSpecifications({ mcu: "F405" }))
      .toThrowError(expect.objectContaining({ code: "invalid-database-data" }));
  });

  it("exposes no market-offer or price operation", () => {
    createPostgresFlightControllerPublicationTransactionRepository({
      transaction: {} as TransactionSql,
    });
    const configuration = mocks.transaction.mock.calls[0]?.[0].configuration;
    expect(Object.keys(configuration).join(" ")).not.toMatch(/market|offer|price/i);
  });
});
