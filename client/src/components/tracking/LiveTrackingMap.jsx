import React, { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const courierIcon = L.divIcon({ className: '', html: '<div style="background:#0f766e;color:#fff;border:3px solid #fff;border-radius:999px;width:34px;height:34px;display:grid;place-items:center;box-shadow:0 2px 8px #0005;font-size:18px">🚚</div>', iconSize: [34, 34], iconAnchor: [17, 17] });
const destinationIcon = L.divIcon({ className: '', html: '<div style="background:#e11d48;color:#fff;border:3px solid #fff;border-radius:999px;width:30px;height:30px;display:grid;place-items:center;box-shadow:0 2px 8px #0005;font-size:16px">●</div>', iconSize: [30, 30], iconAnchor: [15, 15] });

const FitPoints = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 15);
    if (points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }, [map, points]);
  return null;
};

export const LiveTrackingMap = ({ location, destination, agentName, lastUpdated }) => {
  const courier = location && [Number(location.latitude), Number(location.longitude)];
  const target = destination && [Number(destination.latitude), Number(destination.longitude)];
  const points = [courier, target].filter((point) => point && point.every(Number.isFinite));
  const center = points[0] || [20.5937, 78.9629];
  const isStale = lastUpdated && Date.now() - new Date(lastUpdated).getTime() > 120000;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div className="h-[320px] sm:h-[420px]">
        <MapContainer center={center} zoom={points.length ? 14 : 5} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitPoints points={points} />
          {courier && courier.every(Number.isFinite) && (
            <Marker position={courier} icon={courierIcon}>
              <Popup>{agentName || 'Delivery partner'}<br />Latest verified location</Popup>
            </Marker>
          )}
          {target && target.every(Number.isFinite) && (
            <Marker position={target} icon={destinationIcon}>
              <Popup>Delivery destination</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] text-slate-600">
        <span>{courier ? (isStale ? 'Courier location is stale; waiting for a newer GPS update.' : 'Courier location is live.') : 'Live location will appear when your delivery partner starts sharing GPS.'}</span>
        {lastUpdated && <span>Last update: {new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>
      {!target && <div className="border-t border-slate-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-800">Destination coordinates are not available for this saved address, so only verified courier GPS can be shown.</div>}
    </div>
  );
};
