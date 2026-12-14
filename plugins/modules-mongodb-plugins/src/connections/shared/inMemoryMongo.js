import { MongoMemoryServer } from "mongodb-memory-server";
import os from "node:os";
import { MongoClient } from "mongodb";

/**
 * Boots a `MongoMemoryServer`, returns `{ uri, mongoClient, db, cleanup }`.
 *
 * Test files call this in `beforeAll`, hand `uri` to the WorkflowAPI
 * connection config (as `databaseUri`), and call `cleanup` in `afterAll`.
 * `mongoClient` + `db` are exposed for tests that seed or assert directly
 * against the underlying Mongo state — independent from the engine's pooled
 * client from `getMongoDb`.
 *
 * Every driver client built under Jest passes `runtimeAdapters: { os }`: the
 * driver otherwise loads `os` with a dynamic import(), which Jest's CommonJS
 * runtime cannot run, and connects with an empty handshake (NODE-7832).
 */
export async function inMemoryMongo() {
  const server = await MongoMemoryServer.create();
  const uri = server.getUri();
  const mongoClient = new MongoClient(uri, { runtimeAdapters: { os } });
  await mongoClient.connect();
  const db = mongoClient.db();
  return {
    uri,
    mongoClient,
    db,
    cleanup: async () => {
      await mongoClient.close();
      await server.stop();
    },
  };
}

export default inMemoryMongo;
