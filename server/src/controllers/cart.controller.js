import { Cart } from '../models/Cart.js';
import { Medicine } from '../models/Medicine.js';
import { StoreSettings } from '../models/StoreSettings.js';

export const getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate({
      path: 'items.medicine',
      select: 'name brand strength dosageForm packSize sku sellingPriceMinor taxRatePercent prescriptionRequired totalStockQuantity isActive images catalogStatus',
    });

    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }

    // Filter out inactive medicines if any
    cart.items = cart.items.filter((item) => item.medicine && item.medicine.isActive);

    let subtotalMinor = 0;
    let taxMinor = 0;
    let pricingUnavailable = false;
    let prescriptionRequired = false;

    cart.items.forEach((item) => {
      const price = item.medicine.sellingPriceMinor;
      if (!Number.isInteger(price) || price <= 0 || ['REFERENCE_ONLY', 'PENDING_VERIFICATION'].includes(item.medicine.catalogStatus)) {
        pricingUnavailable = true;
        return;
      }
      const lineTotal = price * item.quantity;
      const taxRate = item.medicine.taxRatePercent || 12;
      const lineTax = Math.round((lineTotal * taxRate) / (100 + taxRate));

      subtotalMinor += lineTotal;
      taxMinor += lineTax;
      if (item.medicine.prescriptionRequired) {
        prescriptionRequired = true;
      }
    });

    // Delivery is address-dependent and is calculated authoritatively by the
    // checkout quote endpoint. Do not display a fabricated cart-level fee.
    const deliveryFeeMinor = null;
    const totalMinor = null;

    res.json({
      success: true,
      cart: {
        _id: cart._id,
        items: cart.items,
        subtotalMinor,
        taxMinor,
        deliveryFeeMinor,
        totalMinor,
        pricingUnavailable,
        prescriptionRequired,
        itemCount: cart.items.reduce((sum, i) => sum + i.quantity, 0),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateCartItem = async (req, res, next) => {
  try {
    const { medicineId, quantity } = req.body;
    const qty = parseInt(quantity, 10);

    if (!medicineId || isNaN(qty)) {
      return res.status(400).json({ success: false, message: 'Medicine ID and quantity are required.' });
    }

    const medicine = await Medicine.findById(medicineId);
    if (!medicine || !medicine.isActive) {
      return res.status(404).json({ success: false, message: 'Medicine not found or unavailable.' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    if (qty <= 0) {
      cart.items = cart.items.filter((i) => i.medicine.toString() !== medicineId);
    } else {
      if (medicine.totalStockQuantity < qty) {
        return res.status(400).json({
          success: false,
          message: `Only ${medicine.totalStockQuantity} units available in stock for ${medicine.name}.`,
        });
      }

      const existingIndex = cart.items.findIndex((i) => i.medicine.toString() === medicineId);
      if (existingIndex > -1) {
        cart.items[existingIndex].quantity = qty;
      } else {
        cart.items.push({ medicine: medicineId, quantity: qty });
      }
    }

    await cart.save();
    return getCart(req, res, next);
  } catch (error) {
    next(error);
  }
};

export const removeCartItem = async (req, res, next) => {
  try {
    const { medicineId } = req.params;
    const cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = cart.items.filter((i) => i.medicine.toString() !== medicineId);
      await cart.save();
    }
    return getCart(req, res, next);
  } catch (error) {
    next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
    res.json({ success: true, message: 'Cart cleared successfully.' });
  } catch (error) {
    next(error);
  }
};
