import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MedicineDetailPage } from '../pages/MedicineDetailPage';
import api from '../services/api';

// Mock api
vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

// Mock AuthContext
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { _id: 'cust-1', role: 'CUSTOMER', name: 'Test Customer' },
    isAuthenticated: true,
    isCustomer: true,
    token: 'test-token',
    isLoading: false,
  }),
}));

// Mock CartContext
const mockAddToCart = vi.fn();
vi.mock('../context/CartContext', () => ({
  useCart: () => ({
    cart: { items: [], totalMinor: 0 },
    addToCart: mockAddToCart,
  }),
}));

describe('MedicineDetailPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockMedicine = {
    _id: '6adc53163e43a1873f86647b',
    name: 'Development Amoxicillin 500 mg',
    genericName: 'Amoxicillin Trihydrate',
    dosageForm: 'Capsule',
    packSize: '10 Capsules/Strip',
    strength: '500 mg',
    sku: 'DEV-AMOX-500',
    sellingPriceMinor: 30880,
    totalStockQuantity: 20,
    taxRatePercent: 12,
    prescriptionRequired: true,
    catalogStatus: 'DEVELOPMENT',
    manufacturer: 'Test Pharma Labs',
    category: { _id: 'cat-1', name: 'Antibiotics' },
    demoData: { isDemo: true, label: 'Illustrative demo item' },
  };

  it('fetches and displays medicine details accurately from backend', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        success: true,
        medicine: mockMedicine,
        ratingSummary: { averageRating: 4.8, reviewCount: 15 },
        reviews: [],
      },
    });

    render(
      <MemoryRouter initialEntries={['/medicines/6adc53163e43a1873f86647b']}>
        <Routes>
          <Route path="/medicines/:id" element={<MedicineDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Verify loading spinner first
    expect(screen.getByText(/loading medicine details/i)).toBeInTheDocument();

    // Verify medicine details rendered
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Development Amoxicillin 500 mg' })).toBeInTheDocument();
    });

    expect(screen.getByText(/Generic: Amoxicillin Trihydrate/i)).toBeInTheDocument();
    expect(screen.getByText('Antibiotics')).toBeInTheDocument();
    expect(screen.getByText('Doctor Prescription (Rx) Required')).toBeInTheDocument();
    expect(screen.getByText('₹308.80')).toBeInTheDocument();
    expect(screen.getByText(/In Stock \(20 units\)/i)).toBeInTheDocument();
    expect(screen.getByText('DEV-AMOX-500')).toBeInTheDocument();
    expect(screen.getByText('Test Pharma Labs')).toBeInTheDocument();
    expect(screen.getByText(/Back to Catalogue/i)).toBeInTheDocument();
  });

  it('displays proper not-found state with link back to catalogue when medicine is not found', async () => {
    api.get.mockRejectedValueOnce({
      response: { status: 404, data: { success: false, message: 'Medicine not found.' } },
    });

    render(
      <MemoryRouter initialEntries={['/medicines/non-existent-id']}>
        <Routes>
          <Route path="/medicines/:id" element={<MedicineDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Medicine Not Found')).toBeInTheDocument();
    });

    const catalogueLink = screen.getByRole('link', { name: /back to catalogue/i });
    expect(catalogueLink).toBeInTheDocument();
    expect(catalogueLink.getAttribute('href')).toBe('/shop');
  });

  it('displays error state on network or server error without silently redirecting', async () => {
    api.get.mockRejectedValueOnce(new Error('Network error'));

    render(
      <MemoryRouter initialEntries={['/medicines/6adc53163e43a1873f86647b']}>
        <Routes>
          <Route path="/medicines/:id" element={<MedicineDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Unable to Load Medicine')).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: /back to catalogue/i })).toBeInTheDocument();
  });

  it('supports alternative route parameter :medicineId as well as :id', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        success: true,
        medicine: mockMedicine,
        ratingSummary: { averageRating: 4.5, reviewCount: 5 },
        reviews: [],
      },
    });

    render(
      <MemoryRouter initialEntries={['/medicines/6adc53163e43a1873f86647b']}>
        <Routes>
          <Route path="/medicines/:medicineId" element={<MedicineDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Development Amoxicillin 500 mg' })).toBeInTheDocument();
    });
    expect(api.get).toHaveBeenCalledWith('/medicines/6adc53163e43a1873f86647b');
  });

  it('calls addToCart when clicking Add to Cart button', async () => {
    mockAddToCart.mockResolvedValueOnce({ success: true });
    api.get.mockResolvedValueOnce({
      data: {
        success: true,
        medicine: mockMedicine,
        ratingSummary: { averageRating: 4.5, reviewCount: 5 },
        reviews: [],
      },
    });

    render(
      <MemoryRouter initialEntries={['/medicines/6adc53163e43a1873f86647b']}>
        <Routes>
          <Route path="/medicines/:id" element={<MedicineDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Development Amoxicillin 500 mg' })).toBeInTheDocument();
    });

    const addBtn = screen.getByRole('button', { name: /add to cart/i });
    fireEvent.click(addBtn);

    expect(mockAddToCart).toHaveBeenCalledWith('6adc53163e43a1873f86647b', 1);
  });
});

