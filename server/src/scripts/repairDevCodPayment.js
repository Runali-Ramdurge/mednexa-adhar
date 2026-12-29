import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';

const ORDER_NUMBER = 'ORD-DEV-READY-0001';

const main = async () => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to repair development data in production.');
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  const order = await Order.findOne({ orderNumber: ORDER_NUMBER });
  if (!order) throw new Error(`${ORDER_NUMBER} was not found.`);
  if (order.paymentMethod !== 'COD') throw new Error(`${ORDER_NUMBER} is not a COD order.`);

  const existing = await Payment.findOne({ order: order._id, gateway: 'COD' });
  if (existing) {
    console.log(JSON.stringify({ repaired: false, reason: 'COD payment already exists', orderNumber: ORDER_NUMBER, paymentId: existing._id.toString(), status: existing.status }));
    return;
  }

  const payment = await Payment.create({
    paymentNumber: `PAY-${ORDER_NUMBER}-COD`,
    order: order._id,
    customer: order.customer,
    gateway: 'COD',
    amountMinor: order.totalMinor,
    currency: 'INR',
    status: 'CREATED',
  });

  console.log(JSON.stringify({ repaired: true, orderNumber: ORDER_NUMBER, paymentId: payment._id.toString(), amountMinor: payment.amountMinor, status: payment.status }));
};

main()
  .catch((error) => {
    console.error(`Development COD payment repair failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
