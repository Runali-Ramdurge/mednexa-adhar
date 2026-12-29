import { env } from '../config/env.js';

const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);

export const getDeliveryPricingConfig = (settings) => settings?.deliveryPricing || {};

const validateCoordinatePair = (location) => {
  const latitude = toNumber(location?.latitude);
  const longitude = toNumber(location?.longitude);
  if (latitude === null || longitude === null || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
};

const haversineKm = (from, to) => {
  const radians = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371.0088;
  const dLat = radians(to.latitude - from.latitude);
  const dLon = radians(to.longitude - from.longitude);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const getRoadDistanceKm = async (from, to) => {
  const baseUrl = env.DELIVERY_ROUTING_URL;
  if (!baseUrl) throw new Error('Delivery routing provider is not configured.');
  const url = `${baseUrl.replace(/\/$/, '')}/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=false`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Adhar Generic Medicine Store delivery pricing service' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Routing provider returned HTTP ${response.status}.`);
  const payload = await response.json();
  const distanceKm = Number(payload?.routes?.[0]?.distance) / 1000;
  if (!Number.isFinite(distanceKm) || distanceKm < 0) throw new Error('Routing provider returned no usable route.');
  return distanceKm;
};

const resolveDestination = async (destination, address) => {
  const direct = validateCoordinatePair(destination);
  if (direct) return direct;
  if (!env.DELIVERY_GEOCODING_URL || !address) throw new Error('A valid map location is required for the delivery address.');
  const query = [address.street, address.city, address.state, address.postalCode, address.country || 'India'].filter(Boolean).join(', ');
  const url = new URL(env.DELIVERY_GEOCODING_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '1');
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Adhar Generic Medicine Store delivery pricing service' },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Geocoding provider returned HTTP ${response.status}.`);
  const results = await response.json();
  const target = validateCoordinatePair({ latitude: results?.[0]?.lat, longitude: results?.[0]?.lon });
  if (!target) throw new Error('The delivery address could not be located. Please check the address.');
  return target;
};

export const calculateDeliveryQuote = async ({ settings, destination, address }) => {
  const config = getDeliveryPricingConfig(settings);
  const origin = validateCoordinatePair(config.origin);
  const target = await resolveDestination(destination, address);
  if (!origin) throw new Error('The pharmacy delivery origin is not verified yet.');
  if (!target) throw new Error('A valid map location is required for the delivery address.');
  if (!Number.isFinite(config.freeRadiusKm) || config.freeRadiusKm < 0) throw new Error('Free delivery radius is not configured.');
  if (config.ratePerKmMinor === null && config.maximumDistanceKm !== null) {
    // A missing rate is still allowed for free-radius quotes, but not for chargeable routes.
  }

  const distanceKm = config.calculationMethod === 'STRAIGHT_LINE'
    ? haversineKm(origin, target)
    : await getRoadDistanceKm(origin, target);

  if (config.maximumDistanceKm !== null && distanceKm > config.maximumDistanceKm) {
    throw new Error(`This address is outside the maximum delivery distance of ${config.maximumDistanceKm} km.`);
  }

  const chargeableDistanceKm = Math.max(0, distanceKm - config.freeRadiusKm);
  if (chargeableDistanceKm > 0 && !Number.isInteger(config.ratePerKmMinor)) {
    throw new Error('Delivery pricing is not configured for addresses beyond the free delivery radius.');
  }

  const deliveryFeeMinor = chargeableDistanceKm > 0
    ? Math.max(0, Math.round(chargeableDistanceKm * config.ratePerKmMinor))
    : 0;

  return {
    distanceKm: Number(distanceKm.toFixed(3)),
    chargeableDistanceKm: Number(chargeableDistanceKm.toFixed(3)),
    deliveryFeeMinor,
    freeDelivery: deliveryFeeMinor === 0,
    calculationMethod: config.calculationMethod,
    provider: config.calculationMethod === 'STRAIGHT_LINE' ? 'Haversine straight-line calculation' : config.provider || 'Configured road routing provider',
    destinationLocation: target,
    pricingRule: {
      freeRadiusKm: config.freeRadiusKm,
      ratePerKmMinor: config.ratePerKmMinor,
      maximumDistanceKm: config.maximumDistanceKm,
      calculationMethod: config.calculationMethod,
      provider: config.provider,
      rounding: config.rounding,
    },
  };
};
