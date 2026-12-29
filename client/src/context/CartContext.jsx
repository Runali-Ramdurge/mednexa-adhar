import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { isAuthenticated, isCustomer } = useAuth();
  const [cart, setCart] = useState({
    items: [],
    subtotalMinor: 0,
    taxMinor: 0,
    deliveryFeeMinor: 0,
    totalMinor: 0,
    prescriptionRequired: false,
    itemCount: 0,
  });
  const [loading, setLoading] = useState(false);

  const fetchCart = async () => {
    if (!isAuthenticated || !isCustomer) {
      setCart({
        items: [],
        subtotalMinor: 0,
        taxMinor: 0,
        deliveryFeeMinor: 0,
        totalMinor: 0,
        prescriptionRequired: false,
        itemCount: 0,
      });
      return;
    }

    try {
      setLoading(true);
      const res = await api.get('/cart');
      if (res.data?.success) {
        setCart(res.data.cart);
      }
    } catch (err) {
      console.error('Failed to load cart', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, [isAuthenticated, isCustomer]);

  const addToCart = async (medicineId, quantity = 1) => {
    const res = await api.post('/cart/items', { medicineId, quantity });
    if (res.data?.success) {
      setCart(res.data.cart);
    }
    return res.data;
  };

  const updateQuantity = async (medicineId, quantity) => {
    const res = await api.post('/cart/items', { medicineId, quantity });
    if (res.data?.success) {
      setCart(res.data.cart);
    }
    return res.data;
  };

  const removeFromCart = async (medicineId) => {
    const res = await api.delete(`/cart/items/${medicineId}`);
    if (res.data?.success) {
      setCart(res.data.cart);
    }
    return res.data;
  };

  const clearCart = async () => {
    await api.delete('/cart');
    setCart({
      items: [],
      subtotalMinor: 0,
      taxMinor: 0,
      deliveryFeeMinor: 0,
      totalMinor: 0,
      prescriptionRequired: false,
      itemCount: 0,
    });
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart: fetchCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
