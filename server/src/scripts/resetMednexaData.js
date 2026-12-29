import mongoose from 'mongoose';
import { env } from '../config/env.js';

export const ADHAR_COLLECTIONS = [
  'sales', 'deliveries', 'deliveryattempts', 'carts', 'auditlogs', 'idempotencyrecords',
  'suppliers', 'invoices', 'orders', 'prescriptionrecords', 'stockreceipts', 'payments',
  'inventorytransactions', 'medicines', 'medicinecategories', 'notifications', 'refunds',
  'reviews', 'inventorybatches', 'users',
];

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to reset a production database.');
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  const before = {};
  for (const name of ADHAR_COLLECTIONS) {
    before[name] = await db.collection(name).countDocuments();
    await db.collection(name).deleteMany({});
  }
  const after = {};
  for (const name of ADHAR_COLLECTIONS) after[name] = await db.collection(name).countDocuments();
  await mongoose.disconnect();
  console.log(JSON.stringify({ database: db.databaseName, cleared: ADHAR_COLLECTIONS, before, after }));
};

main().catch(async (error) => {
  console.error(`Adhar Generic Medicine Store reset failed: ${error.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
