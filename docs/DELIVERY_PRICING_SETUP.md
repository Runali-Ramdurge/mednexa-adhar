# Distance-based delivery pricing

The backend now calculates delivery charges from the verified pharmacy origin to the customer address. The rule is:

`max(0, route distance in km - free radius) × rate per km`

The result is rounded once to the nearest minor currency unit. The quote is recalculated at checkout and recalculated again during order creation. The order stores `deliveryDistanceKm` and `deliveryPricingSnapshot`, so later Admin changes do not alter an existing order. COD and online payments both use the stored server total.

## Required setup before delivery checkout can be enabled

1. Run `npm run migrate:adhar-store` from `server/` against each intended database. The profile migration updates only the requested store name, phone, address, and closing-time text; it does not alter customer, medicine, order, invoice, or payment records.
2. Configure a production-approved OSRM-compatible routing endpoint in the server-only environment:

   `DELIVERY_ROUTING_URL=https://your-approved-routing-provider`

   The backend calls `/route/v1/driving/{originLon},{originLat};{destinationLon},{destinationLat}?overview=false`.
   Configure the corresponding geocoder endpoint with `DELIVERY_GEOCODING_URL` (an approved provider endpoint accepting `q`, `format`, and `limit` parameters) when customer addresses do not already contain verified coordinates.
3. In Admin → Store Settings, enter the provider name, free radius (10 km), per-kilometre rate, and maximum distance if applicable.
4. Enter the precise pharmacy entrance coordinates only after verifying them with the owner/provider. Coordinates and rates are intentionally blank by default.

No routing API secret is accepted by the frontend. If the routing provider, origin, address location, or chargeable rate is unavailable, checkout fails with a serviceability/configuration message instead of fabricating a distance or charging zero.
