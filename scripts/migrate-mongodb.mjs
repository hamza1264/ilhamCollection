import { randomBytes } from "node:crypto";
import envLoader from "@next/env";
import { MongoClient } from "mongodb";

const { loadEnvConfig } = envLoader;
loadEnvConfig(process.cwd());

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in your local environment.`);
  }
  return value;
}

function endpointKey(uri) {
  try {
    const parsed = new URL(uri);
    return `${parsed.protocol}//${parsed.host.toLowerCase()}`;
  } catch {
    return uri.trim();
  }
}

function migrationDatabaseName(prefix) {
  const timestamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  return `${prefix}_${timestamp}_${randomBytes(3).toString("hex")}`;
}

function getCollectionInfos(database) {
  return database
    .listCollections({}, { nameOnly: false })
    .toArray()
    .then((collections) =>
      collections.filter((collection) => !collection.name.startsWith("system."))
    );
}

async function getDocumentCounts(database, collectionInfos) {
  const counts = new Map();
  for (const info of collectionInfos) {
    counts.set(
      info.name,
      await database.collection(info.name).countDocuments({})
    );
  }
  return counts;
}

function assertCountsMatch(expected, actual, databaseLabel) {
  for (const [collectionName, count] of expected) {
    if (actual.get(collectionName) !== count) {
      throw new Error(
        `Document count mismatch in ${databaseLabel}.${collectionName}.`
      );
    }
  }
}

function safeErrorMessage(error, secretUris) {
  let message = error instanceof Error ? error.message : String(error);
  for (const uri of secretUris) {
    if (uri) message = message.split(uri).join("[redacted MongoDB URI]");
  }
  return message;
}

function getIndexOptions(index) {
  const options = { ...index };
  delete options.key;
  delete options.v;
  delete options.ns;
  delete options.background;
  return options;
}

async function copyDatabase(sourceDatabase, targetDatabase, collectionInfos) {
  const regularCollections = collectionInfos.filter(
    (info) => info.type !== "view"
  );
  const views = collectionInfos.filter((info) => info.type === "view");

  for (const info of regularCollections) {
    const options = { ...info.options };
    delete options.uuid;
    if (options.encryptedFields) {
      throw new Error(
        `Encrypted collection "${info.name}" needs a dedicated migration process.`
      );
    }

    const targetCollection = await targetDatabase.createCollection(
      info.name,
      options
    );
    const sourceCollection = sourceDatabase.collection(info.name);
    const cursor = sourceCollection.find({}).batchSize(500);
    let batch = [];

    for await (const document of cursor) {
      batch.push(document);
      if (batch.length === 500) {
        await targetCollection.insertMany(batch);
        batch = [];
      }
    }

    if (batch.length > 0) {
      await targetCollection.insertMany(batch);
    }

    const indexes = await sourceCollection.indexes();
    for (const index of indexes) {
      if (index.name !== "_id_") {
        await targetCollection.createIndex(
          index.key,
          getIndexOptions(index)
        );
      }
    }
  }

  for (const info of views) {
    const options = {
      viewOn: info.options.viewOn,
      pipeline: info.options.pipeline,
    };
    if (info.options.collation) {
      options.collation = info.options.collation;
    }
    await targetDatabase.createCollection(info.name, options);
  }
}

async function main() {
  if (!process.argv.includes("--confirm-replace")) {
    throw new Error(
      "This replaces the target database. Review the migration plan, then rerun with --confirm-replace."
    );
  }

  const sourceUri = requiredEnvironmentValue("OLD_MONGODB_URI");
  const sourceName = requiredEnvironmentValue("OLD_MONGODB_DB_NAME");
  const targetUri = requiredEnvironmentValue("MONGODB_URI");
  const targetName = requiredEnvironmentValue("MONGODB_DB_NAME");

  if (
    endpointKey(sourceUri) === endpointKey(targetUri) &&
    sourceName === targetName
  ) {
    throw new Error("Source and target point to the same MongoDB database.");
  }

  const sourceClient = new MongoClient(sourceUri, {
    serverSelectionTimeoutMS: 15_000,
  });
  const targetClient = new MongoClient(targetUri, {
    serverSelectionTimeoutMS: 15_000,
  });

  let stagingName;
  let backupName;
  try {
    await Promise.all([sourceClient.connect(), targetClient.connect()]);

    const sourceDatabase = sourceClient.db(sourceName);
    const targetDatabase = targetClient.db(targetName);
    const sourceCollections = await getCollectionInfos(sourceDatabase);
    const sourceCounts = await getDocumentCounts(
      sourceDatabase,
      sourceCollections
    );
    const sourceDocumentCount = [...sourceCounts.values()].reduce(
      (total, count) => total + count,
      0
    );
    if (sourceDocumentCount === 0) {
      throw new Error(
        "The source database has no documents; target replacement was cancelled."
      );
    }

    const targetCollections = await getCollectionInfos(targetDatabase);
    const targetCounts = await getDocumentCounts(
      targetDatabase,
      targetCollections
    );
    const targetDocumentCount = [...targetCounts.values()].reduce(
      (total, count) => total + count,
      0
    );

    stagingName = migrationDatabaseName("migration_stage");
    const stagingDatabase = targetClient.db(stagingName);
    await copyDatabase(sourceDatabase, stagingDatabase, sourceCollections);
    const stagedCollections = await getCollectionInfos(stagingDatabase);
    const stagedCounts = await getDocumentCounts(
      stagingDatabase,
      stagedCollections
    );
    assertCountsMatch(sourceCounts, stagedCounts, "staging database");

    if (targetCollections.length > 0) {
      backupName = migrationDatabaseName("migration_backup");
      const backupDatabase = targetClient.db(backupName);
      await copyDatabase(targetDatabase, backupDatabase, targetCollections);
      const backupCollections = await getCollectionInfos(backupDatabase);
      const backupCounts = await getDocumentCounts(
        backupDatabase,
        backupCollections
      );
      assertCountsMatch(targetCounts, backupCounts, "target backup");
    }

    await targetDatabase.dropDatabase();
    await copyDatabase(stagingDatabase, targetDatabase, stagedCollections);
    const migratedCollections = await getCollectionInfos(targetDatabase);
    const migratedCounts = await getDocumentCounts(
      targetDatabase,
      migratedCollections
    );
    assertCountsMatch(sourceCounts, migratedCounts, "new target database");

    await stagingDatabase.dropDatabase();
    console.log(
      `Migration complete: copied ${sourceDocumentCount} documents from ${sourceName} to ${targetName}.`
    );
    console.log(
      `Source collections: ${sourceCollections.length}; target backup: ${
        backupName ?? "not needed (target was empty)"
      }.`
    );
  } catch (error) {
    console.error(
      `MongoDB migration failed: ${safeErrorMessage(error, [
        sourceUri,
        targetUri,
      ])}`
    );
    if (backupName) {
      console.error(`The target backup is preserved as "${backupName}".`);
    }
    if (stagingName) {
      console.error(`The staging database is preserved as "${stagingName}".`);
    }
    process.exitCode = 1;
  } finally {
    await Promise.all([sourceClient.close(), targetClient.close()]);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
