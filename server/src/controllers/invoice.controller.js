import { Invoice } from '../models/Invoice.js';
import { Order } from '../models/Order.js';

export const getInvoiceById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id);

    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    // Authorization: Store Admin can view all; Customer can view only if it's their order
    if (req.user.role === 'CUSTOMER') {
      if (invoice.referenceType === 'Order') {
        const order = await Order.findOne({ orderNumber: invoice.referenceId });
        if (!order || order.customer.toString() !== req.user._id.toString()) {
          return res.status(403).json({ success: false, message: 'Access denied to this invoice.' });
        }
      } else {
        return res.status(403).json({ success: false, message: 'Access denied to this invoice.' });
      }
    }

    res.json({ success: true, invoice });
  } catch (error) {
    next(error);
  }
};

export const getInvoicesList = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, invoiceType, search } = req.query;
    const query = {};

    if (invoiceType) query.invoiceType = invoiceType;
    if (search) {
      query.$or = [
        { invoiceNumber: new RegExp(search.trim(), 'i') },
        { referenceId: new RegExp(search.trim(), 'i') },
        { 'customerDetails.name': new RegExp(search.trim(), 'i') },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [invoices, total] = await Promise.all([
      Invoice.find(query).sort({ issuedAt: -1 }).skip(skip).limit(limitNum),
      Invoice.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: invoices.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      invoices,
    });
  } catch (error) {
    next(error);
  }
};

