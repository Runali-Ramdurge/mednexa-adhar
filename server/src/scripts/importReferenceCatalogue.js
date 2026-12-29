import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Medicine } from '../models/Medicine.js';
import { MedicineCategory } from '../models/MedicineCategory.js';

// Reference-only catalogue entries. These are not branded products, prices, or stock.
// The ingredient/form references are sourced from the WHO Model List of Essential
// Medicines (2023); Indian market authorization, pack, price, manufacturer and stock
// must be verified before an entry can become purchasable.
const sourceName = 'WHO Model List of Essential Medicines 2023';
const sourceUrl = 'https://www.who.int/publications/i/item/WHO-MHP-HPS-EML-2023.02';

const categories = [
  ['Pain Relief & Fever', 'pain-fever'], ['Respiratory & Allergy', 'respiratory-allergy'],
  ['Gastrointestinal Health', 'gastrointestinal'], ['Vitamins & Nutrition', 'vitamins-nutrition'],
  ['Diabetes Care', 'diabetes-care'], ['Cardiovascular Care', 'cardiovascular-care'],
  ['Anti-infectives', 'anti-infectives'], ['Dermatology', 'dermatology'],
  ['Eye & Ear Care', 'eye-ear-care'], ['First Aid & Wound Care', 'first-aid-wound-care'],
  ["Women's Health", 'womens-health'], ["Children's Health", 'childrens-health'],
  ['Medical Devices & Supplies', 'medical-devices'], ['Neurology & Mental Health', 'neurology-mental-health'],
  ['Oncology & Immunology', 'oncology-immunology'],
];

// generic, strength, dosage form, category slug, prescription required
const rows = [
  ['Paracetamol', '120 mg/5 mL', 'Syrup', 'pain-fever', false], ['Paracetamol', '250 mg', 'Tablet', 'pain-fever', false], ['Paracetamol', '500 mg', 'Tablet', 'pain-fever', false],
  ['Ibuprofen', '100 mg/5 mL', 'Suspension', 'pain-fever', false], ['Ibuprofen', '200 mg', 'Tablet', 'pain-fever', false], ['Ibuprofen', '400 mg', 'Tablet', 'pain-fever', false],
  ['Acetylsalicylic acid', '300 mg', 'Tablet', 'pain-fever', true], ['Morphine', '10 mg/mL', 'Injection', 'pain-fever', true],
  ['Sumatriptan', '50 mg', 'Tablet', 'pain-fever', true], ['Lidocaine', '2%', 'Injection', 'pain-fever', true],
  ['Salbutamol', '100 micrograms/dose', 'Inhaler', 'respiratory-allergy', true], ['Beclometasone', '50 micrograms/dose', 'Inhaler', 'respiratory-allergy', true],
  ['Budesonide', '200 micrograms/dose', 'Inhaler', 'respiratory-allergy', true], ['Epinephrine', '1 mg/mL', 'Injection', 'respiratory-allergy', true],
  ['Cetirizine', '10 mg', 'Tablet', 'respiratory-allergy', false], ['Chlorphenamine', '4 mg', 'Tablet', 'respiratory-allergy', true],
  ['Dextromethorphan', '15 mg/5 mL', 'Syrup', 'respiratory-allergy', false], ['Ipratropium', '20 micrograms/dose', 'Inhaler', 'respiratory-allergy', true],
  ['Omeprazole', '20 mg', 'Capsule', 'gastrointestinal', true], ['Famotidine', '20 mg', 'Tablet', 'gastrointestinal', true],
  ['Aluminium hydroxide + magnesium hydroxide', '400 mg + 400 mg/5 mL', 'Suspension', 'gastrointestinal', false], ['Oral rehydration salts', 'Standard sachet', 'Powder', 'gastrointestinal', false],
  ['Lactulose', '10 g/15 mL', 'Syrup', 'gastrointestinal', false], ['Zinc sulfate', '20 mg', 'Tablet', 'gastrointestinal', false],
  ['Ferrous sulfate', '200 mg', 'Tablet', 'vitamins-nutrition', true], ['Folic acid', '400 micrograms', 'Tablet', 'vitamins-nutrition', false],
  ['Calcium carbonate', '500 mg', 'Tablet', 'vitamins-nutrition', false], ['Cholecalciferol', '60000 IU', 'Powder', 'vitamins-nutrition', false],
  ['Thiamine', '100 mg', 'Tablet', 'vitamins-nutrition', true], ['Pyridoxine', '50 mg', 'Tablet', 'vitamins-nutrition', true],
  ['Metformin', '500 mg', 'Tablet', 'diabetes-care', true], ['Gliclazide', '80 mg', 'Tablet', 'diabetes-care', true],
  ['Glibenclamide', '5 mg', 'Tablet', 'diabetes-care', true], ['Human insulin', '100 IU/mL', 'Injection', 'diabetes-care', true],
  ['Amlodipine', '5 mg', 'Tablet', 'cardiovascular-care', true], ['Enalapril', '5 mg', 'Tablet', 'cardiovascular-care', true],
  ['Losartan', '50 mg', 'Tablet', 'cardiovascular-care', true], ['Atenolol', '50 mg', 'Tablet', 'cardiovascular-care', true],
  ['Furosemide', '40 mg', 'Tablet', 'cardiovascular-care', true], ['Atorvastatin', '20 mg', 'Tablet', 'cardiovascular-care', true],
  ['Amoxicillin', '500 mg', 'Capsule', 'anti-infectives', true], ['Azithromycin', '500 mg', 'Tablet', 'anti-infectives', true],
  ['Ceftriaxone', '1 g', 'Injection', 'anti-infectives', true], ['Doxycycline', '100 mg', 'Capsule', 'anti-infectives', true],
  ['Metronidazole', '400 mg', 'Tablet', 'anti-infectives', true], ['Isoniazid', '300 mg', 'Tablet', 'anti-infectives', true],
  ['Clotrimazole', '1%', 'Cream', 'dermatology', false], ['Miconazole', '2%', 'Cream', 'dermatology', false],
  ['Hydrocortisone', '1%', 'Cream', 'dermatology', true], ['Calamine', '8%', 'Other', 'dermatology', false],
  ['Permethrin', '5%', 'Cream', 'dermatology', false], ['Povidone iodine', '10%', 'Other', 'first-aid-wound-care', false],
  ['Chlorhexidine', '0.05%', 'Other', 'first-aid-wound-care', false], ['Silver sulfadiazine', '1%', 'Cream', 'first-aid-wound-care', true],
  ['Tetracycline', '1%', 'Ointment', 'eye-ear-care', true], ['Ciprofloxacin', '0.3%', 'Drops', 'eye-ear-care', true],
  ['Timolol', '0.5%', 'Drops', 'eye-ear-care', true], ['Oxytocin', '10 IU/mL', 'Injection', 'womens-health', true],
  ['Magnesium sulfate', '500 mg/mL', 'Injection', 'womens-health', true], ['Misoprostol', '200 micrograms', 'Tablet', 'womens-health', true],
  ['Amoxicillin', '250 mg/5 mL', 'Suspension', 'childrens-health', true], ['Paracetamol', '125 mg/5 mL', 'Suspension', 'childrens-health', false],
  ['Artemether + lumefantrine', '20 mg + 120 mg', 'Tablet', 'childrens-health', true], ['Diazepam', '5 mg', 'Tablet', 'neurology-mental-health', true],
  ['Fluoxetine', '20 mg', 'Capsule', 'neurology-mental-health', true], ['Haloperidol', '5 mg', 'Tablet', 'neurology-mental-health', true],
  ['Carbamazepine', '200 mg', 'Tablet', 'neurology-mental-health', true], ['Levetiracetam', '500 mg', 'Tablet', 'neurology-mental-health', true],
  ['Cyclophosphamide', '500 mg', 'Injection', 'oncology-immunology', true], ['Methotrexate', '2.5 mg', 'Tablet', 'oncology-immunology', true],
  ['Azathioprine', '50 mg', 'Tablet', 'oncology-immunology', true], ['Hydroxychloroquine', '200 mg', 'Tablet', 'oncology-immunology', true],
  ['Digital thermometer', 'Not applicable', 'Other', 'medical-devices', false], ['Sterile gauze dressing', '10 cm x 10 cm', 'Other', 'medical-devices', false],
  ['Examination gloves', 'Medium', 'Other', 'medical-devices', false], ['Oral syringe', '5 mL', 'Other', 'medical-devices', false],
];

