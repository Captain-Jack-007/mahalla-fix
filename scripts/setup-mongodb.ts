import { ensureMongoIndexes } from "../lib/db";

await ensureMongoIndexes();

console.log("MongoDB indexes are ready.");