describe('Storefront Medicine Card Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockMedicines = [
    {
      _id: 'med-123',
      name: 'Paracetamol 500 mg',
      genericName: 'Paracetamol',
      dosageForm: 'Tablet',
      packSize: '10 Tablets',
      strength: '500 mg',
      sellingPriceMinor: 2500,
      totalStockQuantity: 100,
      prescriptionRequired: false,
      catalogStatus: 'VERIFIED',
    },
  ];

  it('renders HomePage medicine card with correct /medicines/:id targets', async () => {
    const { HomePage } = await import('../pages/HomePage');
    api.get.mockImplementation((url) => {
      if (url.includes('/categories')) {
        return Promise.resolve({ data: { success: true, categories: [] } });
      }
      if (url.includes('/medicines')) {
        return Promise.resolve({ data: { success: true, medicines: mockMedicines } });
      }
      return Promise.resolve({ data: { success: true } });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/medicines/:id" element={<div data-testid="detail-page">Detail Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Paracetamol 500 mg')).toBeInTheDocument();
    });

    // Check title link points to /medicines/med-123
    const titleLink = screen.getByRole('link', { name: /paracetamol 500 mg/i });
    expect(titleLink.getAttribute('href')).toBe('/medicines/med-123');

    // Check View Details button points to /medicines/med-123
    const viewDetailsLink = screen.getByRole('link', { name: /view details/i });
    expect(viewDetailsLink.getAttribute('href')).toBe('/medicines/med-123');
  });

  it('renders ShopPage medicine card with correct /medicines/:id targets', async () => {
    const { ShopPage } = await import('../pages/ShopPage');
    api.get.mockImplementation((url) => {
      if (url.includes('/categories')) {
        return Promise.resolve({ data: { success: true, categories: [] } });
      }
      if (url.includes('/medicines')) {
        return Promise.resolve({ data: { success: true, medicines: mockMedicines, pages: 1, total: 1 } });
      }
      return Promise.resolve({ data: { success: true } });
    });

    render(
      <MemoryRouter initialEntries={['/shop']}>
        <Routes>
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/medicines/:id" element={<div data-testid="detail-page">Detail Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Paracetamol 500 mg')).toBeInTheDocument();
    });

    const titleLink = screen.getByRole('link', { name: /paracetamol 500 mg/i });
    expect(titleLink.getAttribute('href')).toBe('/medicines/med-123');

    const viewDetailsLink = screen.getByRole('link', { name: /view details/i });
    expect(viewDetailsLink.getAttribute('href')).toBe('/medicines/med-123');
  });
});

