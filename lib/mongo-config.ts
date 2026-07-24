export function resolveMongoDatabaseName(input: {
  uri: string;
  override?: string | undefined;
  nodeEnv?: string | undefined;
}): string {
  const override = input.override?.trim();
  if (override) return override;

  const uriDatabaseName = databaseNameFromMongoUri(input.uri);
  if (uriDatabaseName) return uriDatabaseName;

  if (input.nodeEnv === "production") {
    throw new Error("MongoDB database name is required in MONGODB_URI path or MONGODB_DB");
  }

  return "mahalla_fix";
}

export function mongoUriHasDatabaseName(uri: string | undefined): boolean {
  return Boolean(uri && databaseNameFromMongoUri(uri));
}

function databaseNameFromMongoUri(uri: string): string | null {
  const withoutQuery = uri.split("?")[0] ?? uri;
  const protocolSeparator = withoutQuery.indexOf("://");
  if (protocolSeparator < 0) return null;

  const pathStart = withoutQuery.indexOf("/", protocolSeparator + 3);
  if (pathStart < 0) return null;

  const rawName = withoutQuery.slice(pathStart + 1).split("/")[0]?.trim();
  if (!rawName) return null;

  try {
    return decodeURIComponent(rawName);
  } catch {
    return rawName;
  }
}
