import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { MedicineCategory } from '../models/MedicineCategory.js';
import { Supplier } from '../models/Supplier.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { logger } from '../utils/logger.js';

const seedDevData = async () => {
  if (env.NODE_ENV === 'production') {
    logger.error('CRITICAL: Seed utility cannot be executed in production environment!');
    process.exit(1);
  }

  try {
    await connectDB();
    logger.info('Connected to MongoDB for development seeding...');

    // 1. Ensure Store Settings
    let settings = await StoreSettings.findOne();
    if (!settings) {
      settings = await StoreSettings.create({
        storeName: 'Adhar Generic Medicine Store',
        legalName: '',
        gstin: '',
        drugLicenseNumber: '',
        phone: '98228 66075',
        email: '',
        address: {
          street: 'Near Bus Stop, Navbhag Road',
          city: 'Kurundwad',
          state: 'Maharashtra',
          postalCode: '416106',
          country: 'India',
        },
        defaultTaxRatePercent: 12,
        deliveryFeeMinor: 4000,
        freeDeliveryThresholdMinor: 50000,
      });
      logger.info('Store settings initialized.');
    }

    // 2. Provision Canonical Roles Users (development-only credentials)
    const devPassword = 'Password@123';

    let admin = await User.findOne({ email: 'admin@adhar.store' });
    if (!admin) {
      admin = await User.create({
        name: 'Store Administrator',
        email: 'admin@adhar.store',
        passwordHash: devPassword,
        role: 'STORE_ADMIN',
        phone: '+91 98765 00001',
        isActive: true,
      });
      logger.info('Created dev Store Admin: admin@adhar.store');
    }

    let customer = await User.findOne({ email: 'customer@example.com' });
    if (!customer) {
      customer = await User.create({
        name: 'Rahul Sharma',
        email: 'customer@example.com',
        passwordHash: devPassword,
        role: 'CUSTOMER',
        phone: '+91 98765 00002',
        isActive: true,
        addresses: [
          {
            recipientName: 'Rahul Sharma',
            phone: '+91 98765 00002',
            street: 'Flat 402, Green Glen Layout, Bellandur',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560103',
            isDefault: true,
          },
        ],
      });
      logger.info('Created dev Customer: customer@example.com');
    }

    let deliveryPerson = await User.findOne({ email: 'delivery@adhar.store' });
    if (!deliveryPerson) {
      deliveryPerson = await User.create({
        name: 'Suresh Kumar',
        email: 'delivery@adhar.store',
        passwordHash: devPassword,
        role: 'DELIVERY_PERSON',
        phone: '+91 98765 00003',
        vehicleType: 'Motorcycle',
        vehicleNumber: 'KA-01-AB-1234',
        deliveryStatus: 'IDLE',
        isActive: true,
      });
      logger.info('Created dev Delivery Person: delivery@adhar.store');
    }

    // 3. Categories
    const categoriesData = [
      { name: 'Pain Relief & Analgesics', slug: 'pain-relief', icon: 'Pill', description: 'Headache, joint pain, muscle aches, and fever medicines' },
      { name: 'Antibiotics & Anti-infectives', slug: 'antibiotics', icon: 'ShieldAlert', description: 'Broad-spectrum antibiotics requiring prescription' },
      { name: 'Cardiac & Blood Pressure', slug: 'cardiac-care', icon: 'Heart', description: 'Hypertension, cholesterol, and heart health management' },
      { name: 'Diabetes Management', slug: 'diabetes-care', icon: 'Activity', description: 'Blood glucose regulators, test strips, and care' },
      { name: 'Digestive Health & Antacids', slug: 'digestive-health', icon: 'Sparkles', description: 'Acidity, indigestion, reflux, and gut wellness' },
      { name: 'Vitamins & Supplements', slug: 'vitamins-supplements', icon: 'Sun', description: 'Daily multivitamins, Vitamin D3, B12, and minerals' },
      { name: 'Respiratory & Cough Cold', slug: 'respiratory-cough-cold', icon: 'Wind', description: 'Cough syrups, anti-allergics, and decongestants' },
    ];

    const categoryMap = {};
    for (const cat of categoriesData) {
      let existing = await MedicineCategory.findOne({ slug: cat.slug });
      if (!existing) {
        existing = await MedicineCategory.create(cat);
      }
      categoryMap[cat.slug] = existing._id;
    }
    logger.info(`Initialized ${categoriesData.length} medicine categories.`);

    // 4. Supplier
    let supplier = await Supplier.findOne({ name: 'Apex Pharma Distributors Ltd' });
    if (!supplier) {
      supplier = await Supplier.create({
        name: 'Apex Pharma Distributors Ltd',
        contactPerson: 'Vikram Joshi',
        email: 'orders@apexpharma.in',
        phone: '+91 98111 22334',
        address: 'Plot 45, Peenya Industrial Area Phase 2, Bengaluru',
        gstin: '29AAACA1234B1Z2',
        drugLicenseNumber: 'DL-20B/9988/2024',
      });
      logger.info('Created supplier: Apex Pharma Distributors Ltd');
    }

    // 5. Standard Medicines with Batches
    const medicinesData = [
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
        sellingPriceMinor: 3450, // Rs 34.50
        purchaseCostMinor: 2200, // Rs 22.00
        taxRatePercent: 12,
        prescriptionRequired: false,
        totalStockQuantity: 150,
        batchNumber: 'DL26B01',
        qty: 150,
      },
      {
        name: 'Augmentin 625 Duo Tablet',
        brand: 'GSK',
        genericName: 'Amoxicillin and Potassium Clavulanate',
        category: categoryMap['antibiotics'],
        manufacturer: 'GlaxoSmithKline Pharmaceuticals',
        strength: '625 mg',
        dosageForm: 'Tablet',
        packSize: '10 Tablets/Strip',
        sku: 'MED-AUG-625',
        sellingPriceMinor: 20500, // Rs 205.00
        purchaseCostMinor: 15500, // Rs 155.00
        taxRatePercent: 12,
        prescriptionRequired: true,
        totalStockQuantity: 80,
        batchNumber: 'AUG26X01',
        qty: 80,
      },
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
        sellingPriceMinor: 24500, // Rs 245.00
        purchaseCostMinor: 18000,
        taxRatePercent: 12,
        prescriptionRequired: true,
        totalStockQuantity: 60,
        batchNumber: 'TEL26A02',
        qty: 60,
      },
      {
        name: 'Pan-D Capsule',
        brand: 'Alkem',
        genericName: 'Pantoprazole and Domperidone',
        category: categoryMap['digestive-health'],
        manufacturer: 'Alkem Laboratories',
        strength: '40 mg / 30 mg',
        dosageForm: 'Capsule',
        packSize: '15 Capsules/Strip',
        sku: 'MED-PAND-40',
        sellingPriceMinor: 19500, // Rs 195.00
        purchaseCostMinor: 14000,
        taxRatePercent: 12,
        prescriptionRequired: false,
        totalStockQuantity: 120,
        batchNumber: 'PAND26C04',
        qty: 120,
      },
      {
        name: 'Shelcal 500 Tablet',
        brand: 'Torrent',
        genericName: 'Calcium with Vitamin D3',
        category: categoryMap['vitamins-supplements'],
        manufacturer: 'Torrent Pharmaceuticals',
        strength: '500 mg + 250 IU',
        dosageForm: 'Tablet',
        packSize: '15 Tablets/Strip',
        sku: 'MED-SHELC-500',
        sellingPriceMinor: 13500, // Rs 135.00
        purchaseCostMinor: 9500,
        taxRatePercent: 12,
        prescriptionRequired: false,
        totalStockQuantity: 100,
        batchNumber: 'SH26D05',
        qty: 100,
      },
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
        sellingPriceMinor: 14800, // Rs 148.00
        purchaseCostMinor: 10500,
        taxRatePercent: 12,
        prescriptionRequired: false,
        totalStockQuantity: 45,
        batchNumber: 'ASC26E06',
        qty: 45,
      },
    ];

    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 2); // 2 years expiry

    for (const medData of medicinesData) {
      const { batchNumber, qty, ...medFields } = medData;
      let medicine = await Medicine.findOne({ sku: medFields.sku });
      if (!medicine) {
        medicine = await Medicine.create(medFields);

        // Create initial batch
        await InventoryBatch.create({
          batchNumber,
          medicine: medicine._id,
          supplier: supplier._id,
          purchaseCostMinor: medFields.purchaseCostMinor,
          sellingPriceMinor: medFields.sellingPriceMinor,
          receivedQuantity: qty,
          currentQuantity: qty,
          expiryDate,
          status: 'ACTIVE',
        });
      }
    }

    logger.info(`Initialized ${medicinesData.length} medicines and corresponding active batches.`);
    logger.info('Development database seeding finished successfully.');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('Dev seeding error:', error);
    logger.error('Dev seeding failed', { error: error.message });
    await disconnectDB();
    process.exit(1);
  }
};

seedDevData();
