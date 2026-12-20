// Shared brand tokens + the logo mark. Used by the asset build scripts only (not shipped to browsers).
// Palette (also mirrored in public/css/style.css):
//   Indigo  #4338CA  primary          Sky   #0EA5E9  secondary
//   Amber   #FBBF24  "spark" accent   Ink   #0B1020  dark background
const BRAND = { indigo: '#4338CA', indigoLight: '#6366F1', sky: '#0EA5E9', amber: '#FBBF24', ink: '#0B1020' };

// The mark: a "hub" (centre node) with three spokes. The top spoke ends in a spark = "empowerment".
// Drawn on a 64x64 grid. `bg` = false gives a transparent-background version for maskable/monochrome use.
function markSvg({ size = 64, bg = true, radius = 16, id = 'g', glyphScale = 1 } = {}) {
  const grad = `<defs><linearGradient id="${id}" x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><stop stop-color="#4F46E5"/><stop offset="1" stop-color="#0EA5E9"/></linearGradient></defs>`;
  const tile = bg ? `<rect width="64" height="64" rx="${radius}" fill="url(#${id})"/>` : '';
  const stroke = bg ? '#fff' : BRAND.indigo;
  const glyph = `<g transform="translate(32 32) scale(${glyphScale}) translate(-32 -32)">
  <g stroke="${stroke}" stroke-width="3.4" stroke-linecap="round">
    <path d="M32 36L32 21"/><path d="M32 36L17.5 46.5"/><path d="M32 36L46.5 46.5"/>
  </g>
  <circle cx="32" cy="36" r="6.6" fill="${stroke}"/>
  <circle cx="16" cy="48" r="4.4" fill="${stroke}"/><circle cx="48" cy="48" r="4.4" fill="${stroke}"/>
  <path d="M32 8.5l2.9 7.4 7.4 2.9-7.4 2.9L32 29.1l-2.9-7.4-7.4-2.9 7.4-2.9z" fill="${BRAND.amber}"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${bg ? grad : ''}${tile}${glyph}</svg>`;
}

module.exports = { BRAND, markSvg };
