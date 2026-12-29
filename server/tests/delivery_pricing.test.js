import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { calculateDeliveryQuote } from '../src/services/deliveryPricing.service.js';
import { env } from '../src/config/env.js';

const settings = (overrides = {}) => ({
  deliveryPricing: {
    freeRadiusKm: 10,
    ratePerKmMinor: 1250,
    calculationMethod: 'ROAD_ROUTE',
    provider: 'test-router',
    maximumDistanceKm: null,
    rounding: 'Nearest minor currency unit',
    origin: { latitude: 16, longitude: 74 },
    ...overrides,
  },
});

const destination = { latitude: 16.1, longitude: 74.1 };

describe('distance-based delivery pricing', () => {
  beforeEach(() => {
    env.DELIVERY_ROUTING_URL = 'https://test-router.invalid';
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ routes: [{ distance: 0 }] }),
    })));
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([
    [5, 0],
    [10, 0],
    [10.1, 125],
    [15, 6250],
  ])('calculates %s km as %s minor units', async (distanceKm, fee) => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ routes: [{ distance: distanceKm * 1000 }] }) });
    const quote = await calculateDeliveryQuote({ settings: settings(), destination });
    expect(quote.deliveryFeeMinor).toBe(fee);
  });

  it('blocks a chargeable route when the rate is missing', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ routes: [{ distance: 15000 }] }) });
    await expect(calculateDeliveryQuote({ settings: settings({ ratePerKmMinor: null }), destination }))
      .rejects.toThrow('pricing is not configured');
  });

  it('supports disclosed straight-line calculation without a routing call', async () => {
    const quote = await calculateDeliveryQuote({ settings: settings({ calculationMethod: 'STRAIGHT_LINE' }), destination: { latitude: 16, longitude: 74.1 } });
    expect(quote.calculationMethod).toBe('STRAIGHT_LINE');
    expect(quote.provider).toContain('straight-line');
    expect(fetch).not.toHaveBeenCalled();
  });
});
