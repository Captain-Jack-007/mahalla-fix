import "./load-env";
import { closeMongoClient, getDb } from "../lib/db";

try {
  const db = await getDb();
  await db.command({ ping: 1 });

  console.log(`MongoDB connection OK for database "${db.databaseName}".`);
} finally {
  await closeMongoClient();
}
