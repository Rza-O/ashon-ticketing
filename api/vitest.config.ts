import { defineConfig } from "vitest/config";

process.loadEnvFile(".env");

const testDatabaseUrl = new URL(process.env.DATABASE_URL!);
testDatabaseUrl.pathname = "/ashon_test";

export default defineConfig({
  test: {
    env: { DATABASE_URL: testDatabaseUrl.href },
  },
});
