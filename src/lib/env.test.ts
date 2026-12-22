import { describe, expect, it } from "vitest";
import { validateEnv } from "./env";

const validEnv: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://crm:crm_dev_password@localhost:5432/crm",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  R2_ACCOUNT_ID: "acc-123",
  R2_ACCESS_KEY_ID: "key-123",
  R2_SECRET_ACCESS_KEY: "secret-123",
  R2_BUCKET: "crm-files",
  RESEND_API_KEY: "re_123",
  EMAIL_FROM: "noreply@example.com",
  SEED_CEO_NAME: "CEO",
  SEED_CEO_EMAIL: "ceo@example.com",
  SEED_CEO_PASSWORD: "password12345",
};

describe("validateEnv", () => {
  it("accepts a complete, valid environment", () => {
    const parsed = validateEnv(validEnv);
    expect(parsed.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(parsed.BETTER_AUTH_SECRET).toBe(validEnv.BETTER_AUTH_SECRET);
  });

  it("throws when a required variable is missing", () => {
    const missingDb = { ...validEnv };
    delete missingDb.DATABASE_URL;

    expect(() => validateEnv(missingDb)).toThrow(
      /Invalid environment variables:[\s\S]*DATABASE_URL/,
    );
  });

  it("throws when BETTER_AUTH_SECRET is shorter than 32 characters", () => {
    expect(() =>
      validateEnv({ ...validEnv, BETTER_AUTH_SECRET: "too-short" }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });
});
