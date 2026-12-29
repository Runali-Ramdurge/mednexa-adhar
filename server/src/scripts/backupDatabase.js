import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
import { EJSON } from 'bson';
import { env } from '../config/env.js';

const backupRoot = path.resolve(process.cwd(), '..', 'backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(backupRoot, `adhar-${stamp}`);

const connect = async (uri = env.MONGODB_URI) => mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

const backup = async () => {
  await fs.mkdir(backupDir, { recursive: true });
  await connect();
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const manifest = { sourceDatabase: db.databaseName, createdAt: new Date().toISOString(), collections: [] };

  for (const info of collections) {
    const collection = db.collection(info.name);
    const documents = await collection.find({}).toArray();
    const indexes = await collection.listIndexes().toArray();
    await fs.writeFile(path.join(backupDir, `${info.name}.ejson`), EJSON.stringify(documents, null, 2));
    await fs.writeFile(path.join(backupDir, `${info.name}.indexes.ejson`), EJSON.stringify(indexes, null, 2));
    manifest.collections.push({ name: info.name, documents: documents.length, indexes: indexes.length });
  }
  await fs.writeFile(path.join(backupDir, 'manifest.ejson'), EJSON.stringify(manifest, null, 2));
  await mongoose.disconnect();
  console.log(JSON.stringify({ backupDir, database: manifest.sourceDatabase, collections: manifest.collections.length, documents: manifest.collections.reduce((sum, item) => sum + item.documents, 0) }));
};

const verify = async (directory) => {
  const manifest = EJSON.parse(await fs.readFile(path.join(directory, 'manifest.ejson'), 'utf8'));
  const sourceUri = env.MONGODB_URI;
  const parsed = new URL(sourceUri);
  const restoreDb = `${manifest.sourceDatabase}_restore_check_${Date.now()}`;
  parsed.pathname = `/${restoreDb}`;
  await connect(parsed.toString());
  const db = mongoose.connection.db;
  try {
    for (const item of manifest.collections) {
      const docs = EJSON.parse(await fs.readFile(path.join(directory, `${item.name}.ejson`), 'utf8'));
      const indexes = EJSON.parse(await fs.readFile(path.join(directory, `${item.name}.indexes.ejson`), 'utf8'));
      if (docs.length) await db.collection(item.name).insertMany(docs, { ordered: true });
      const restorableIndexes = indexes
        .filter((index) => index.name !== '_id_')
        .map(({ v, ns, ...index }) => index);
      if (restorableIndexes.length) await db.collection(item.name).createIndexes(restorableIndexes);
      const count = await db.collection(item.name).countDocuments();
      if (count !== docs.length) throw new Error(`Restore count mismatch for ${item.name}: expected ${docs.length}, got ${count}`);
    }
    console.log(JSON.stringify({ verified: true, restoredDatabase: restoreDb, collections: manifest.collections.length }));
  } finally {
    await db.dropDatabase();
    await mongoose.disconnect();
  }
};

const main = async () => {
  if (process.argv[2] === 'verify') await verify(process.argv[3]);
  else await backup();
};

main().catch(async (error) => {
  console.error(`Database backup operation failed: ${error.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
