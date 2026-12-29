import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Medicine } from '../models/Medicine.js';
import { MedicineCategory } from '../models/MedicineCategory.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { Supplier } from '../models/Supplier.js';

const isDryRun = process.argv.includes('--dry-run');
const DEMO_DB_PATTERN = /^adhar_demo(?:[_-].*)?$/i;
const DEMO_LABEL = 'DEMO DATA - Illustrative price and synthetic stock; not for real dispensing';

const databaseNameFromUri = (uri) => {
  const normalized = uri.replace(/^mongodb(?:\+srv)?:\/\//, 'http://');
  return new URL(normalized).pathname.replace(/^\//, '').split('?')[0];
};

const numberFromSku = (sku) => {
  let hash = 0;
  for (const char of sku) hash = (hash * 31 + char.charCodeAt(0)) % 1000;
  return hash;
};

const demoPrice = (medicine) => {
  const base = 500 + (numberFromSku(medicine.sku) * 37);
  const formFactor = ['Injection', 'Inhaler', 'Drops'].includes(medicine.dosageForm) ? 3 : 1;
  return Math.max(100, Math.round((base * formFactor) / 10) * 10);
};

const demoPackSize = (medicine) => {
  if (medicine.packSize && medicine.packSize !== 'Pack not verified') return medicine.packSize;
  if (medicine.dosageForm === 'Syrup' || medicine.dosageForm === 'Suspension') return '100 mL bottle (DEMO)';
  if (medicine.dosageForm === 'Injection') return '1 vial (DEMO presentation)';
  if (medicine.dosageForm === 'Cream' || medicine.dosageForm === 'Gel' || medicine.dosageForm === 'Ointment') return '20 g tube (DEMO)';
  if (medicine.dosageForm === 'Drops') return '10 mL bottle (DEMO)';
  if (medicine.dosageForm === 'Inhaler') return '1 inhaler (DEMO presentation)';
  if (medicine.dosageForm === 'Other') return '1 unit (DEMO presentation)';
  return '10 units (DEMO pack)';
};

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Demo seeding is disabled in production.');
  const databaseName = databaseNameFromUri(env.MONGODB_URI);
  if (!isDryRun && !process.env.ENABLE_ADHAR_DEMO_SEED?.toLowerCase().includes('true')) {
    throw new Error('Demo seeding requires ENABLE_ADHAR_DEMO_SEED=true.');
  }
  if (!isDryRun && !DEMO_DB_PATTERN.test(databaseName)) {
    throw new Error(`Refusing to seed database '${databaseName}'. Use an isolated database named adhar_demo or adhar_demo_*.`);
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  let medicines = await Medicine.find({ sku: { $regex: /^(DEV-|REF-)/ } }).sort({ sku: 1 });
  let sourceConnection = null;

  // A fresh demo database has no catalogue yet. Read only product/category
  // definitions from the existing development database; never copy users,
  // orders, payments, invoices, deliveries, prescriptions, or audit records.
  if (medicines.length === 0) {
    const sourceUri = process.env.ADHAR_SOURCE_URI;
    if (!sourceUri) throw new Error('Fresh demo database requires ADHAR_SOURCE_URI pointing to the development catalogue source.');
    const sourceDatabase = databaseNameFromUri(sourceUri);
    if (sourceDatabase === databaseName) throw new Error('ADHAR_SOURCE_URI must reference a database different from the demo database.');
    sourceConnection = await mongoose.createConnection(sourceUri, { serverSelectionTimeoutMS: 5000 }).asPromise();
    const SourceMedicine = sourceConnection.model('Medicine', Medicine.schema);
    const SourceCategory = sourceConnection.model('MedicineCategory', MedicineCategory.schema);
    const sourceMedicines = await SourceMedicine.find({ sku: { $regex: /^(DEV-|REF-)/ } }).sort({ sku: 1 }).lean();
    const sourceCategories = await SourceCategory.find().lean();
    const categoryIds = new Map();
    for (const sourceCategory of sourceCategories) {
      if (isDryRun) {
        categoryIds.set(sourceCategory._id.toString(), sourceCategory._id);
      } else {
        const targetCategory = await MedicineCategory.findOneAndUpdate(
          { slug: sourceCategory.slug },
          { $setOnInsert: { name: sourceCategory.name, slug: sourceCategory.slug, description: sourceCategory.description || 'Development demo category.' } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        categoryIds.set(sourceCategory._id.toString(), targetCategory._id);
      }
    }
    if (isDryRun) {
      medicines = sourceMedicines.map((medicine) => ({ ...medicine, category: categoryIds.get(medicine.category?.toString()) || medicine.category }));
    } else {
      for (const sourceMedicine of sourceMedicines) {
        const { _id, createdAt, updatedAt, category, ...definition } = sourceMedicine;
        const targetCategory = categoryIds.get(category?.toString());
        if (!targetCategory) continue;
        await Medicine.updateOne({ sku: definition.sku }, { $setOnInsert: { ...definition, category: targetCategory } }, { upsert: true, runValidators: true });
      }
      medicines = await Medicine.find({ sku: { $regex: /^(DEV-|REF-)/ } }).sort({ sku: 1 });
    }
  }
  const skipped = await Medicine.countDocuments({ sku: { $not: /^(DEV-|REF-)/ } });
  const candidates = medicines.map((medicine) => ({
    sku: medicine.sku,
    name: medicine.name,
    priceMinor: demoPrice(medicine),
    mrpMinor: Math.round(demoPrice(medicine) * 1.2),
    purchaseCostMinor: Math.round(demoPrice(medicine) * 0.6),
    packSize: demoPackSize(medicine),
    stockQuantity: medicine.dosageForm === 'Injection' || medicine.prescriptionRequired ? 20 : 50,
    currentStatus: medicine.catalogStatus || 'LEGACY_UNCLASSIFIED',
  }));

  const summary = {
    dryRun: isDryRun,
    databaseName,
    matchedExistingDemoProducts: candidates.length,
    skippedNonDemoProducts: skipped,
    plannedProductUpdates: candidates.length,
    plannedBatches: candidates.length,
    plannedSyntheticUnits: candidates.reduce((sum, item) => sum + item.stockQuantity, 0),
    label: DEMO_LABEL,
  };
  console.log(JSON.stringify(summary));
  if (isDryRun) {
    if (sourceConnection) await sourceConnection.close();
    return;
  }

  const supplier = await Supplier.findOneAndUpdate(
    { name: 'DEMO-SYNTHETIC-SUPPLIER' },
    { $setOnInsert: { name: 'DEMO-SYNTHETIC-SUPPLIER', contactPerson: 'DEMO ONLY', email: 'demo.invalid', phone: 'DEMO ONLY', address: 'Synthetic development fixture - not a real supplier', isActive: false } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const seededAt = new Date();
  for (const item of candidates) {
    const medicine = medicines.find((entry) => entry.sku === item.sku);
    medicine.catalogStatus = 'DEVELOPMENT';
    medicine.sellingPriceMinor = item.priceMinor;
    medicine.mrpMinor = item.mrpMinor;
    medicine.purchaseCostMinor = item.purchaseCostMinor;
    medicine.packSize = item.packSize;
    medicine.priceCurrency = 'INR';
    medicine.priceSource = 'DEMO_FIXTURE';
    medicine.priceVerifiedAt = null;
    medicine.verificationNotes = DEMO_LABEL;
    medicine.demoData = { isDemo: true, label: DEMO_LABEL, source: 'DEMO_FIXTURE', seededAt };
    await medicine.save();

    const batchNumber = `DEMO-${item.sku}-01`;
    const expiryDate = new Date(seededAt);
    expiryDate.setMonth(expiryDate.getMonth() + 18);
    await InventoryBatch.findOneAndUpdate(
      { medicine: medicine._id, batchNumber },
      { $setOnInsert: { medicine: medicine._id, supplier: supplier._id, batchNumber, purchaseCostMinor: item.purchaseCostMinor, sellingPriceMinor: item.priceMinor, receivedQuantity: item.stockQuantity, currentQuantity: item.stockQuantity, purchaseDate: seededAt, expiryDate, status: 'ACTIVE', demoData: { isDemo: true, label: DEMO_LABEL, source: 'DEMO_FIXTURE', seededAt } } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    medicine.totalStockQuantity = await InventoryBatch.aggregate([
      { $match: { medicine: medicine._id, status: 'ACTIVE', expiryDate: { $gt: new Date() } } },
      { $group: { _id: null, total: { $sum: '$currentQuantity' } } },
    ]).then(([row]) => row?.total || 0);
    await medicine.save();
  }
  if (sourceConnection) await sourceConnection.close();
};

main().catch((error) => {
  console.error(`Demo catalogue seed failed: ${error.message}`);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect().catch(() => {});
});
