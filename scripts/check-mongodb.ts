import { getDb } from "../lib/db";

const db = await getDb();
await db.command({ ping: 1 });

console.log(`MongoDB connection OK for database "${db.databaseName}".`);
