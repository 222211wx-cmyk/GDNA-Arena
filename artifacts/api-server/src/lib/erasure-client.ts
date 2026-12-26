import type { PoolClient } from "pg";
import { logger } from "./logger";

/**
 * Production does not have every table the erasure touches, and a table that does not exist holds
 * nothing to erase. Reads, updates and deletes against one are logged and skipped. Every other
 * error, a missing column included, and any failed insert still aborts the erasure.
 */
export function skipMissingTables(client: PoolClient): PoolClient {
  const query = async (text: string, params?: unknown[]) => {
    if (!/^\s*(SELECT|DELETE|UPDATE)\b/i.test(text)) return client.query(text, params);
    await client.query("SAVEPOINT erasure_step");
    try {
      const result = await client.query(text, params);
      await client.query("RELEASE SAVEPOINT erasure_step");
      return result;
    } catch (err) {
      if ((err as { code?: string }).code !== "42P01") throw err;
      await client.query("ROLLBACK TO SAVEPOINT erasure_step");
      logger.warn(`Account erasure skipped a step: ${(err as Error).message}`);
      return { rows: [], rowCount: 0 };
    }
  };
  return { query } as unknown as PoolClient;
}
