import "./load-env";
import { closeMongoClient, ensureMongoIndexes } from "../lib/db";

try {
  await ensureMongoIndexes();

  console.log("MongoDB indexes are ready.");
} finally {
  await closeMongoClient();
}
