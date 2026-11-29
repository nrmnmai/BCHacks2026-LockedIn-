// Tiny location maps. Put <div class="mini-map" data-map="City" data-km="25" data-remote="1"></div> in any HTML;
// mountMaps() turns them into real maps (Leaflet + CARTO dark tiles), or a stylized fallback if offline.
import { coords, cityLabel } from './places.js';

function fallback(el, city, radius) {
  el.classList.add('fallback');
  el.innerHTML = `<div class="fm-grid"></div><div class="fm-ring" style="--r:${Math.min(80, 20 + radius)}px"></div><div class="fm-dot"></div><div class="fm-label">${cityLabel(city)}</div>`;
}

export function mountMaps(root = document) {
  root.querySelectorAll('[data-map]:not(.ready)').forEach((el) => {
    el.classList.add('ready');
    const city = el.dataset.map;
    const radius = Number(el.dataset.km) || 25;
    const L = window.L;
    if (!L) return fallback(el, city, radius);
    try {
      const [lat, lng] = coords(city);
      const map = L.map(el, {
        zoomControl: false,
        attributionControl: true,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        touchZoom: false,
      });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap · © CARTO',
        subdomains: 'abcd',
        maxZoom: 18,
      }).addTo(map);
      const circle = L.circle([lat, lng], { radius: radius * 1000, color: '#c6ff3d', weight: 2, fillColor: '#c6ff3d', fillOpacity: 0.12 }).addTo(map);
      L.circleMarker([lat, lng], { radius: 6, color: '#0b0d10', weight: 2, fillColor: '#c6ff3d', fillOpacity: 1 }).addTo(map);
      map.fitBounds(circle.getBounds(), { padding: [12, 12] });
      // Re-fit once the element has its final size (cards animate in).
      setTimeout(() => {
        map.invalidateSize();
        map.fitBounds(circle.getBounds(), { padding: [12, 12] });
      }, 350);
    } catch {
      fallback(el, city, radius);
    }
  });
}

/** HTML for a map card body. */
export const mapHTML = (city, radiusKm, remote, height = 150) =>
  `<div class="mini-map" style="height:${height}px" data-map="${city}" data-km="${radiusKm}"></div>
   <div class="row between mt8 small dim"><span>📍 ${cityLabel(city)}</span><span>${remote ? '🌐 Remote OK · ' : ''}within ${radiusKm} km</span></div>`;
