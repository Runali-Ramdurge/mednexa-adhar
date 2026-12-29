import mongoose from 'mongoose';
import { Medicine } from '../models/Medicine.js';
import { MedicineCategory } from '../models/MedicineCategory.js';
import { Supplier } from '../models/Supplier.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';

const populateAllMedicineStocks = async () => {
  try {
    if (env.NODE_ENV === 'production' || process.env.ALLOW_CATALOG_STOCK_REPAIR !== 'true') {
      throw new Error('This legacy stock population script is disabled. Use the validated stock-receipt workflow with explicit approval.');
    }
    await mongoose.connect(env.MONGODB_URI);
    console.log('✅ Connected to MongoDB.');

    // 1. Get or create Admin user for transaction actor
    let admin = await User.findOne({ role: 'STORE_ADMIN' });
    if (!admin) throw new Error('An existing STORE_ADMIN account is required; this script will not create credentials.');

    // 2. Ensure standard categories
    const categoriesData = [
      { name: 'Pain Relief & Analgesics', slug: 'pain-relief', icon: 'Pill', description: 'Pain relief, headache, joint pain, muscle aches, and fever medicines' },
      { name: 'Antibiotics & Anti-infectives', slug: 'antibiotics', icon: 'ShieldAlert', description: 'Broad-spectrum prescription antibiotics and anti-infectives' },
      { name: 'Cardiac & Blood Pressure', slug: 'cardiac-care', icon: 'Heart', description: 'Hypertension, cholesterol, and cardiovascular health management' },
      { name: 'Diabetes Management', slug: 'diabetes-care', icon: 'Activity', description: 'Blood glucose regulators, insulin, and diabetic care' },
      { name: 'Digestive Health & Antacids', slug: 'digestive-health', icon: 'Sparkles', description: 'Acidity, indigestion, GERD, and gut health' },
      { name: 'Vitamins & Supplements', slug: 'vitamins-supplements', icon: 'Sun', description: 'Daily multivitamins, Calcium, Vitamin D3, B12, and minerals' },
      { name: 'Respiratory & Cough Cold', slug: 'respiratory-cough-cold', icon: 'Wind', description: 'Cough syrups, anti-allergics, and decongestants' },
      { name: 'First Aid & Antiseptics', slug: 'first-aid-antiseptics', icon: 'Bandage', description: 'Wound care, antiseptic liquids, creams, and bandaging' },
      { name: 'Skin Care & Dermatology', slug: 'skin-care-dermatology', icon: 'Smile', description: 'Antifungal creams, moisturizing lotions, and skin treatments' },
    ];

    const categoryMap = {};
    for (const cat of categoriesData) {
      let existing = await MedicineCategory.findOne({ slug: cat.slug });
      if (!existing) {
        existing = await MedicineCategory.create(cat);
      }
      categoryMap[cat.slug] = existing._id;
    }
    console.log(`✅ Verified ${Object.keys(categoryMap).length} categories.`);

    // 3. Ensure standard suppliers
    try {
      await mongoose.connection.db.collection('suppliers').dropIndex('supplierCode_1');
      console.log('🧹 Dropped obsolete supplierCode_1 index.');
    } catch (e) {}

    try {
      await mongoose.connection.db.collection('inventorytransactions').dropIndex('transactionNumber_1');
      console.log('🧹 Dropped obsolete transactionNumber_1 index.');
    } catch (e) {}

    const suppliersData = [
      {
        name: 'Apex Pharma Distributors Ltd',
        contactPerson: 'Vikram Joshi',
        email: 'orders@apexpharma.in',
        phone: '+91 98111 22334',
        address: 'Plot 45, Peenya Industrial Area Phase 2, Bengaluru',
        gstin: '29AAACA1234B1Z2',
        drugLicenseNumber: 'DL-20B/9988/2024',
        isActive: true,
      },
      {
        name: 'MedLife Healthcare Wholesale LLP',
        contactPerson: 'Sunil Mehta',
        email: 'supply@medlifehealth.in',
        phone: '+91 98222 33445',
        address: 'B-12, MIDC Industrial Zone, Andheri East, Mumbai',
        gstin: '27AABCM5678C1Z1',
        drugLicenseNumber: 'DL-20B/4455/2025',
        isActive: true,
      },
      {
        name: 'Sun MediCorp Logistics',
        contactPerson: 'Dr. Ramesh Reddy',
        email: 'contact@sunmedicorp.com',
        phone: '+91 98333 44556',
        address: 'Sy No 78, Genome Valley, Shamirpet, Hyderabad',
        gstin: '36AAECS9876D1Z9',
        drugLicenseNumber: 'DL-20B/7766/2025',
        isActive: true,
      },
    ];

    const supplierMap = [];
    for (const sup of suppliersData) {
      let existing = await Supplier.findOne({ name: sup.name });
      if (!existing) {
        existing = await Supplier.create(sup);
      }
      supplierMap.push(existing);
    }
    console.log(`✅ Verified ${supplierMap.length} licensed pharmaceutical suppliers.`);

    // 4. Clean up any malformed legacy medicines where category was saved as a string
    const malformed = await mongoose.connection.db.collection('medicines').find({
      $or: [
        { category: { $type: 'string' } },
        { sku: { $regex: /^OTC-/ } }
      ]
    }).toArray();

    if (malformed.length > 0) {
      const idsToDelete = malformed.map(m => m._id);
      await mongoose.connection.db.collection('medicines').deleteMany({ _id: { $in: idsToDelete } });
      await mongoose.connection.db.collection('inventorybatches').deleteMany({ medicine: { $in: idsToDelete } });
      await mongoose.connection.db.collection('inventorytransactions').deleteMany({ medicine: { $in: idsToDelete } });
      console.log(`🧹 Cleaned up ${malformed.length} legacy/malformed medicine records.`);
    }

    // 5. Complete Medicine Catalogue with realistic stock batches
    const catalog = [
      // --- Pain Relief & Analgesics ---
      {
        name: 'Paracetamol 650 mg (Dolo-650)',
        brand: 'Micro Labs',
        genericName: 'Paracetamol',
        category: categoryMap['pain-relief'],
        manufacturer: 'Micro Labs Ltd',
        strength: '650 mg',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-DOLO-650',
        barcode: '8901117012345',
        sellingPriceMinor: 3450, // ₹34.50
        purchaseCostMinor: 2200, // ₹22.00
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'DL26B01', qty: 150, monthsExpiry: 24, supplierIdx: 0 },
          { batchNumber: 'DL26B02', qty: 100, monthsExpiry: 30, supplierIdx: 0 },
        ],
      },
      {
        name: 'Combiflam Tablet',
        brand: 'Sanofi',
        genericName: 'Ibuprofen (400mg) + Paracetamol (325mg)',
        category: categoryMap['pain-relief'],
        manufacturer: 'Sanofi India Ltd',
        strength: '400 mg + 325 mg',
        dosageForm: 'Tablet',
        packSize: '20 Tablets/Strip',
        sku: 'MED-COMB-400',
        barcode: '8901117012346',
        sellingPriceMinor: 4850, // ₹48.50
        purchaseCostMinor: 3200,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 15,
        batches: [
          { batchNumber: 'CB26A01', qty: 120, monthsExpiry: 22, supplierIdx: 1 },
        ],
      },
      {
        name: 'Volini Pain Relief Gel 30g',
        brand: 'Sun Pharma',
        genericName: 'Diclofenac Diethylamine + Virgin Linseed Oil + Methyl Salicylate + Menthol',
        category: categoryMap['pain-relief'],
        manufacturer: 'Sun Pharmaceutical Industries',
        strength: '30 g',
        dosageForm: 'Gel',
        packSize: '30 g Tube',
        sku: 'MED-VOL-30G',
        barcode: '8901117012347',
        sellingPriceMinor: 14500, // ₹145.00
        purchaseCostMinor: 10200,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 10,
        batches: [
          { batchNumber: 'VOL26F01', qty: 75, monthsExpiry: 20, supplierIdx: 0 },
        ],
      },

      // --- Antibiotics & Anti-infectives ---
      {
        name: 'Augmentin 625 Duo Tablet',
        brand: 'GSK',
        genericName: 'Amoxicillin (500mg) + Potassium Clavulanate (125mg)',
        category: categoryMap['antibiotics'],
        manufacturer: 'GlaxoSmithKline Pharmaceuticals',
        strength: '625 mg',
        dosageForm: 'Tablet',
        packSize: '10 Tablets/Strip',
        sku: 'MED-AUG-625',
        barcode: '8901117022341',
        sellingPriceMinor: 20500, // ₹205.00
        purchaseCostMinor: 15500,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 25,
        batches: [
          { batchNumber: 'AUG26X01', qty: 90, monthsExpiry: 18, supplierIdx: 1 },
          { batchNumber: 'AUG26X02', qty: 60, monthsExpiry: 26, supplierIdx: 1 },
        ],
      },
      {
        name: 'Azee 500 Tablet',
        brand: 'Cipla',
        genericName: 'Azithromycin',
        category: categoryMap['antibiotics'],
        manufacturer: 'Cipla Ltd',
        strength: '500 mg',
        dosageForm: 'Tablet',
        packSize: '5 Tablets/Strip',
        sku: 'MED-AZEE-500',
        barcode: '8901117022342',
        sellingPriceMinor: 12200, // ₹122.00
        purchaseCostMinor: 8800,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 15,
        batches: [
          { batchNumber: 'AZ26H01', qty: 80, monthsExpiry: 22, supplierIdx: 2 },
        ],
      },
      {
        name: 'Cifran 500 Tablet',
        brand: 'Sun Pharma',
        genericName: 'Ciprofloxacin',
        category: categoryMap['antibiotics'],
        manufacturer: 'Sun Pharmaceutical Industries',
        strength: '500 mg',
        dosageForm: 'Tablet',
        packSize: '10 Tablets/Strip',
        sku: 'MED-CIF-500',
        barcode: '8901117022343',
        sellingPriceMinor: 9500, // ₹95.00
        purchaseCostMinor: 6800,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 15,
        batches: [
          { batchNumber: 'CF26J03', qty: 70, monthsExpiry: 24, supplierIdx: 0 },
        ],
      },

      // --- Cardiac & Blood Pressure ---
      {
        name: 'Telma 40 Tablet',
        brand: 'Glenmark',
        genericName: 'Telmisartan',
        category: categoryMap['cardiac-care'],
        manufacturer: 'Glenmark Pharmaceuticals',
        strength: '40 mg',
        dosageForm: 'Tablet',
        packSize: '30 Tablets/Pack',
        sku: 'MED-TEL-40',
        barcode: '8901117032341',
        sellingPriceMinor: 24500, // ₹245.00
        purchaseCostMinor: 18000,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'TEL26A02', qty: 110, monthsExpiry: 24, supplierIdx: 0 },
        ],
      },
      {
        name: 'Amlokind 5 Tablet',
        brand: 'Mankind',
        genericName: 'Amlodipine',
        category: categoryMap['cardiac-care'],
        manufacturer: 'Mankind Pharma Ltd',
        strength: '5 mg',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-AMLO-5',
        barcode: '8901117032342',
        sellingPriceMinor: 3800, // ₹38.00
        purchaseCostMinor: 2600,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'AK26K01', qty: 140, monthsExpiry: 28, supplierIdx: 1 },
        ],
      },
      {
        name: 'Atorva 20 Tablet',
        brand: 'Zydus',
        genericName: 'Atorvastatin',
        category: categoryMap['cardiac-care'],
        manufacturer: 'Zydus Lifesciences',
        strength: '20 mg',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-ATOR-20',
        barcode: '8901117032343',
        sellingPriceMinor: 16800, // ₹168.00
        purchaseCostMinor: 12000,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 15,
        batches: [
          { batchNumber: 'AT26L04', qty: 95, monthsExpiry: 26, supplierIdx: 2 },
        ],
      },

      // --- Diabetes Management ---
      {
        name: 'Glycomet-GP 1 Tablet',
        brand: 'USV',
        genericName: 'Glimepiride (1mg) + Metformin (500mg)',
        category: categoryMap['diabetes-care'],
        manufacturer: 'USV Private Ltd',
        strength: '1 mg + 500 mg',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-GLYC-GP1',
        barcode: '8901117042341',
        sellingPriceMinor: 11500, // ₹115.00
        purchaseCostMinor: 8200,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 25,
        batches: [
          { batchNumber: 'GL26M01', qty: 130, monthsExpiry: 24, supplierIdx: 0 },
        ],
      },
      {
        name: 'Metformin 500 mg Tablet',
        brand: 'Torrent',
        genericName: 'Metformin Hydrochloride',
        category: categoryMap['diabetes-care'],
        manufacturer: 'Torrent Pharmaceuticals',
        strength: '500 mg',
        dosageForm: 'Tablet',
        packSize: '20 Tablets/Strip',
        sku: 'MED-MET-500',
        barcode: '8901117042342',
        sellingPriceMinor: 4200, // ₹42.00
        purchaseCostMinor: 2800,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 30,
        batches: [
          { batchNumber: 'MT26N02', qty: 160, monthsExpiry: 28, supplierIdx: 1 },
        ],
      },

      // --- Digestive Health & Antacids ---
      {
        name: 'Pan-D Capsule',
        brand: 'Alkem',
        genericName: 'Pantoprazole (40mg) + Domperidone (30mg)',
        category: categoryMap['digestive-health'],
        manufacturer: 'Alkem Laboratories Ltd',
        strength: '40 mg / 30 mg',
        dosageForm: 'Capsule',
        packSize: '15 Capsules/Strip',
        sku: 'MED-PAND-40',
        barcode: '8901117052341',
        sellingPriceMinor: 19500, // ₹195.00
        purchaseCostMinor: 14000,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'PAND26C04', qty: 120, monthsExpiry: 22, supplierIdx: 0 },
        ],
      },
      {
        name: 'Gelusil MPS Antacid Liquid 200ml',
        brand: 'Pfizer',
        genericName: 'Aluminium Hydroxide + Magnesium Hydroxide + Simethicone',
        category: categoryMap['digestive-health'],
        manufacturer: 'Pfizer Ltd',
        strength: '200 ml',
        dosageForm: 'Syrup',
        packSize: '200 ml Bottle',
        sku: 'MED-GEL-200',
        barcode: '8901117052342',
        sellingPriceMinor: 13200, // ₹132.00
        purchaseCostMinor: 9400,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 12,
        batches: [
          { batchNumber: 'GL26P01', qty: 85, monthsExpiry: 18, supplierIdx: 1 },
        ],
      },
      {
        name: 'Digene Acidity Relief Chewable Tablets (Mint)',
        brand: 'Abbott',
        genericName: 'Dried Aluminium Hydroxide + Magnesium Aluminium Silicate + Simethicone',
        category: categoryMap['digestive-health'],
        manufacturer: 'Abbott Healthcare',
        strength: 'Chewable',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-DIG-MINT',
        barcode: '8901117052343',
        sellingPriceMinor: 2600, // ₹26.00
        purchaseCostMinor: 1800,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 30,
        batches: [
          { batchNumber: 'DG26Q03', qty: 200, monthsExpiry: 26, supplierIdx: 0 },
        ],
      },

      // --- Vitamins & Supplements ---
      {
        name: 'Shelcal 500 Tablet',
        brand: 'Torrent',
        genericName: 'Calcium (500mg) + Vitamin D3 (250 IU)',
        category: categoryMap['vitamins-supplements'],
        manufacturer: 'Torrent Pharmaceuticals',
        strength: '500 mg + 250 IU',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-SHELC-500',
        barcode: '8901117062341',
        sellingPriceMinor: 13500, // ₹135.00
        purchaseCostMinor: 9500,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'SH26D05', qty: 110, monthsExpiry: 26, supplierIdx: 1 },
        ],
      },
      {
        name: 'Becosules Z Capsule',
        brand: 'Pfizer',
        genericName: 'B-Complex Forte with Vitamin C and Zinc',
        category: categoryMap['vitamins-supplements'],
        manufacturer: 'Pfizer Ltd',
        strength: 'Standard Forte',
        dosageForm: 'Capsule',
        packSize: '20 Capsules/Strip',
        sku: 'MED-BECO-Z',
        barcode: '8901117062342',
        sellingPriceMinor: 5200, // ₹52.00
        purchaseCostMinor: 3700,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 25,
        batches: [
          { batchNumber: 'BC26R01', qty: 175, monthsExpiry: 24, supplierIdx: 0 },
        ],
      },
      {
        name: 'Limcee 500mg Chewable Tablet (Orange)',
        brand: 'Abbott',
        genericName: 'Vitamin C (Ascorbic Acid)',
        category: categoryMap['vitamins-supplements'],
        manufacturer: 'Abbott Healthcare',
        strength: '500 mg',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-LIM-500',
        barcode: '8901117062343',
        sellingPriceMinor: 2450, // ₹24.50
        purchaseCostMinor: 1650,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 30,
        batches: [
          { batchNumber: 'LM26S02', qty: 220, monthsExpiry: 28, supplierIdx: 2 },
        ],
      },

      // --- Respiratory & Cough Cold ---
      {
        name: 'Ascoril D Plus Syrup',
        brand: 'Glenmark',
        genericName: 'Dextromethorphan + Phenylephrine + Chlorpheniramine',
        category: categoryMap['respiratory-cough-cold'],
        manufacturer: 'Glenmark Pharmaceuticals',
        strength: '100 ml',
        dosageForm: 'Syrup',
        packSize: '100 ml Bottle',
        sku: 'MED-ASC-100',
        barcode: '8901117072341',
        sellingPriceMinor: 14800, // ₹148.00
        purchaseCostMinor: 10500,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 15,
        batches: [
          { batchNumber: 'ASC26E06', qty: 85, monthsExpiry: 20, supplierIdx: 0 },
        ],
      },
      {
        name: 'Levocet 5mg Tablet',
        brand: 'Hetero',
        genericName: 'Levocetirizine',
        category: categoryMap['respiratory-cough-cold'],
        manufacturer: 'Hetero Healthcare Ltd',
        strength: '5 mg',
        dosageForm: 'Tablet',
        packSize: '10 Tablets/Strip',
        sku: 'MED-LEVO-5',
        barcode: '8901117072342',
        sellingPriceMinor: 5800, // ₹58.00
        purchaseCostMinor: 4000,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'LC26T01', qty: 140, monthsExpiry: 24, supplierIdx: 1 },
        ],
      },

      // --- First Aid & Antiseptics ---
      {
        name: 'Betadine 10% Antiseptic Ointment 20g',
        brand: 'Win-Medicare',
        genericName: 'Povidone Iodine (10% w/w)',
        category: categoryMap['first-aid-antiseptics'],
        manufacturer: 'Win-Medicare Pvt Ltd',
        strength: '10% w/w',
        dosageForm: 'Ointment',
        packSize: '20 g Tube',
        sku: 'MED-BETA-20G',
        barcode: '8901117082341',
        sellingPriceMinor: 11800, // ₹118.00
        purchaseCostMinor: 8400,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 10,
        batches: [
          { batchNumber: 'BT26U01', qty: 8, monthsExpiry: 22, supplierIdx: 0 }, // 8 <= 10 (triggers low stock alert)
        ],
      },
      {
        name: 'Dettol Antiseptic Liquid 100ml',
        brand: 'Reckitt',
        genericName: 'Chloroxylenol (4.8% w/v)',
        category: categoryMap['first-aid-antiseptics'],
        manufacturer: 'Reckitt Benckiser India',
        strength: '100 ml',
        dosageForm: 'Drops',
        packSize: '100 ml Bottle',
        sku: 'MED-DET-100ML',
        barcode: '8901117082342',
        sellingPriceMinor: 4200, // ₹42.00
        purchaseCostMinor: 3100,
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 20,
        batches: [
          { batchNumber: 'DT26V02', qty: 150, monthsExpiry: 36, supplierIdx: 2 },
        ],
      },

      // --- Skin Care & Dermatology ---
      {
        name: 'Candid Total Plus Cream 15g',
        brand: 'Glenmark',
        genericName: 'Clobetasol (0.05%) + Ofloxacin (0.75%) + Ornidazole (2%) + Terbinafine (1%)',
        category: categoryMap['skin-care-dermatology'],
        manufacturer: 'Glenmark Pharmaceuticals',
        strength: '15 g',
        dosageForm: 'Cream',
        packSize: '15 g Tube',
        sku: 'MED-CAND-15G',
        barcode: '8901117092341',
        sellingPriceMinor: 10800, // ₹108.00
        purchaseCostMinor: 7600,
        taxRatePercent: 12,
        prescriptionRequired: true,
        lowStockThreshold: 10,
        batches: [
          { batchNumber: 'CN26W01', qty: 45, monthsExpiry: 20, supplierIdx: 0 },
          { batchNumber: 'CN26-EXP', qty: 12, monthsExpiry: 1, supplierIdx: 0 }, // Expiring in ~30 days (triggers near-expiry alert)
        ],
      },
    ];

    console.log(`📦 Processing ${catalog.length} medicines and generating batch stocks...`);

    let totalStockAcrossAll = 0;
    let totalBatchesCreated = 0;

    for (const item of catalog) {
      const { batches, ...medProps } = item;

      // 1. Calculate total stock from all batches
      const totalStock = batches.reduce((acc, b) => acc + b.qty, 0);

      // 2. Find or create medicine
      let medicine = await Medicine.findOne({ sku: medProps.sku });
      if (!medicine) {
        medicine = await Medicine.create({
          ...medProps,
          totalStockQuantity: totalStock,
          isActive: true,
        });
        console.log(`   + Created Medicine: ${medicine.name} [${medicine.sku}]`);
      } else {
        // Update fields and set totalStockQuantity
        medicine.name = medProps.name;
        medicine.brand = medProps.brand;
        medicine.genericName = medProps.genericName;
        medicine.category = medProps.category;
        medicine.manufacturer = medProps.manufacturer;
        medicine.strength = medProps.strength;
        medicine.dosageForm = medProps.dosageForm;
        medicine.packSize = medProps.packSize;
        medicine.sellingPriceMinor = medProps.sellingPriceMinor;
        medicine.purchaseCostMinor = medProps.purchaseCostMinor;
        medicine.taxRatePercent = medProps.taxRatePercent;
        medicine.prescriptionRequired = medProps.prescriptionRequired;
        medicine.lowStockThreshold = medProps.lowStockThreshold;
        medicine.totalStockQuantity = totalStock;
        medicine.isActive = true;
        await medicine.save();
        console.log(`   ~ Updated Medicine: ${medicine.name} [${medicine.sku}] (Stock: ${totalStock})`);
      }

      totalStockAcrossAll += totalStock;

      // 3. Create or update each batch
      for (const b of batches) {
        const supplier = supplierMap[b.supplierIdx] || supplierMap[0];
        const expiryDate = new Date();
        expiryDate.setMonth(expiryDate.getMonth() + b.monthsExpiry);

        let batch = await InventoryBatch.findOne({
          batchNumber: b.batchNumber,
          medicine: medicine._id,
        });

        if (!batch) {
          batch = await InventoryBatch.create({
            batchNumber: b.batchNumber,
            medicine: medicine._id,
            supplier: supplier._id,
            purchaseCostMinor: medProps.purchaseCostMinor,
            sellingPriceMinor: medProps.sellingPriceMinor,
            mrpMinor: Math.round(medProps.sellingPriceMinor * 1.15),
            receivedQuantity: b.qty,
            currentQuantity: b.qty,
            expiryDate: expiryDate,
            status: 'ACTIVE',
          });

          // Create ledger transaction
          await InventoryTransaction.create({
            transactionType: 'RECEIPT',
            referenceId: `GRN-${b.batchNumber}`,
            referenceType: 'StockReceipt',
            medicine: medicine._id,
            batch: batch._id,
            batchNumber: b.batchNumber,
            quantityChange: b.qty,
            balanceAfter: b.qty,
            reason: 'Initial supplier stock receipt and warehouse intake',
            actor: admin._id,
          });

          totalBatchesCreated++;
        } else {
          batch.currentQuantity = b.qty;
          batch.receivedQuantity = b.qty;
          batch.expiryDate = expiryDate;
          batch.status = 'ACTIVE';
          await batch.save();
        }
      }
    }

    console.log('\n======================================================');
    console.log(`🎉 SUCCESS: Fully populated all medicine stocks!`);
    console.log(`   - Total Medicines: ${catalog.length}`);
    console.log(`   - Total Stock Units: ${totalStockAcrossAll}`);
    console.log(`   - Active Inventory Batches: ${totalBatchesCreated}`);
    console.log('======================================================\n');

  } catch (error) {
    console.error('❌ Failed to populate medicine stocks:', error);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

populateAllMedicineStocks();
