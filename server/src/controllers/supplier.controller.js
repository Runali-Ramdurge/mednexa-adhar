import { Supplier } from '../models/Supplier.js';
import { logAudit } from '../utils/audit.js';

export const getSuppliers = async (req, res, next) => {
  try {
    const suppliers = await Supplier.find().sort({ name: 1 });
    res.json({ success: true, count: suppliers.length, suppliers });
  } catch (error) {
    next(error);
  }
};

export const createSupplier = async (req, res, next) => {
  try {
    const { name, contactPerson, email, phone, address, gstin, drugLicenseNumber } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Supplier name and phone are required.' });
    }

    const supplier = await Supplier.create({
      name,
      contactPerson: contactPerson || '',
      email: email || '',
      phone,
      address: address || '',
      gstin: gstin || '',
      drugLicenseNumber: drugLicenseNumber || '',
    });

    await logAudit(req, {
      action: 'SUPPLIER_CREATED',
      resourceType: 'Supplier',
      resourceId: supplier._id.toString(),
      details: { name: supplier.name },
    });

    res.status(201).json({ success: true, message: 'Supplier created successfully.', supplier });
  } catch (error) {
    next(error);
  }
};

export const updateSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, contactPerson, email, phone, address, gstin, drugLicenseNumber, isActive } = req.body;

    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    if (name) supplier.name = name;
    if (contactPerson !== undefined) supplier.contactPerson = contactPerson;
    if (email !== undefined) supplier.email = email;
    if (phone) supplier.phone = phone;
    if (address !== undefined) supplier.address = address;
    if (gstin !== undefined) supplier.gstin = gstin;
    if (drugLicenseNumber !== undefined) supplier.drugLicenseNumber = drugLicenseNumber;
    if (isActive !== undefined) supplier.isActive = isActive;

    await supplier.save();

    await logAudit(req, {
      action: 'SUPPLIER_UPDATED',
      resourceType: 'Supplier',
      resourceId: supplier._id.toString(),
    });

    res.json({ success: true, message: 'Supplier updated successfully.', supplier });
  } catch (error) {
    next(error);
  }
};
