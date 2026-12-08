<script>
import L from 'leaflet';

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeExternalUrl(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

export function getMarkerState(university) {
  if (!university?.hasCoordinates) return 'unavailable';
  if (university.location?.verified) return 'verified';
  if (university.location?.status === 'uncertain') return 'uncertain';
  return 'matched';
}

export function createUniversityMarkerIcon(university, isSelected = false) {
  const state = getMarkerState(university);
  const colorMap = {
    verified: '#10b981', // emerald-500
    matched: '#2563eb',  // blue-600
    uncertain: '#f59e0b' // amber-500
  };
  const fill = colorMap[state] || '#2563eb';
  const size = isSelected ? 22 : 14;
  const ring = isSelected
    ? 'box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.28), 0 3px 10px rgba(15, 23, 42, 0.35);'
    : 'box-shadow: 0 2px 6px rgba(15, 23, 42, 0.3);';

  return L.divIcon({
    className: 'uni-custom-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:2.5px solid #ffffff;${ring};transition:transform 0.15s ease;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)]
  });
}

export function buildUniversityPopupHtml(university) {
  const state = getMarkerState(university);
  const badgeConfig = {
    verified: { label: 'Verified', bg: '#d1fae5', color: '#065f46' },
    matched: { label: 'Auto-Matched', bg: '#dbeafe', color: '#1e40af' },
    uncertain: { label: 'Uncertain Match', bg: '#fef3c7', color: '#92400e' }
  }[state] || { label: 'Auto-Matched', bg: '#dbeafe', color: '#1e40af' };

  const name = escapeHtml(university.name);
  const country = escapeHtml(university.normalizedCountry || university.country);
  const city = university.location?.city ? escapeHtml(university.location.city) : 'City unavailable';
  const campus = university.location?.campus ? escapeHtml(university.location.campus) : null;
  const website = sanitizeExternalUrl(university.web_pages?.[0]);

  // Same inputs as before: badgeConfig, university, name, city, country, campus, website, escapeHtml
  return `
  <div style="padding:14px 16px;min-width:220px;max-width:280px;line-height:1.4;">
    <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#64748b;">
      <span style="width:6px;height:6px;border-radius:50%;background:${badgeConfig.color};flex-shrink:0;"></span>
      ${badgeConfig.label}
    </div>

    <div style="margin-top:6px;font-size:15px;font-weight:600;line-height:1.3;">${name}</div>
    <div style="margin-top:2px;font-size:12px;color:#64748b;">${[city, country].filter(Boolean).join(', ')}</div>
    ${campus ? `<div style="margin-top:6px;font-size:12px;color:#64748b;">${campus}</div>` : ''}

    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;">
      <button type="button" data-view-details-id="${escapeHtml(university.id)}" style="background:transparent;color:inherit;border:1px solid rgba(148,163,184,0.45);border-radius:8px;padding:5px 12px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;">
        View details
      </button>
      ${
      website
          ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#64748b;text-decoration:underline;text-underline-offset:2px;">Visit website</a>`
          : ''
  }
    </div>
  </div>
`;
}

export default {
  name: 'UniversityMarker'
};
</script>
