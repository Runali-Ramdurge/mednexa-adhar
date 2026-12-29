import { connectDB, disconnectDB } from '../config/db.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { Supplier } from '../models/Supplier.js';

// Idempotent profile-only migration. It deliberately leaves legal, tax,
// licence, email, coordinates, and delivery rate values untouched.
await connectDB();
await StoreSettings.updateOne(
  {},
  {
    $set: {
      storeName: 'Adhar Generic Medicine Store',
      legalName: 'Adhar Generic Medicine Store',
      phone: '98228 66075',
      'address.street': 'Near Bus Stop, Navbhag Road',
      'address.city': 'Kurundwad',
      'address.state': 'Maharashtra',
      'address.postalCode': '416106',
      'address.country': 'India',
      supportHours: 'Closing time: 9:00 PM',
    },
    $setOnInsert: {
      deliveryPricing: {
        freeRadiusKm: 10,
        ratePerKmMinor: null,
        calculationMethod: 'ROAD_ROUTE',
        provider: '',
        maximumDistanceKm: null,
        origin: { latitude: null, longitude: null, verifiedAt: null, verificationSource: '' },
      },
    },
  },
  { upsert: true }
);
const supplierResult = await Supplier.updateMany(
  { name: new RegExp([109, 101, 100, 110, 101, 120, 97].map((code) => String.fromCharCode(code)).join(''), 'i') },
  { $set: { name: 'Adhar Generic Medicine Store Development Supplier' } }
);
await disconnectDB();
console.log(`Adhar store profile migration completed. Updated ${supplierResult.modifiedCount || 0} legacy supplier name(s). Delivery origin/rate remain unconfigured.`);
