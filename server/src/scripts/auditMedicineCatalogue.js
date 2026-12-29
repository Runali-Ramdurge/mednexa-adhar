import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';

const reportDirectory = path.resolve(process.cwd(), '..', 'reports');

const main = async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const medicines = await Medicine.find()
    .select('sku name genericName brand manufacturer strength dosageForm packSize sellingPriceMinor mrpMinor purchaseCostMinor priceSource priceVerifiedAt catalogStatus totalStockQuantity')
    .sort({ sku: 1 })
    .lean();

  const medicineIds = medicines.map((medicine) => medicine._id);
  const batchCounts = await InventoryBatch.aggregate([
    { $match: { medicine: { $in: medicineIds } } },
    { $group: { _id: '$medicine', count: { $sum: 1 }, currentQuantity: { $sum: '$currentQuantity' } } },
  ]);
  const batchMap = new Map(batchCounts.map((row) => [row._id.toString(), row]));

  const products = medicines.map((medicine) => {
    const batches = batchMap.get(medicine._id.toString()) || { count: 0, currentQuantity: 0 };
    return {
      sku: medicine.sku,
      name: medicine.name,
      catalogStatus: medicine.catalogStatus || 'LEGACY_UNCLASSIFIED',
      price: {
        sellingPriceMinor: medicine.sellingPriceMinor ?? null,
        mrpMinor: medicine.mrpMinor ?? null,
        purchaseCostMinor: medicine.purchaseCostMinor ?? null,
        source: medicine.priceSource || '',
        verifiedAt: medicine.priceVerifiedAt || null,
      },
      packSize: medicine.packSize || null,
      inventory: {
        productStockQuantity: medicine.totalStockQuantity || 0,
        batchCount: batches.count,
        batchCurrentQuantity: batches.currentQuantity,
      },
      missing: [
        !Number.isInteger(medicine.sellingPriceMinor) || medicine.sellingPriceMinor <= 0 ? 'verified-selling-price' : null,
        !Number.isInteger(medicine.mrpMinor) || medicine.mrpMinor <= 0 ? 'verified-mrp' : null,
        !Number.isInteger(medicine.purchaseCostMinor) || medicine.purchaseCostMinor <= 0 ? 'verified-purchase-cost' : null,
        !medicine.packSize || medicine.packSize === 'Pack not verified' ? 'verified-pack-size' : null,
        batches.count === 0 ? 'inventory-batch' : null,
      ].filter(Boolean),
    };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    database: mongoose.connection.name,
    totals: {
      products: products.length,
      productsWithPositiveSellingPrice: products.filter((p) => Number.isInteger(p.price.sellingPriceMinor) && p.price.sellingPriceMinor > 0).length,
      productsWithVerifiedPackSize: products.filter((p) => !p.missing.includes('verified-pack-size')).length,
      productsWithPurchaseCost: products.filter((p) => Number.isInteger(p.price.purchaseCostMinor) && p.price.purchaseCostMinor > 0).length,
      productsWithInventoryBatches: products.filter((p) => p.inventory.batchCount > 0).length,
      productsWithPositiveStock: products.filter((p) => p.inventory.productStockQuantity > 0).length,
    },
    products,
    policy: 'No prices, costs, pack sizes, batches, expiry dates, or stock quantities were inferred or fabricated by this audit.',
  };

  await fs.mkdir(reportDirectory, { recursive: true });
  const safeDatabaseName = mongoose.connection.name.replace(/[^a-z0-9_-]/gi, '_');
  const reportPath = path.join(reportDirectory, `medicine-catalogue-audit-${safeDatabaseName}.json`);
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ reportPath, totals: report.totals }));
};

main()
  .catch((error) => {
    console.error(`Medicine catalogue audit failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