const slugify = (value) => value.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to import reference data in production.');
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  const categoryMap = {};
  for (const [name, slug] of categories) {
    const category = await MedicineCategory.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name, slug, description: `Reference catalogue category; products require verification before sale.` } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    categoryMap[slug] = category._id;
  }

  let inserted = 0;
  let updated = 0;
  const rejected = [];
  for (const row of rows) {
    const [genericName, strength, dosageForm, categorySlug, prescriptionRequired] = row;
    if (!genericName || !strength || !dosageForm || !categoryMap[categorySlug]) {
      rejected.push({ row, reason: 'Missing required reference fields.' });
      continue;
    }
    const sku = `REF-${slugify(genericName)}-${slugify(strength)}-${slugify(dosageForm)}`;
    const document = {
      name: `${genericName} ${strength}`,
      brand: 'Reference entry',
      genericName,
      activeIngredients: [genericName],
      category: categoryMap[categorySlug],
      manufacturer: '',
      strength,
      dosageForm,
      packSize: 'Pack not verified',
      sku,
      description: 'Reference catalogue entry. Product, pack, price and local authorization require verification before sale.',
      sellingPriceMinor: null,
      mrpMinor: null,
      priceCurrency: 'INR',
      priceSource: '',
      priceVerifiedAt: null,
      purchaseCostMinor: null,
      taxRatePercent: 0,
      prescriptionRequired,
      isActive: true,
      totalStockQuantity: 0,
      catalogStatus: 'REFERENCE_ONLY',
      sourceName,
      sourceUrl,
      lastVerifiedAt: null,
      verificationNotes: 'WHO reference does not verify Indian market product, manufacturer, price, pack, GST, stock or dispensing authorization.',
      storageInstructions: '',
      warnings: 'Do not dispense from this reference entry. Pharmacist and regulatory verification required.',
    };
    const result = await Medicine.updateOne({ sku }, { $set: document }, { upsert: true, runValidators: true });
    if (result.upsertedCount) inserted += 1;
    else if (result.modifiedCount) updated += 1;
  }

  console.log(JSON.stringify({ sourceName, sourceUrl, categories: categories.length, attempted: rows.length, inserted, updated, rejected }));
};

main().catch((error) => {
  console.error(`Reference catalogue import failed: ${error.message}`);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect().catch(() => {});
});
