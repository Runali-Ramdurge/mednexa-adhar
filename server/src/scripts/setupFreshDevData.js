import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { MedicineCategory } from '../models/MedicineCategory.js';
import { Supplier } from '../models/Supplier.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { StockReceipt } from '../models/StockReceipt.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { Delivery } from '../models/Delivery.js';
import { PrescriptionRecord } from '../models/PrescriptionRecord.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { createDeliveryOtp } from '../utils/deliveryOtp.js';

const devPassword = process.env.SEED_DEV_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD;
if (!devPassword) throw new Error('Set SEED_DEV_PASSWORD or INITIAL_ADMIN_PASSWORD before setup.');

const money = (value) => Math.round(value * 100);
const address = (name, phone) => ({
  recipientName: name,
  phone,
  street: 'Flat 402, Green Glen Layout, Bellandur',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560103',
});

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed production.');
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  let settings = await StoreSettings.findOne();
  if (!settings) settings = await StoreSettings.create({});

  const admin = await User.create({
    name: process.env.INITIAL_ADMIN_NAME || 'Adhar Development Admin',
    email: (process.env.INITIAL_ADMIN_EMAIL || 'admin@adhar.store').toLowerCase(),
    passwordHash: devPassword,
    phone: process.env.INITIAL_ADMIN_PHONE || '+91 90000 00001',
    role: 'STORE_ADMIN',
    isActive: true,
  });
  const customer = await User.create({
    name: 'Dev Customer Rahul',
    email: 'customer.dev@adhar.store',
    passwordHash: devPassword,
    phone: '+91 90000 00002',
    role: 'CUSTOMER',
    isActive: true,
    addresses: [{ ...address('Dev Customer Rahul', '+91 90000 00002'), isDefault: true }],
  });
  const deliveryPerson = await User.create({
    name: 'Dev Delivery Partner',
    email: 'delivery.dev@adhar.store',
    passwordHash: devPassword,
    phone: '+91 90000 00003',
    role: 'DELIVERY_PERSON',
    vehicleType: 'Motorcycle',
    vehicleNumber: 'DEV-DEL-01',
    deliveryStatus: 'IDLE',
    isActive: true,
  });

  const categories = await MedicineCategory.create([
    { name: 'Development Pain Relief', slug: 'dev-pain-relief', description: 'Synthetic development catalogue data' },
    { name: 'Development Wellness', slug: 'dev-wellness', description: 'Synthetic development catalogue data' },
  ]);
  const supplier = await Supplier.create({
    name: 'Adhar Development Supplier', contactPerson: 'Development Contact',
    email: 'supplier.dev@adhar.store', phone: '+91 90000 00004', address: 'Development-only supplier record',
  });
  const medicines = await Medicine.create([
    { name: 'Development Paracetamol 500 mg', brand: 'DevPharma', genericName: 'Paracetamol', category: categories[0]._id, manufacturer: 'Development Manufacturer', strength: '500 mg', dosageForm: 'Tablet', packSize: '10 Tablets', sku: 'DEV-PARA-500', sellingPriceMinor: money(48), purchaseCostMinor: money(30), taxRatePercent: 12, prescriptionRequired: false, totalStockQuantity: 0 },
    { name: 'Development Vitamin C 500 mg', brand: 'DevWell', genericName: 'Ascorbic Acid', category: categories[1]._id, manufacturer: 'Development Manufacturer', strength: '500 mg', dosageForm: 'Tablet', packSize: '15 Tablets', sku: 'DEV-VITC-500', sellingPriceMinor: money(120), purchaseCostMinor: money(80), taxRatePercent: 12, prescriptionRequired: false, totalStockQuantity: 0 },
    { name: 'Development Amoxicillin 500 mg', brand: 'DevRx', genericName: 'Amoxicillin', category: categories[0]._id, manufacturer: 'Development Manufacturer', strength: '500 mg', dosageForm: 'Capsule', packSize: '10 Capsules', sku: 'DEV-AMOX-500', sellingPriceMinor: money(210), purchaseCostMinor: money(150), taxRatePercent: 12, prescriptionRequired: true, totalStockQuantity: 0 },
  ]);

  const expiry = new Date(); expiry.setFullYear(expiry.getFullYear() + 2);
  const receiptItems = [];
  const batches = [];
  for (const [index, medicine] of medicines.entries()) {
    const quantity = 50 + index * 25;
    const batch = await InventoryBatch.create({ batchNumber: `DEV-BATCH-${index + 1}`, medicine: medicine._id, supplier: supplier._id, purchaseCostMinor: medicine.purchaseCostMinor, sellingPriceMinor: medicine.sellingPriceMinor, receivedQuantity: quantity, currentQuantity: quantity, expiryDate: expiry, status: 'ACTIVE' });
    medicine.totalStockQuantity = quantity;
    await medicine.save();
    batches.push(batch);
    receiptItems.push({ medicine: medicine._id, medicineName: medicine.name, batchNumber: batch.batchNumber, expiryDate: expiry, receivedQuantity: quantity, purchaseCostMinor: medicine.purchaseCostMinor, sellingPriceMinor: medicine.sellingPriceMinor });
  }
  const receipt = await StockReceipt.create({ receiptNumber: 'DEV-RECEIPT-0001', supplier: supplier._id, supplierInvoiceNumber: 'DEV-NOT-A-REAL-INVOICE', items: receiptItems, totalAmountMinor: medicines.reduce((sum, medicine, index) => sum + medicine.purchaseCostMinor * (50 + index * 25), 0), receivedBy: admin._id, notes: 'Synthetic development opening balance.' });
  for (const [index, batch] of batches.entries()) {
    await InventoryTransaction.create({ transactionType: 'RECEIPT', referenceId: receipt.receiptNumber, referenceType: 'StockReceipt', medicine: medicines[index]._id, batch: batch._id, batchNumber: batch.batchNumber, quantityChange: batch.receivedQuantity, balanceAfter: batch.currentQuantity, reason: 'Synthetic development opening balance', actor: admin._id });
  }

  const makeItem = (medicine, batch, quantity) => ({ medicine: medicine._id, medicineName: medicine.name, sku: medicine.sku, quantity, unitPriceMinor: medicine.sellingPriceMinor, purchaseCostMinor: medicine.purchaseCostMinor, taxPercent: medicine.taxRatePercent, lineTotalMinor: medicine.sellingPriceMinor * quantity, prescriptionRequired: medicine.prescriptionRequired, allocatedBatches: [{ batch: batch._id, batchNumber: batch.batchNumber, quantity }] });
  const itemReady = makeItem(medicines[0], batches[0], 1);
  const itemAssigned = makeItem(medicines[1], batches[1], 2);
  const assignedOtp = createDeliveryOtp();
  const taxReady = Math.round(itemReady.lineTotalMinor * 0.12);
  const taxAssigned = Math.round(itemAssigned.lineTotalMinor * 0.12);
  const readyOrder = await Order.create({ orderNumber: 'ORD-DEV-READY-0001', customer: customer._id, items: [itemReady], shippingAddress: address(customer.name, customer.phone), subtotalMinor: itemReady.lineTotalMinor, taxMinor: taxReady, deliveryFeeMinor: money(40), totalMinor: itemReady.lineTotalMinor + taxReady + money(40), paymentMethod: 'COD', paymentStatus: 'PENDING', orderStatus: 'READY_FOR_DISPATCH', deliveryStatus: 'PENDING_DISPATCH', statusHistory: [{ status: 'READY_FOR_DISPATCH', note: 'Synthetic development order ready for dispatch.', actor: admin._id }] });
  const assignedOrder = await Order.create({ orderNumber: 'ORD-DEV-ASSIGNED-0001', customer: customer._id, items: [itemAssigned], shippingAddress: address(customer.name, customer.phone), subtotalMinor: itemAssigned.lineTotalMinor, taxMinor: taxAssigned, deliveryFeeMinor: money(40), totalMinor: itemAssigned.lineTotalMinor + taxAssigned + money(40), paymentMethod: 'COD', paymentStatus: 'PENDING', orderStatus: 'ASSIGNED', deliveryStatus: 'ASSIGNED', assignedDeliveryPerson: deliveryPerson._id, deliveryOtp: { codeHash: assignedOtp.codeHash, encryptedCode: assignedOtp.encryptedCode, encryptionIv: assignedOtp.encryptionIv, encryptionTag: assignedOtp.encryptionTag, attempts: 0, maxAttempts: 5, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }, statusHistory: [{ status: 'ASSIGNED', note: 'Synthetic development assignment for workflow testing.', actor: admin._id }] });
  await Delivery.create({ order: assignedOrder._id, orderId: assignedOrder._id, deliveryPerson: deliveryPerson._id, deliveryPersonId: deliveryPerson._id, deliveryPersonName: deliveryPerson.name, deliveryPersonPhone: deliveryPerson.phone, assignedBy: admin._id, status: 'ASSIGNED' });
  deliveryPerson.deliveryStatus = 'ON_DELIVERY'; await deliveryPerson.save();
  await Payment.create([{ paymentNumber: `PAY-${readyOrder.orderNumber}-COD`, order: readyOrder._id, customer: customer._id, gateway: 'COD', amountMinor: readyOrder.totalMinor, status: 'CREATED' }, { paymentNumber: `PAY-${assignedOrder.orderNumber}-COD`, order: assignedOrder._id, customer: customer._id, gateway: 'COD', amountMinor: assignedOrder.totalMinor, status: 'CREATED' }]);

  const storeSnapshot = { storeName: settings.storeName, legalName: settings.legalName, gstin: settings.gstin, drugLicenseNumber: settings.drugLicenseNumber, addressText: `${settings.address.street}, ${settings.address.city}, ${settings.address.state} - ${settings.address.postalCode}`, phone: settings.phone, email: settings.email };
  const invoice = await Invoice.create({ invoiceNumber: 'INV-DEV-ASSIGNED-0001', invoiceType: 'ONLINE_ORDER', referenceId: assignedOrder._id.toString(), referenceType: 'Order', customerDetails: { name: customer.name, phone: customer.phone, email: customer.email, addressText: `${assignedOrder.shippingAddress.street}, ${assignedOrder.shippingAddress.city}` }, storeSnapshot, items: [{ medicineName: itemAssigned.medicineName, sku: itemAssigned.sku, batchNumber: batches[1].batchNumber, expiryDate: expiry, quantity: itemAssigned.quantity, unitPriceMinor: itemAssigned.unitPriceMinor, taxPercent: itemAssigned.taxPercent, lineTotalMinor: itemAssigned.lineTotalMinor }], subtotalMinor: assignedOrder.subtotalMinor, taxMinor: assignedOrder.taxMinor, deliveryFeeMinor: assignedOrder.deliveryFeeMinor, totalMinor: assignedOrder.totalMinor, paymentMethod: assignedOrder.paymentMethod, paymentStatus: assignedOrder.paymentStatus });
  assignedOrder.invoice = invoice._id; await assignedOrder.save();
  await PrescriptionRecord.create({ customer: customer._id, originalFilename: 'synthetic-development-prescription.txt', storedFilename: 'synthetic-development-prescription.txt', mimeType: 'text/plain', fileSize: 0, status: 'PENDING_REVIEW' });
  await Notification.create({ recipient: deliveryPerson._id, recipientEmail: deliveryPerson.email, channel: 'IN_APP', type: 'DEV_ASSIGNMENT', title: 'Development delivery assignment', body: `Synthetic order ${assignedOrder.orderNumber} is assigned for workflow testing.`, status: 'PENDING' });
  await AuditLog.create({ actor: admin._id, role: admin.role, action: 'DEV_DATA_SETUP', resourceType: 'DevelopmentDataset', details: { orders: [readyOrder.orderNumber, assignedOrder.orderNumber], note: 'Synthetic development records; no payment captured and no GPS fixture.' } });

  await mongoose.disconnect();
  console.log(JSON.stringify({ created: { users: 3, categories: categories.length, medicines: medicines.length, batches: batches.length, stockReceipts: 1, orders: 2, payments: 2, invoices: 1, deliveries: 1, prescriptions: 1, notifications: 1, auditLogs: 1 }, accounts: [admin.email, customer.email, deliveryPerson.email] }));
};

main().catch(async (error) => { console.error(`Fresh development setup failed: ${error.message}`); await mongoose.disconnect().catch(() => {}); process.exit(1); });
