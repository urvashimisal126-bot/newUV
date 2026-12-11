import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, RotateCcw } from 'lucide-react';
import { useReview } from '../../context/ReviewContext';
import { formatBoroughLabel } from '../../lib/analytics';

type HeatmapMetric = 'open' | 'total' | 'openRate';

interface BoroughGeoPoint {
  borough: string;
  label: string;
  lat: number;
  lng: number;
  total: number;
  open: number;
  closed: number;
  openRate: number;
  intensity: number; // 0..1 normalized
  tier: 'green' | 'yellow' | 'red';
}

const NYC_CENTER: [number, number] = [40.7128, -73.96];
const NYC_ZOOM = 11;

const BOROUGH_COORDS: Record<string, [number, number]> = {
  MANHATTAN: [40.7831, -73.9712],
  BROOKLYN: [40.6782, -73.9442],
  QUEENS: [40.7282, -73.7949],
  BRONX: [40.8448, -73.8648],
  'STATEN ISLAND': [40.5795, -74.1502],
};

function getTierFromIntensity(intensity: number): 'green' | 'yellow' | 'red' {
  if (intensity >= 0.66) return 'red';
  if (intensity >= 0.33) return 'yellow';
  return 'green';
}

function getTierColors(tier: 'green' | 'yellow' | 'red') {
  switch (tier) {
    case 'red':
      return {
        stroke: '#DC2626',
        fill: '#EF4444',
        badgeBg: 'bg-red-50 text-red-700 border-red-200',
        label: 'High',
      };
    case 'yellow':
      return {
        stroke: '#D97706',
        fill: '#FACC15',
        badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
        label: 'Moderate',
      };
    case 'green':
      return {
        stroke: '#16A34A',
        fill: '#22C55E',
        badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        label: 'Low',
      };
  }
}

function extractLatLng(raw: Record<string, string>): [number, number] | null {
  const latKey = Object.keys(raw).find((k) => /^(lat|latitude)$/i.test(k.trim()));
  const lngKey = Object.keys(raw).find((k) => /^(lon|lng|long|longitude)$/i.test(k.trim()));
  if (!latKey || !lngKey) return null;
  const lat = Number.parseFloat(raw[latKey]);
  const lng = Number.parseFloat(raw[lngKey]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 40.4 || lat > 41.0 || lng < -74.35 || lng > -73.65) return null;
  return [lat, lng];
}

/**
 * Custom Leaflet canvas layer that renders smooth Green -> Yellow -> Red radial heat blobs.
 */
