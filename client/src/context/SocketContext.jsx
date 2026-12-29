import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [liveAlerts, setLiveAlerts] = useState([]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socket) {
        socket.off();
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    const socketInstance = io(window.location.origin, {
      auth: { token },
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000,
    });

    socketInstance.on('connect', () => {
      setConnected(true);
    });

    socketInstance.on('disconnect', () => {
      setConnected(false);
    });

    socketInstance.on('connect_error', (err) => {
      // If authentication fails, stop aggressive reconnection loops
      const msg = err?.message || '';
      if (
        msg.includes('Authentication') ||
        msg.includes('token') ||
        msg.includes('account') ||
        msg.includes('handshake')
      ) {
        socketInstance.disconnect();
      }
    });

    socketInstance.on('order:created', (order) => {
      addAlert({
        id: Date.now(),
        type: 'info',
        title: 'New Online Order Placed',
        message: `Order #${order.orderNumber} received for ₹${(order.totalMinor / 100).toFixed(2)}`,
        data: order,
      });
    });

    socketInstance.on('order:updated', (order) => {
      addAlert({
        id: Date.now(),
        type: 'success',
        title: 'Order Status Updated',
        message: `Order #${order.orderNumber} is now ${order.orderStatus}`,
        data: order,
      });
    });

    socketInstance.on('delivery:assigned', (order) => {
      addAlert({
        id: Date.now(),
        type: 'warning',
        title: 'New Delivery Assigned',
        message: `Order #${order.orderNumber} assigned for delivery to ${order.shippingAddress?.recipientName}`,
        data: order,
      });
    });

    socketInstance.on('prescription:reviewed', (rx) => {
      addAlert({
        id: Date.now(),
        type: rx.status === 'APPROVED' ? 'success' : 'error',
        title: `Prescription ${rx.status}`,
        message: rx.status === 'APPROVED' ? 'Your prescription was verified and approved.' : `Prescription rejected: ${rx.reviewNotes}`,
        data: rx,
      });
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.off();
      socketInstance.disconnect();
    };
  }, [isAuthenticated, token]);

  const addAlert = (alert) => {
    setLiveAlerts((prev) => [alert, ...prev.slice(0, 4)]);
    setTimeout(() => {
      setLiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
    }, 6000);
  };

  const removeAlert = (id) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const joinOrderRoom = (orderId) => {
    if (socket && orderId) {
      socket.emit('join:order', { orderId });
    }
  };

  const leaveOrderRoom = (orderId) => {
    if (socket && orderId) {
      socket.emit('leave:order', { orderId });
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        liveAlerts,
        removeAlert,
        joinOrderRoom,
        leaveOrderRoom,
      }}
    >
      {children}
      {/* Toast Notification Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {liveAlerts.map((alert) => (
          <div
            key={alert.id}
            className="pointer-events-auto bg-slate-900 text-white rounded-lg p-4 shadow-xl border border-slate-700 flex items-start justify-between gap-3 animate-slide-in"
          >
            <div>
              <h4 className="font-semibold text-sm text-teal-400">{alert.title}</h4>
              <p className="text-xs text-slate-300 mt-0.5">{alert.message}</p>
            </div>
            <button
              onClick={() => removeAlert(alert.id)}
              className="text-slate-400 hover:text-white text-xs p-1"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
