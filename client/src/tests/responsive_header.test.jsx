import React from 'react';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CustomerLayout } from '../layouts/CustomerLayout';

// Mock API call to /settings
vi.mock('../services/api', () => ({
  default: {
    get: vi.fn().mockResolvedValue({
      data: {
        success: true,
        settings: {
          storeName: 'Adhar Generic Medicine Store',
          supportHours: '9:00 AM - 9:00 PM',
          phone: '+91 98765 43210',
          drugLicenseNumber: 'DL-2026-TEST',
          gstin: '27AAAAA0000A1Z5',
        },
      },
    }),
  },
}));

let mockAuthState = {
  user: null,
  isAuthenticated: false,
  logout: vi.fn(),
  isStoreAdmin: false,
  isDeliveryPerson: false,
};

let mockCartState = {
  cart: { items: [], itemCount: 3, totalAmount: 450 },
  addToCart: vi.fn(),
  removeFromCart: vi.fn(),
  updateQuantity: vi.fn(),
  clearCart: vi.fn(),
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../context/CartContext', () => ({
  useCart: () => mockCartState,
}));

const renderLayout = () => {
  return render(
    <MemoryRouter>
      <CustomerLayout />
    </MemoryRouter>
  );
};

describe('Adhar Generic Medicine Store - Responsive Header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = {
      user: null,
      isAuthenticated: false,
      logout: vi.fn(),
      isStoreAdmin: false,
      isDeliveryPerson: false,
    };
    mockCartState = {
      cart: { items: [], itemCount: 3, totalAmount: 450 },
      addToCart: vi.fn(),
      removeFromCart: vi.fn(),
      updateQuantity: vi.fn(),
      clearCart: vi.fn(),
    };
  });

  it('renders the brand title in exactly two lines with subtitle', () => {
    renderLayout();

    // Scope checks within header
    const header = screen.getByRole('banner');

    // Check M+ logo
    const logoBadge = within(header).getByText('M+');
    expect(logoBadge).toBeInTheDocument();

    // Check Line 1: Adhar Generic
    const line1 = within(header).getByText((content, element) => {
      return element?.tagName.toLowerCase() === 'span' && element?.textContent?.trim() === 'Adhar Generic';
    });
    expect(line1).toBeInTheDocument();
    expect(line1.className).toContain('block');

    // Check Line 2: Medicine Store
    const line2 = within(header).getByText('Medicine Store');
    expect(line2).toBeInTheDocument();
    expect(line2.className).toContain('block');

    // Check Subtitle: Pharmacy & Delivery
    const subtitle = within(header).getByText('Pharmacy & Delivery');
    expect(subtitle).toBeInTheDocument();
    expect(subtitle.className).toContain('block');
  });

  it('renders the cart icon with badge and clickable link to /cart on all screens', () => {
    mockCartState = {
      cart: { items: [{ id: 1 }], itemCount: 5, totalAmount: 700 },
      addToCart: vi.fn(),
      removeFromCart: vi.fn(),
      updateQuantity: vi.fn(),
      clearCart: vi.fn(),
    };
    renderLayout();

    const cartLinks = screen.getAllByRole('link', { name: /shopping cart/i });
    expect(cartLinks.length).toBeGreaterThanOrEqual(1);
    expect(cartLinks[0]).toHaveAttribute('href', '/cart');

    // Item count badge is visible
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('renders dedicated search bars and handles search input', () => {
    renderLayout();

    const searchInputs = screen.getAllByPlaceholderText(/Search genuine medicines/i);
    expect(searchInputs.length).toBe(2); // One desktop, one mobile/tablet row

    fireEvent.change(searchInputs[1], { target: { value: 'Paracetamol' } });
    expect(searchInputs[1].value).toBe('Paracetamol');
  });

  it('renders desktop navigation actions when unauthenticated', () => {
    mockAuthState = {
      user: null,
      isAuthenticated: false,
      logout: vi.fn(),
      isStoreAdmin: false,
      isDeliveryPerson: false,
    };
    renderLayout();

    // Browse Shop
    expect(screen.getByRole('link', { name: 'Browse Shop' })).toHaveAttribute('href', '/shop');

    // Upload Rx
    expect(screen.getByRole('link', { name: /Upload Rx/i })).toHaveAttribute('href', '/prescriptions');

    // Sign In & Register links exist
    const signInLinks = screen.getAllByRole('link', { name: 'Sign In' });
    expect(signInLinks.length).toBeGreaterThanOrEqual(1);
    expect(signInLinks[0]).toHaveAttribute('href', '/login');

    const registerLinks = screen.getAllByRole('link', { name: 'Register' });
    expect(registerLinks.length).toBeGreaterThanOrEqual(1);
    expect(registerLinks[0]).toHaveAttribute('href', '/register');
  });

  it('opens mobile hamburger drawer and allows navigation on small screens', async () => {
    renderLayout();

    const menuButton = screen.getByRole('button', { name: /open menu/i });
    expect(menuButton).toBeInTheDocument();

    // Drawer is initially not rendered
    expect(screen.queryByText('Support & Help Center')).not.toBeInTheDocument();

    // Click menu button
    fireEvent.click(menuButton);

    // Mobile drawer navigation items are now visible
    expect(screen.getByText('Support & Help Center')).toBeInTheDocument();
    expect(screen.getByText('Upload Prescription (Rx)')).toBeInTheDocument();
    expect(screen.getByText('Track Orders')).toBeInTheDocument();

    // Clicking Escape closes drawer
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByText('Support & Help Center')).not.toBeInTheDocument();
    });
  });

  it('renders user account menu and options when authenticated', () => {
    const mockLogout = vi.fn();
    mockAuthState = {
      isAuthenticated: true,
      user: { name: 'Dr. Ramesh Kumar', role: 'customer' },
      logout: mockLogout,
      isStoreAdmin: false,
      isDeliveryPerson: false,
    };
    renderLayout();

    const accountButton = screen.getByRole('button', { name: /User Account Menu/i });
    expect(accountButton).toBeInTheDocument();

    // Click to open dropdown
    fireEvent.click(accountButton);

    expect(screen.getByText('Signed in as')).toBeInTheDocument();
    expect(screen.getAllByText('Dr. Ramesh Kumar').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('My Orders & Tracking')).toBeInTheDocument();
    expect(screen.getByText('Account & Addresses')).toBeInTheDocument();

    const signOutBtn = screen.getByRole('button', { name: /Sign Out/i });
    expect(signOutBtn).toBeInTheDocument();
    fireEvent.click(signOutBtn);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });
});