function createHeatCanvasLayer(
  points: Array<{ lat: number; lng: number; weight: number; radiusPx: number }>
): L.Layer {
  const HeatLayer = L.Layer.extend({
    onAdd(map: L.Map) {
      this._map = map;
      const canvas = L.DomUtil.create('canvas', 'leaflet-heatmap-layer') as HTMLCanvasElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.pointerEvents = 'none';
      this._canvas = canvas;

      const pane = map.getPanes().overlayPane;
      pane.appendChild(canvas);

      map.on('moveend zoomend resize', this._redraw, this);
      this._redraw();
    },
    onRemove(map: L.Map) {
      map.off('moveend zoomend resize', this._redraw, this);
      if (this._canvas && this._canvas.parentNode) {
        this._canvas.parentNode.removeChild(this._canvas);
      }
    },
    _redraw() {
      const map: L.Map = this._map;
      const canvas: HTMLCanvasElement = this._canvas;
      if (!map || !canvas) return;

      const size = map.getSize();
      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(canvas, topLeft);

      canvas.width = size.x;
      canvas.height = size.y;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, size.x, size.y);

      // Draw grayscale intensity stamps first
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = size.x;
      tempCanvas.height = size.y;
      const tCtx = tempCanvas.getContext('2d');
      if (!tCtx) return;

      for (const pt of points) {
        const containerPt = map.latLngToContainerPoint([pt.lat, pt.lng]);
        const r = pt.radiusPx;
        const grad = tCtx.createRadialGradient(
          containerPt.x,
          containerPt.y,
          0,
          containerPt.x,
          containerPt.y,
          r
        );
        const alpha = Math.max(0.18, Math.min(0.95, pt.weight));
        grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
        grad.addColorStop(0.55, `rgba(0, 0, 0, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        tCtx.fillStyle = grad;
        tCtx.beginPath();
        tCtx.arc(containerPt.x, containerPt.y, r, 0, Math.PI * 2);
        tCtx.fill();
      }

      // Colorize alpha channel into Green -> Yellow -> Red ramp
      const img = tCtx.getImageData(0, 0, size.x, size.y);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const t = a / 255; // 0..1

        let r = 0;
        let g = 0;
        let b = 0;
        if (t < 0.5) {
          // Green (#22C55E) -> Yellow (#FACC15)
          const k = t / 0.5;
          r = Math.round(34 + (250 - 34) * k);
          g = Math.round(197 + (204 - 197) * k);
          b = Math.round(94 + (21 - 94) * k);
        } else {
          // Yellow (#FACC15) -> Red (#EF4444)
          const k = (t - 0.5) / 0.5;
          r = Math.round(250 + (239 - 250) * k);
          g = Math.round(204 + (68 - 204) * k);
          b = Math.round(21 + (68 - 21) * k);
        }

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = Math.min(205, Math.round(a * 0.85));
      }

      ctx.putImageData(img, 0, 0);
    },
  });

  return new (HeatLayer as unknown as { new (): L.Layer })();
}

export function BoroughMapHeatmap() {
  const { boroughRows, filteredRecords, filters, setFilterPatch, voiceLanguage } = useReview();
  const isHi = voiceLanguage === 'hinglish';
  const [metric, setMetric] = useState<HeatmapMetric>('open');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.Layer | null>(null);

  const coordinatePoints = useMemo(() => {
    const pts: Array<{ lat: number; lng: number; isOpen: boolean }> = [];
    for (const r of filteredRecords) {
      const coords = extractLatLng(r.rawRecord);
      if (coords) {
        pts.push({ lat: coords[0], lng: coords[1], isOpen: r.statusGroup === 'open' });
      }
    }
    return pts;
  }, [filteredRecords]);

  const hasExactCoords = coordinatePoints.length > 0;

  const boroughGeoPoints = useMemo<BoroughGeoPoint[]>(() => {
    const valid = boroughRows.filter((b) => BOROUGH_COORDS[b.borough]);
    if (valid.length === 0) return [];

    const values = valid.map((b) => {
      if (metric === 'total') return b.totalRequests;
      if (metric === 'open') return b.openCount;
      const known = b.openCount + b.closedCount;
      return known > 0 ? (b.openCount / known) * 100 : 0;
    });

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal;

    return valid.map((b, idx) => {
      const [lat, lng] = BOROUGH_COORDS[b.borough];
      const known = b.openCount + b.closedCount;
      const openRate = known > 0 ? (b.openCount / known) * 100 : 0;
      const val = values[idx];
      const intensity = span > 0 ? (val - minVal) / span : val > 0 ? 0.5 : 0;
      return {
        borough: b.borough,
        label: formatBoroughLabel(b.borough),
        lat,
        lng,
        total: b.totalRequests,
        open: b.openCount,
        closed: b.closedCount,
        openRate,
        intensity,
        tier: getTierFromIntensity(intensity),
      };
    });
  }, [boroughRows, metric]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: NYC_CENTER,
      zoom: NYC_ZOOM,
      minZoom: 10,
      maxZoom: 16,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
      heatLayerRef.current = null;
    };
  }, []);

  // Update heat layer & interactive borough markers when data or metric changes
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }

    const heatPts: Array<{ lat: number; lng: number; weight: number; radiusPx: number }> = [];

    if (hasExactCoords) {
      const sample = coordinatePoints.slice(0, 2500);
      for (const p of sample) {
        if (metric === 'open' && !p.isOpen) continue;
        heatPts.push({
          lat: p.lat,
          lng: p.lng,
          weight: p.isOpen ? 0.55 : 0.35,
          radiusPx: 26,
        });
      }
    } else {
      for (const b of boroughGeoPoints) {
        if (b.total === 0) continue;
        heatPts.push({
          lat: b.lat,
          lng: b.lng,
          weight: Math.max(0.22, b.intensity),
          radiusPx: 72,
        });
      }
    }

    if (heatPts.length > 0) {
      const heatLayer = createHeatCanvasLayer(heatPts);
      heatLayer.addTo(map);
      heatLayerRef.current = heatLayer;
    }

    for (const b of boroughGeoPoints) {
      const colors = getTierColors(b.tier);
      const isSelected = filters.borough === b.borough;

      const marker = L.circleMarker([b.lat, b.lng], {
        radius: isSelected ? 14 : 11,
        color: isSelected ? '#101B35' : colors.stroke,
        weight: isSelected ? 3 : 2,
        fillColor: colors.fill,
        fillOpacity: 0.9,
      });

      const metricValueText =
        metric === 'open'
          ? `${b.open.toLocaleString()} open`
          : metric === 'total'
            ? `${b.total.toLocaleString()} total`
            : `${b.openRate.toFixed(1)}% open`;

      marker.bindTooltip(
        `<div style="font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.4;">
          <strong style="color:#101B35;">${b.label}</strong><br/>
          <span>${metricValueText}</span><br/>
          <span style="color:#64748B;">Total: ${b.total.toLocaleString()} · Open: ${b.open.toLocaleString()} (${b.openRate.toFixed(1)}%)</span><br/>
          <span style="color:#4263EB;font-weight:600;">Click to ${isSelected ? 'clear filter' : 'filter borough'}</span>
        </div>`,
        { direction: 'top', offset: [0, -8] }
      );

      marker.on('click', () => {
        setFilterPatch({ borough: isSelected ? 'ALL' : b.borough });
      });

      marker.addTo(group);
    }
  }, [boroughGeoPoints, coordinatePoints, hasExactCoords, metric, filters.borough, setFilterPatch]);

  const handleResetView = () => {
    mapRef.current?.setView(NYC_CENTER, NYC_ZOOM, { animate: true });
  };

  return (
    <section className="p-6 rounded-2xl bg-white border border-[#E7EAF2] shadow-[0_1px_3px_rgba(16,27,53,0.04)] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#4263EB]" />
            <h2 className="font-display text-base font-bold text-[#101B35]">
              {isHi ? 'NYC Map Heatmap (Ilaka-war)' : 'NYC Geographic Heatmap (OpenStreetMap)'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {hasExactCoords
              ? isHi
                ? `${coordinatePoints.length.toLocaleString()} requests laal / peele / hare rang mein.`
                : `Plotting ${coordinatePoints.length.toLocaleString()} geocoded requests in red / yellow / green.`
              : isHi
                ? 'Borough ke hisab se bheed map par. Filter karne ke liye kisi borough par click karein.'
                : 'Borough-level intensity mapped onto NYC via OpenStreetMap. Click any borough hotspot to filter.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2]">
            {(
              [
                { id: 'open', label: isHi ? 'Open Baki' : 'Open Backlog' },
                { id: 'total', label: isHi ? 'Kul Volume' : 'Total Volume' },
                { id: 'openRate', label: 'Open Rate %' },
              ] as { id: HeatmapMetric; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  metric === opt.id
                    ? 'bg-white text-[#101B35] shadow-xs'
                    : 'text-slate-500 hover:text-[#101B35]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetView}
            title="Reset map zoom to NYC"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-600 bg-[#F5F7FC] border border-[#E7EAF2] hover:bg-slate-100 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isHi ? 'Map Reset' : 'Reset View'}</span>
          </button>
        </div>
      </div>

      {/* Red / Yellow / Green Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#F5F7FC] border border-[#E7EAF2] text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-[#101B35]">
            {isHi ? 'Intensity Scale:' : 'Intensity Scale:'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#22C55E] border border-[#16A34A]" />
            <span>{isHi ? 'Hara (Kam)' : 'Green (Low)'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#FACC15] border border-[#D97706]" />
            <span>{isHi ? 'Peela (Madhyam)' : 'Yellow (Moderate)'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#EF4444] border border-[#DC2626]" />
            <span>{isHi ? 'Laal (Zyada Bheed)' : 'Red (High Hotspot)'}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {boroughGeoPoints.map((b) => {
            const colors = getTierColors(b.tier);
            const active = filters.borough === b.borough;
            return (
              <button
                key={b.borough}
                type="button"
                onClick={() => setFilterPatch({ borough: active ? 'ALL' : b.borough })}
                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-all ${
                  colors.badgeBg
                } ${active ? 'ring-2 ring-[#101B35]' : 'hover:opacity-85'}`}
              >
                {b.label}:{' '}
                {metric === 'open'
                  ? b.open.toLocaleString()
                  : metric === 'total'
                    ? b.total.toLocaleString()
                    : `${b.openRate.toFixed(0)}%`}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={mapContainerRef}
        className="w-full h-[380px] rounded-xl overflow-hidden border border-[#E7EAF2] z-0"
        aria-label="NYC 311 Service Request Geographic Heatmap"
      />
    </section>
  );
}
