import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RotateCcw } from 'lucide-react';
import { ALL_CATEGORIES, formatCostTier, getCategoryColor, OAKLAND_CENTER, OAKLAND_ZOOM } from '../constants';
import type { Activity, DistanceOrigin, MapBoundsBox } from '../types';

interface ActivityMapProps {
  activities: Activity[];
  highlightedId: string | null;
  distanceOrigin: DistanceOrigin | null;
  radiusMiles: number;
  searchAsMapMoves: boolean;
  onToggleSearchAsMapMoves: (val: boolean) => void;
  onBoundsChange: (bounds: MapBoundsBox | null) => void;
  onSelectActivity: (activity: Activity) => void;
  onHoverActivity: (id: string | null) => void;
  visible: boolean;
}

export function ActivityMap({
  activities,
  highlightedId,
  distanceOrigin,
  radiusMiles,
  searchAsMapMoves,
  onToggleSearchAsMapMoves,
  onBoundsChange,
  onSelectActivity,
  onHoverActivity,
  visible,
}: ActivityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [isMapMoved, setIsMapMoved] = useState(false);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const onBoundsChangeRef = useRef(onBoundsChange);
  const onSelectRef = useRef(onSelectActivity);
  const onHoverRef = useRef(onHoverActivity);
  const activitiesRef = useRef(activities);

  onBoundsChangeRef.current = onBoundsChange;
  onSelectRef.current = onSelectActivity;
  onHoverRef.current = onHoverActivity;
  activitiesRef.current = activities;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: OAKLAND_CENTER,
      zoom: OAKLAND_ZOOM,
      zoomControl: true,
    });

    const primaryTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });

    primaryTiles.on('tileerror', () => {
      // Fallback to Esri World Street Map (no API key required) if OSM tiles fail
      if (!(map as unknown as { _esriFallbackAdded?: boolean })._esriFallbackAdded) {
        (map as unknown as { _esriFallbackAdded?: boolean })._esriFallbackAdded = true;
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: 'Tiles &copy; Esri',
            maxZoom: 19,
          }
        ).addTo(map);
      }
    });

    primaryTiles.addTo(map);
    radiusLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const emitBounds = () => {
      const b = map.getBounds();
      onBoundsChangeRef.current({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
      const c = map.getCenter();
      const moved =
        Math.abs(c.lat - OAKLAND_CENTER[0]) > 0.002 ||
        Math.abs(c.lng - OAKLAND_CENTER[1]) > 0.002 ||
        map.getZoom() !== OAKLAND_ZOOM;
      setIsMapMoved(moved);
    };

    map.on('moveend', emitBounds);

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      radiusLayerRef.current = null;
      markerMapRef.current.clear();
    };
  }, []);

  // Invalidate size when toggling mobile view
  useEffect(() => {
    if (visible && mapRef.current) {
      const timer = setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  // Render radius circle and origin marker when distanceOrigin or radiusMiles changes
  useEffect(() => {
    const rLayer = radiusLayerRef.current;
    const map = mapRef.current;
    if (!rLayer || !map) return;

    rLayer.clearLayers();
    if (!distanceOrigin) return;

    const circle = L.circle([distanceOrigin.lat, distanceOrigin.lng], {
      radius: radiusMiles * 1609.34,
      color: '#1A6B6D',
      fillColor: '#1A6B6D',
      fillOpacity: 0.08,
      weight: 2,
      dashArray: '6 6',
      interactive: false,
    }).addTo(rLayer);

    const originIcon = L.divIcon({
      className: 'oak-marker-wrap',
      html: '<div class="origin-pin"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    L.marker([distanceOrigin.lat, distanceOrigin.lng], {
      icon: originIcon,
      zIndexOffset: 1200,
    })
      .bindTooltip(`${distanceOrigin.label} (${radiusMiles} mi radius)`, { direction: 'top' })
      .addTo(rLayer);

    map.fitBounds(circle.getBounds(), { padding: [24, 24] });
  }, [distanceOrigin, radiusMiles]);

  // Render markers whenever activities or highlightedId changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    markerMapRef.current.clear();

    // Group co-located programs so multiple pins on the same building don't stack invisibly
    const coordGroups = new Map<string, Activity[]>();
    activities.forEach((act) => {
      if (typeof act.lat !== 'number' || typeof act.lng !== 'number') return;
      const key = `${act.lat.toFixed(4)},${act.lng.toFixed(4)}`;
      const list = coordGroups.get(key);
      if (list) list.push(act);
      else coordGroups.set(key, [act]);
    });

    activities.forEach((act) => {
      if (typeof act.lat !== 'number' || typeof act.lng !== 'number') return;
      const key = `${act.lat.toFixed(4)},${act.lng.toFixed(4)}`;
      const group = coordGroups.get(key) || [act];
      let plotLat = act.lat;
      let plotLng = act.lng;
      if (group.length > 1) {
        const idx = group.indexOf(act);
        const angle = (2 * Math.PI * idx) / group.length;
        const radius = 0.00014; // ~15 meters visual separation
        plotLat += radius * Math.cos(angle);
        plotLng += radius * Math.sin(angle);
      }

      const color = getCategoryColor(act.primaryCategory);
      const isActive = act.id === highlightedId;
      const size = isActive ? 22 : 16;

      const icon = L.divIcon({
        className: 'oak-marker-wrap',
        html: `<div class="oak-pin ${isActive ? 'highlighted' : ''}" style="background-color:${color.hex};"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -10],
      });

      const marker = L.marker([plotLat, plotLng], {
        icon,
        zIndexOffset: isActive ? 1000 : 0,
      });

      const costText = formatCostTier(act.cost);

      const popupContent = document.createElement('div');
      popupContent.className = 'map-popup';
      popupContent.innerHTML = `
        <div class="map-popup-title"></div>
        <div class="map-popup-meta"></div>
        <div style="font-size:0.78rem;font-weight:700;color:#183029;"></div>
        <button type="button" class="map-popup-btn">View Details</button>
      `;
      const titleEl = popupContent.querySelector('.map-popup-title')!;
      titleEl.textContent = act.name;
      const metaEl = popupContent.querySelector('.map-popup-meta')!;
      metaEl.textContent = `${act.neighborhood} · ${act.ages.label}`;
      const statsEl = popupContent.children[2] as HTMLElement;
      statsEl.textContent = costText;
      const btn = popupContent.querySelector('.map-popup-btn')!;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectRef.current(act);
      });

      marker.bindPopup(popupContent);

      marker.on('mouseover', () => {
        onHoverRef.current(act.id);
      });
      marker.on('mouseout', () => {
        onHoverRef.current(null);
      });
      marker.on('click', () => {
        onHoverRef.current(act.id);
        const cardEl = document.getElementById(`card-${act.id}`);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });

      marker.addTo(layer);
      markerMapRef.current.set(act.id, marker);
    });
  }, [activities, highlightedId]);

  const handleResetView = () => {
    mapRef.current?.setView(OAKLAND_CENTER, OAKLAND_ZOOM, { animate: true });
    setIsMapMoved(false);
  };

  return (
    <div className="map-pane" style={{ width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      <div className="map-floating-top">
        <label className="map-control-pill">
          <input
            type="checkbox"
            checked={searchAsMapMoves}
            onChange={(e) => {
              const checked = e.target.checked;
              onToggleSearchAsMapMoves(checked);
              if (checked && mapRef.current) {
                const b = mapRef.current.getBounds();
                onBoundsChange({
                  south: b.getSouth(),
                  west: b.getWest(),
                  north: b.getNorth(),
                  east: b.getEast(),
                });
              } else {
                onBoundsChange(null);
              }
            }}
          />
          Search as I move map
        </label>

        {isMapMoved && (
          <button type="button" className="map-control-pill" onClick={handleResetView}>
            <RotateCcw size={13} />
            Reset Oakland View
          </button>
        )}
      </div>

      <div className="map-legend" aria-label="Map color legend">
        {ALL_CATEGORIES.map((cat) => {
          const c = getCategoryColor(cat);
          return (
            <span key={cat} className="legend-item">
              <span className="cat-dot" style={{ backgroundColor: c.hex }} />
              {c.short}
            </span>
          );
        })}
      </div>
    </div>
  );
}
