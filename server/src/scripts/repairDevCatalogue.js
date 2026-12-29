import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { Supplier } from '../models/Supplier.js';

const FIXTURE_LABEL = 'DEVELOPMENT FIXTURE - synthetic price and stock; not for real dispensing';

const priceFor = (sku) => {
  let hash = 0;
  for (const character of sku) hash = (hash * 31 + character.charCodeAt(0)) % 900;
  return Math.max(1000, Math.round((1000 + hash * 25) / 10) * 10);
};

const packFor = (medicine) => {
  if (medicine.packSize && medicine.packSize !== 'Pack not verified') return medicine.packSize;
  if (['Syrup', 'Suspension'].includes(medicine.dosageForm)) return '100 mL bottle (DEVELOPMENT)';
  if (medicine.dosageForm === 'Injection') return '1 vial (DEVELOPMENT)';
  if (['Cream', 'Gel', 'Ointment'].includes(medicine.dosageForm)) return '20 g tube (DEVELOPMENT)';
  if (medicine.dosageForm === 'Drops') return '10 mL bottle (DEVELOPMENT)';
  if (medicine.dosageForm === 'Inhaler') return '1 inhaler (DEVELOPMENT)';
  return '10 units (DEVELOPMENT)';
};

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to repair a production catalogue.');
  if (String(process.env.ENABLE_ADHAR_DEV_FIXTURE).toLowerCase() !== 'true') {
    throw new Error('Set ENABLE_ADHAR_DEV_FIXTURE=true to apply synthetic development prices and stock.');
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const supplier = await Supplier.findOneAndUpdate(
    { name: 'DEVELOPMENT-FIXTURE-SUPPLIER' },
    { $setOnInsert: { name: 'DEVELOPMENT-FIXTURE-SUPPLIER', contactPerson: 'DEVELOPMENT ONLY', email: 'dev.invalid', phone: 'DEVELOPMENT ONLY', address: FIXTURE_LABEL, isActive: false } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const medicines = await Medicine.find({ isActive: true }).sort({ sku: 1 });
  const seededAt = new Date();
  let priced = 0;
  let batchesCreated = 0;

  for (const medicine of medicines) {
    const price = Number.isInteger(medicine.sellingPriceMinor) && medicine.sellingPriceMinor > 0
      ? medicine.sellingPriceMinor
      : priceFor(medicine.sku);
    const purchaseCost = Number.isInteger(medicine.purchaseCostMinor) && medicine.purchaseCostMinor > 0
      ? medicine.purchaseCostMinor
      : Math.max(100, Math.round(price * 0.65));

    medicine.sellingPriceMinor = price;
    medicine.mrpMinor = Number.isInteger(medicine.mrpMinor) && medicine.mrpMinor >= price
      ? medicine.mrpMinor
      : Math.round(price * 1.2);
    medicine.purchaseCostMinor = purchaseCost;
    medicine.packSize = packFor(medicine);
    medicine.priceCurrency = 'INR';
    medicine.priceSource = 'DEVELOPMENT_FIXTURE';
    medicine.priceVerifiedAt = null;
    medicine.catalogStatus = 'DEVELOPMENT';
    medicine.verificationNotes = FIXTURE_LABEL;
    medicine.demoData = { isDemo: true, label: FIXTURE_LABEL, source: 'DEVELOPMENT_FIXTURE', seededAt };
    await medicine.save();
    priced += 1;

    const activeBatch = await InventoryBatch.findOne({
      medicine: medicine._id,
      status: 'ACTIVE',
      currentQuantity: { $gt: 0 },
      expiryDate: { $gt: seededAt },
    }).sort({ expiryDate: 1 });

    if (activeBatch) {
      activeBatch.sellingPriceMinor = price;
      activeBatch.purchaseCostMinor = purchaseCost;
      await activeBatch.save();
      medicine.totalStockQuantity = await InventoryBatch.aggregate([
        { $match: { medicine: medicine._id, status: 'ACTIVE', currentQuantity: { $gt: 0 }, expiryDate: { $gt: seededAt } } },
        { $group: { _id: null, total: { $sum: '$currentQuantity' } } },
      ]).then(([row]) => row?.total || 0);
      await medicine.save();
      continue;
    }

    const quantity = ['Injection', 'Inhaler'].includes(medicine.dosageForm) ? 20 : 50;
    const expiryDate = new Date(seededAt);
    expiryDate.setFullYear(expiryDate.getFullYear() + 2);
    await InventoryBatch.create({
      batchNumber: `DEV-FIX-${medicine.sku}`,
      medicine: medicine._id,
      supplier: supplier._id,
      purchaseCostMinor: purchaseCost,
      sellingPriceMinor: price,
      receivedQuantity: quantity,
      currentQuantity: quantity,
      expiryDate,
      status: 'ACTIVE',
      demoData: { isDemo: true, label: FIXTURE_LABEL, source: 'DEVELOPMENT_FIXTURE', seededAt },
    });
    medicine.totalStockQuantity = quantity;
    await medicine.save();
    batchesCreated += 1;
  }

  console.log(JSON.stringify({ success: true, fixture: FIXTURE_LABEL, productsPriced: priced, batchesCreated }));
};

main().catch((error) => {
  console.error(`Development catalogue repair failed: ${error.message}`);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect().catch(() => {});
});
