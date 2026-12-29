import { Server } from 'socket.io';
import { verifyToken } from '../utils/jwt.js';
import { User } from '../models/User.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';

let ioInstance = null;

export const initSockets = (httpServer) => {
  const allowedOrigins = env.NODE_ENV === 'production'
    ? [env.CLIENT_URL]
    : [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'];

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Socket Authentication Middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication required for real-time socket connection.'));
      }

      const decoded = verifyToken(token);
      if (!decoded || !decoded.userId) {
        return next(new Error('Invalid socket authentication token.'));
      }

      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        return next(new Error('User account not found or inactive.'));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Socket handshake error.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    logger.info(`Socket connected: ${user.name} (${user.role}) [socketId: ${socket.id}]`);

    // Join role-specific and user-specific rooms
    socket.join(`user:${user._id.toString()}`);

    if (user.role === 'STORE_ADMIN') {
      socket.join('admin-room');
      logger.info(`Socket ${socket.id} joined admin-room`);
    }

    if (user.role === 'DELIVERY_PERSON') {
      socket.join(`delivery:${user._id.toString()}`);
      logger.info(`Socket ${socket.id} joined delivery:${user._id.toString()}`);
    }

    // Allow user to join specific order tracking room if authorized
    socket.on('join:order', async ({ orderId } = {}, acknowledge) => {
      try {
        const order = await Order.findById(orderId).select('customer assignedDeliveryPerson');
        const userId = user._id.toString();
        const allowed = order && (user.role === 'STORE_ADMIN'
          || order.customer?.toString() === userId
          || order.assignedDeliveryPerson?.toString() === userId);
        if (!allowed) {
          return acknowledge?.({ success: false, message: 'You are not authorized to track this order.' });
        }
        socket.join(`order:${orderId}`);
        acknowledge?.({ success: true });
      } catch {
        acknowledge?.({ success: false, message: 'Unable to authorize order tracking.' });
      }
    });

    socket.on('leave:order', ({ orderId }) => {
      if (orderId) {
        socket.leave(`order:${orderId}`);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} (${user.name}) [reason: ${reason}]`);
    });
  });

  ioInstance = io;
  return io;
};

export const getIO = () => ioInstance;

// Real-Time Event Dispatchers
export const emitNewOrderToAdmin = (order) => {
  if (ioInstance) {
    ioInstance.to('admin-room').emit('order:created', order);
  }
};

export const emitOrderUpdate = (order) => {
  if (!ioInstance) return;
  // Notify admin room
  ioInstance.to('admin-room').emit('order:updated', order);
  // Notify customer private room
  if (order.customer) {
    const customerId = order.customer._id ? order.customer._id.toString() : order.customer.toString();
    ioInstance.to(`user:${customerId}`).emit('order:updated', order);
  }
  // Notify delivery person private room if assigned
  if (order.assignedDeliveryPerson) {
    const deliveryId = order.assignedDeliveryPerson._id ? order.assignedDeliveryPerson._id.toString() : order.assignedDeliveryPerson.toString();
    ioInstance.to(`delivery:${deliveryId}`).emit('delivery:updated', order);
  }
  // Notify specific order room
  ioInstance.to(`order:${order._id.toString()}`).emit('order:status_change', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    deliveryStatus: order.deliveryStatus,
  });
};

export const emitDeliveryAssigned = (deliveryPersonId, order) => {
  if (ioInstance) {
    ioInstance.to(`delivery:${deliveryPersonId}`).emit('delivery:assigned', order);
  }
};

export const emitDeliveryLocation = (orderId, location) => {
  if (ioInstance) {
    ioInstance.to(`order:${orderId}`).emit('delivery:location', { orderId, location });
  }
};

export const emitPrescriptionReviewed = (customerId, prescription) => {
  if (ioInstance) {
    ioInstance.to(`user:${customerId}`).emit('prescription:reviewed', prescription);
  }
};

export const emitInventoryAlert = (alertData) => {
  if (ioInstance) {
    ioInstance.to('admin-room').emit('inventory:alert', alertData);
  }
};