export const printInvoiceHtml = async (req, res, next) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findById(id);

    if (!invoice) {
      return res.status(404).send('<h2>Invoice not found</h2>');
    }

    // Role verification
    if (req.user.role === 'CUSTOMER') {
      if (invoice.referenceType === 'Order') {
        const order = await Order.findOne({ orderNumber: invoice.referenceId });
        if (!order || order.customer.toString() !== req.user._id.toString()) {
          return res.status(403).send('<h2>Access Denied</h2>');
        }
      } else {
        return res.status(403).send('<h2>Access Denied</h2>');
      }
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Tax Invoice - ${invoice.invoiceNumber}</title>
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; margin: 0; padding: 24px; color: #1e293b; background: #fff; font-size: 13px; line-height: 1.5; }
    .header { border-bottom: 2px solid #0f766e; padding-bottom: 16px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
    .brand-title { font-size: 24px; font-weight: 800; color: #0f766e; margin: 0 0 4px 0; }
    .brand-sub { font-size: 11px; color: #64748b; margin: 0; }
    .invoice-tag { text-align: right; }
    .invoice-tag h2 { margin: 0; font-size: 20px; color: #0f172a; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: 700; background: #e0f2fe; color: #0369a1; text-transform: uppercase; margin-top: 4px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; }
    .box h4 { margin: 0 0 6px 0; font-size: 12px; text-transform: uppercase; color: #475569; letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #0f766e; color: #fff; text-align: left; padding: 8px 10px; font-size: 11px; text-transform: uppercase; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    .text-right { text-align: right; }
    .totals { width: 320px; margin-left: auto; border-collapse: collapse; }
    .totals td { padding: 5px 8px; border: none; }
    .totals tr.grand-total { border-top: 2px solid #0f766e; border-bottom: 2px solid #0f766e; font-weight: 800; font-size: 15px; color: #0f766e; }
    .footer { margin-top: 40px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; text-align: center; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 16px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #0f766e; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-weight: 600;">Print / Save as PDF</button>
  </div>

  <div class="header">
    <div>
      <h1 class="brand-title">${invoice.storeSnapshot.storeName}</h1>
      <p class="brand-sub">${invoice.storeSnapshot.legalName}</p>
      <p class="brand-sub">${invoice.storeSnapshot.addressText}</p>
      <p class="brand-sub">Phone: ${invoice.storeSnapshot.phone} | Email: ${invoice.storeSnapshot.email}</p>
      <p class="brand-sub"><strong>GSTIN:</strong> ${invoice.storeSnapshot.gstin} | <strong>D.L. No:</strong> ${invoice.storeSnapshot.drugLicenseNumber}</p>
    </div>
    <div class="invoice-tag">
      <h2>RETAIL TAX INVOICE</h2>
      <div style="font-size: 12px; margin-top: 4px;"><strong>Invoice No:</strong> ${invoice.invoiceNumber}</div>
      <div style="font-size: 12px;"><strong>Date:</strong> ${new Date(invoice.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
      <div style="font-size: 12px;"><strong>Ref Type:</strong> ${invoice.referenceType} (${invoice.referenceId})</div>
      <span class="badge">${invoice.paymentStatus}</span>
    </div>
  </div>

  <div class="meta-grid">
    <div class="box">
      <h4>Billed To (Customer Details)</h4>
      <div><strong>Name:</strong> ${invoice.customerDetails.name}</div>
      <div><strong>Phone:</strong> ${invoice.customerDetails.phone || 'N/A'}</div>
      <div><strong>Address:</strong> ${invoice.customerDetails.addressText || 'N/A'}</div>
    </div>
    <div class="box">
      <h4>Payment & Billing Details</h4>
      <div><strong>Payment Method:</strong> ${invoice.paymentMethod}</div>
      <div><strong>Payment Status:</strong> ${invoice.paymentStatus}</div>
      <div><strong>Currency:</strong> INR (₹)</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Medicine / Product</th>
        <th>Batch</th>
        <th>Expiry</th>
        <th class="text-right">Qty</th>
        <th class="text-right">Rate (₹)</th>
        <th class="text-right">GST %</th>
        <th class="text-right">Amount (₹)</th>
      </tr>
    </thead>
    <tbody>
      ${invoice.items.map((item, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${item.medicineName}</strong> <span style="font-size: 10px; color: #64748b;">(${item.sku})</span></td>
          <td>${item.batchNumber}</td>
          <td>${new Date(item.expiryDate).toLocaleDateString('en-IN', { month: '2-digit', year: '2-digit' })}</td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${(item.unitPriceMinor / 100).toFixed(2)}</td>
          <td class="text-right">${item.taxPercent}%</td>
          <td class="text-right">${(item.lineTotalMinor / 100).toFixed(2)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <table class="totals">
    <tr>
      <td>Subtotal:</td>
      <td class="text-right">₹${(invoice.subtotalMinor / 100).toFixed(2)}</td>
    </tr>
    ${invoice.discountMinor > 0 ? `
    <tr>
      <td>Discount:</td>
      <td class="text-right">-₹${(invoice.discountMinor / 100).toFixed(2)}</td>
    </tr>` : ''}
    <tr>
      <td>GST (Included):</td>
      <td class="text-right">₹${(invoice.taxMinor / 100).toFixed(2)}</td>
    </tr>
    ${invoice.deliveryFeeMinor > 0 ? `
    <tr>
      <td>Delivery Fee:</td>
      <td class="text-right">₹${(invoice.deliveryFeeMinor / 100).toFixed(2)}</td>
    </tr>` : ''}
    ${invoice.roundOffMinor !== 0 ? `
    <tr>
      <td>Round Off:</td>
      <td class="text-right">${invoice.roundOffMinor > 0 ? '+' : ''}₹${(invoice.roundOffMinor / 100).toFixed(2)}</td>
    </tr>` : ''}
    <tr class="grand-total">
      <td>Total Amount:</td>
      <td class="text-right">₹${(invoice.totalMinor / 100).toFixed(2)}</td>
    </tr>
  </table>

  <div class="footer">
    <p>Medicines once sold will only be taken back/exchanged as per drug rules and store policy within 7 days with original invoice.</p>
    <p>Thank you for choosing ${invoice.storeSnapshot.storeName}! Wish you speedy recovery & good health.</p>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (error) {
    next(error);
  }
};
