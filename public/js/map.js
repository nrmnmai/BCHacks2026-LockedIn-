// Tiny location maps. Put <div class="mini-map" data-map="City" data-km="25" data-remote="1"></div> in any HTML;
// mountMaps() turns them into real maps (Leaflet + OpenStreetMap tiles, darkened in CSS), or a stylized fallback if offline.
import { coords, cityLabel, km as distanceKm } from './places.js';

function fallback(el, city, radius, city2) {
  el.classList.add('fallback');
  el.innerHTML = `<div class="fm-grid"></div><div class="fm-ring" style="--r:${Math.min(80, 20 + radius)}px"></div><div class="fm-dot"></div><div class="fm-label">${cityLabel(city)}${
    city2 && city2 !== city ? ` ↔ ${cityLabel(city2)} · ${distanceKm(city, city2)} km` : ''
  }</div>`;
}

export function mountMaps(root = document) {
  root.querySelectorAll('[data-map]:not(.ready)').forEach((el) => {
    el.classList.add('ready');
    const city = el.dataset.map;
    const radius = Number(el.dataset.km) || 25;
    const city2 = el.dataset.map2;
    if (!window.L) {
      // Library not ready yet: draw the placeholder, then upgrade to a real map the moment it loads.
      fallback(el, city, radius, city2);
      waitForLeaflet(() => el.isConnected && realMap(el, city, radius, city2));
      return;
    }
    realMap(el, city, radius, city2);
  });
}

function waitForLeaflet(cb, tries = 0) {
  if (window.L) return cb();
  if (tries < 40) setTimeout(() => waitForLeaflet(cb, tries + 1), 250);
}

function realMap(el, city, radius, city2) {
  const L = window.L;
  try {
    el.classList.remove('fallback');
    el.innerHTML = '';
    const [lat, lng] = coords(city);
    // Drag + pinch + zoom buttons work; mouse-wheel zoom only after you click the map, so page scrolling isn't hijacked.
    const map = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([lat, lng], 10);
    map.once('click', () => map.scrollWheelZoom.enable());
    el.addEventListener('mouseleave', () => map.scrollWheelZoom.disable());
    // Clicks inside the map shouldn't trigger the card/button underneath.
    L.DomEvent.disableClickPropagation(el);
    // Free OpenStreetMap tiles (no API key). CSS in styles.css turns them dark to match the app.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);
    L.circle([lat, lng], { radius: radius * 1000, color: '#c6ff3d', weight: 2, fillColor: '#c6ff3d', fillOpacity: 0.1 }).addTo(map);
    L.circleMarker([lat, lng], { radius: 6, color: '#0b0d10', weight: 2, fillColor: '#c6ff3d', fillOpacity: 1 })
      .addTo(map)
      .bindTooltip(cityLabel(city), { direction: 'top', className: 'map-tip' });
    // Compute the circle's box from coordinates (circle.getBounds() needs a laid-out map and can throw).
    const bounds = L.latLng(lat, lng).toBounds(radius * 2000);
    if (city2 && city2 !== city) {
      // Second pin (e.g. the business) joined by a dashed line, so distance is obvious at a glance.
      const [lat2, lng2] = coords(city2);
      L.polyline([[lat, lng], [lat2, lng2]], { color: '#5cc8ff', weight: 2, dashArray: '6 6', opacity: 0.9 }).addTo(map);
      L.circleMarker([lat2, lng2], { radius: 7, color: '#0b0d10', weight: 2, fillColor: '#5cc8ff', fillOpacity: 1 })
        .addTo(map)
        .bindTooltip(el.dataset.label2 || cityLabel(city2), { permanent: true, direction: 'top', className: 'map-tip' });
      bounds.extend([lat2, lng2]);
    }
    const fit = () => map.fitBounds(bounds, { padding: [18, 18] });
    fit();
    // Re-fit once the element has its final size (cards and popups animate in).
    setTimeout(() => {
      map.invalidateSize();
      fit();
    }, 350);
  } catch (err) {
    console.warn('map fallback:', err);
    fallback(el, city, radius, city2);
  }
}

/** HTML for a map card body. */
/** HTML for a map. Optional `other` = { city, label } adds a second pin (e.g. the business) with the distance. */
export const mapHTML = (city, radiusKm, remote, height = 150, other = null) => {
  const two = other?.city && other.city !== city;
  return `<div class="mini-map" style="height:${height}px" data-map="${city}" data-km="${radiusKm}"${
    two ? ` data-map2="${other.city}" data-label2="${String(other.label || other.city).replace(/"/g, '&quot;')}"` : ''
  }></div>
   <div class="row between mt8 small dim"><span>📍 ${cityLabel(city)}</span><span>${
     two ? `📏 ${distanceKm(city, other.city)} km to ${other.label || other.city}` : `${remote ? '🌐 Remote OK · ' : ''}within ${radiusKm} km`
   }</span></div>`;
};
