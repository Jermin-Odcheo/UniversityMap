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

export const MARKER_STATE_COLORS = {
  verified: '#047857',
  matched: '#1d4ed8',
  uncertain: '#b45309',
  unavailable: '#64748b'
};

export function getMarkerState(university) {
  if (!university?.hasCoordinates) return 'unavailable';
  if (university.location?.verified) return 'verified';
  if (university.location?.status === 'uncertain') return 'uncertain';
  return 'matched';
}

export function getMarkerStateColor(university) {
  return MARKER_STATE_COLORS[getMarkerState(university)] || MARKER_STATE_COLORS.matched;
}

function placeParts(uni) {
  return [uni.location?.city, uni['state-province'], uni.normalizedCountry || uni.country]
    .map(value => typeof value === 'string' ? value.trim() : '');
}

export function markerPlace(records) {
  const [first, ...others] = records;
  const shared = placeParts(first);
  for (const record of others) {
    const parts = placeParts(record);
    for (let i = 0; i < shared.length; i++) {
      if (shared[i] !== parts[i]) shared[i] = '';
    }
  }
  const [city, region, country] = shared;
  if (country) {
    const sameRegion = !records.some(u => u['state-province']) || region;
    return [...new Set([sameRegion && city, region, country].filter(Boolean))].join(', ');
  }
  if (!others.length) return city || region || 'Location unavailable';
  if (first.continent && first.continent !== 'Unknown' &&
      others.every(u => u.continent === first.continent)) return first.continent;
  return 'Multiple regions';
}

const icons = new Map();

export function createUniversityMarkerIcon(university, isSelected = false) {
  const state = getMarkerState(university);
  const key = state + isSelected;
  if (!icons.has(key)) {
    icons.set(key, L.divIcon({
      className: `uni-custom-marker pin-${state}${isSelected ? ' pin-selected' : ''}`,
      html: `<svg viewBox="0 0 32 38" aria-hidden="true">
        <path d="M16 37C13 34 2 25 2 16a14 14 0 1 1 28 0c0 9-11 18-14 21Z"
          fill="currentColor" stroke="white" stroke-width="2.5"/>
        <path fill="white" d="M5 14l11-5 11 5-11 5zM10 18l6 2.7 6-2.7v4q-6 4-12 0zM25 15h1.5v6H25z"/>
      </svg>`,
      iconSize: [32, 38],
      iconAnchor: [16, 37],
      popupAnchor: [0, -37]
    }));
  }
  return icons.get(key);
}

export function buildUniversityPopupHtml(university) {
  const state = getMarkerState(university);
  const badgeConfig = {
    verified: { label: 'Verified', bg: '#d1fae5', color: '#065f46' },
    matched: { label: 'Auto-Matched', bg: 'var(--soft)', color: 'var(--accent)' },
    uncertain: { label: 'Uncertain Match', bg: '#fef3c7', color: '#92400e' }
  }[state] || { label: 'Auto-Matched', bg: 'var(--soft)', color: 'var(--accent)' };

  const name = escapeHtml(university.name || 'Unnamed university');
  const country = escapeHtml(university.normalizedCountry || university.country);
  const city = university.location?.city ? escapeHtml(university.location.city) : 'City unavailable';
  const campus = university.location?.campus ? escapeHtml(university.location.campus) : null;
  const website = sanitizeExternalUrl(university.web_pages?.[0]);

  // Same inputs as before: badgeConfig, university, name, city, country, campus, website, escapeHtml
  return `
  <div style="padding:14px 16px;min-width:220px;max-width:280px;line-height:1.4;">
    <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-soft);">
      <span style="width:6px;height:6px;border-radius:50%;background:${badgeConfig.color};flex-shrink:0;"></span>
      ${badgeConfig.label}
    </div>

    <div style="margin-top:6px;font-size:15px;font-weight:600;line-height:1.3;">${name}</div>
    <div style="margin-top:2px;font-size:12px;color:var(--text-soft);">${[city, country].filter(Boolean).join(', ')}</div>
    ${campus ? `<div style="margin-top:6px;font-size:12px;color:var(--text-soft);">${campus}</div>` : ''}

    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;">
      ${university.campusPoint ? '' : `<button type="button" data-view-details-id="${escapeHtml(university.id)}" style="background:transparent;color:inherit;border:1px solid var(--line);border-radius:8px;padding:5px 12px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;">
        View details
      </button>`}
      ${
      website
          ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:var(--accent);text-decoration:underline;text-underline-offset:2px;">Visit website</a>`
          : `<span style="font-size:12px;color:var(--text-soft);">Website: N/A</span>`
  }
    </div>
  </div>
`;
}

export default {
  name: 'UniversityMarker'
};
</script>
