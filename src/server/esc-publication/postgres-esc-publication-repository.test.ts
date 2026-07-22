import type { Sql, TransactionSql } from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EscPublicationRepository } from "./esc-publication-types";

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
  createPostgresEscPublicationRepository,
  createPostgresEscPublicationTransactionRepository,
} from "./postgres-esc-publication-repository";

function repository(name: string): EscPublicationRepository {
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

describe("postgres esc publication repository factories", () => {
  it("reuses the supplied Sql and common publication foundation", () => {
    const sql = { begin: vi.fn(), end: vi.fn() } as unknown as Sql;
    const config = { databaseUrl: "postgres://not-contacted.test/byfpv" };

    const result = createPostgresEscPublicationRepository({ config, sql });

    expect(result).toBe(mocks.autonomous.mock.results[0]?.value);
    expect(mocks.autonomous).toHaveBeenCalledOnce();
    expect(mocks.autonomous.mock.calls[0]?.[0]).toMatchObject({ config, sql });
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(sql.end).not.toHaveBeenCalled();
  });

  it("reuses the exact TransactionSql without begin, end, or postgres", () => {
    const effects = {
      begin: vi.fn(),
      end: vi.fn(),
    };
    const transaction = effects as unknown as TransactionSql;

    const result = createPostgresEscPublicationTransactionRepository({ transaction });

    expect(result).toBe(mocks.transaction.mock.results[0]?.value);
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.transaction.mock.calls[0]?.[0]).toMatchObject({ transaction });
    expect(mocks.connect).not.toHaveBeenCalled();
    expect(effects.begin).not.toHaveBeenCalled();
    expect(effects.end).not.toHaveBeenCalled();
  });

  it("configures only category esc and the canonical specification parser", () => {
    const transaction = {} as TransactionSql;
    createPostgresEscPublicationTransactionRepository({ transaction });

    const configuration = mocks.transaction.mock.calls[0]?.[0].configuration;
    expect(configuration.category).toBe("esc");
    expect(
      configuration.parsePublicSpecifications({
        esc_type: "4in1",
        motor_output_count: 4,
        continuous_current_amps: 60,
        burst_current_amps: 80,
        min_battery_cells: 3,
        max_battery_cells: 6,
        mount_pattern_mm: "30.5x30.5",
        firmware: "BLHeli_32",
        power_connector_type: "XT60",
        esc_weight_grams: 17.5,
      }),
    ).toMatchObject({ esc_type: "4in1", motor_output_count: 4 });
    expect(() =>
      configuration.parsePublicSpecifications({ esc_type: "4in1" }),
    ).toThrowError(expect.objectContaining({ code: "invalid-database-data" }));
  });

  it("does not expose any market-offer operation", () => {
    createPostgresEscPublicationTransactionRepository({ transaction: {} as TransactionSql });
    const configuration = mocks.transaction.mock.calls[0]?.[0].configuration;
    expect(Object.keys(configuration).join(" ")).not.toMatch(/market|offer|price/i);
  });
});
