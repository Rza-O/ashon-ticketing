import { defineConfig } from "vitest/config";

// Inside Docker the address comes from docker-compose.yml, so there is no .env file.
if (!process.env.DATABASE_URL) process.loadEnvFile(".env");

const testDatabaseUrl = new URL(process.env.DATABASE_URL!);
testDatabaseUrl.pathname = "/ashon_test";

export default defineConfig({
  test: {
    env: { DATABASE_URL: testDatabaseUrl.href },
  },
});
