// Call after your consent UI permits analytics. No tracking runs by default.
export function enableAnalytics() {
  const id = import.meta.env.VITE_GA_MEASUREMENT_ID;
  if (!/^G-[A-Z0-9]+$/.test(id || '') || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, { page_location: location.origin + location.pathname });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(script);
}
