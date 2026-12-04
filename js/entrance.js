export const REVEAL_STYLES = {classic:'经典版',entrance:'球员入场版'};
export const DEFAULT_REVEAL_STYLE = 'entrance';
export const ENTRANCE_TIMING = {
  N:[175,390,570,790,365,515], R:[200,410,610,860,390,560],
  SR:[275,570,865,1740,540,850], SSR:[345,700,1050,2910,700,1120],
  UR:[430,815,1300,4010,850,1430]
};

const silhouette = `<svg class="entrance-player" viewBox="0 0 120 220" aria-hidden="true">
  <g fill="#080d14" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round">
    <path class="entrance-arm-left" d="M38 66q-10 1-13 10l-8 31-6 23q-1 6 5 7 5 1 8-5l11-21 9-33z"/>
    <path class="entrance-arm-right" d="M81 66q10 1 13 10l8 31 6 23q1 6-5 7-5 1-8-5l-11-21-9-33z"/>
    <path class="entrance-leg-left" d="M41 121h20l-2 26-6 22-4 31 4 7q3 6-5 7l-17-1q-5-2 1-10l3-35z"/>
    <path class="entrance-leg-right" d="M59 121h20l7 47 3 35q6 8 1 10l-17 1q-8-1-5-7l4-7-4-31-6-22z"/>
    <path d="M70 48v10l16 7 10 18-10 9-6-9 1 25 5 27-23 4-3-7-4 7-22-4 6-27 1-25-6 9-10-9 10-18 16-7V48Z"/>
    <path d="M42 34q-2-18 18-22 20 1 19 20l-3 13-7 10-9 3-9-3-7-10z"/>
  </g>
  <path d="M43 82l7 1m20 0 7-1m-22 24h10m-19 57-3 17m31-17 3 17" fill="none" stroke="#b5c1bf" stroke-opacity=".21" stroke-width="1.5"/>
</svg>`;

const corridor = `<svg class="tunnel-architecture" viewBox="0 0 920 590" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="tunnel-ceiling" x2="0" y2="1"><stop stop-color="#101b2b"/><stop offset="1" stop-color="#02070d"/></linearGradient>
    <linearGradient id="tunnel-floor" x2="0" y2="1"><stop stop-color="#37404a"/><stop offset="1" stop-color="#080f17"/></linearGradient>
    <linearGradient id="tunnel-wall"><stop stop-color="#080e17"/><stop offset="1" stop-color="#1b293d"/></linearGradient>
  </defs>
  <path fill="url(#tunnel-ceiling)" d="M0 0h920L524 159H396Z"/>
  <path fill="url(#tunnel-wall)" d="M0 0l396 159v208L0 590z"/>
  <path fill="url(#tunnel-wall)" d="M920 0 524 159v208l396 223z"/>
  <path fill="url(#tunnel-floor)" d="M0 590l396-223h128l396 223z"/>
  <path fill="#a5b8cf22" d="m396 370-83 220h294l-83-220z"/>
  <path fill="none" stroke="#51647e" stroke-opacity=".48" stroke-width="3" d="M115 525V48h690v477M214 470V86h492v384M292 428V118h336v310m-267-39V145h198v244M0 134l396 103m-396-18 396 67m524-152-396 103m396-18-396 67"/>
  <path fill="none" stroke="currentColor" stroke-opacity=".8" stroke-width="3" d="M115 290 396 312m409-22-281 22M214 150l182 43m310-43-182 43"/>
  <path fill="none" stroke="#d0dcf16b" stroke-width="2" d="m250 590 169-222m251 222L501 368m-393 162 247-108m457 108L565 422"/>
</svg>`;

export function entranceBackdrop(player,escapeHTML) {
  if (player.rarity==='UR') {
    return `<div class="walkout-field" aria-hidden="true">
      <div class="walkout-stands"></div><div class="walkout-grass"></div>
      <div class="walkout-lights">${Array.from({length:7},(_,index)=>'<i style="--light:'+index+'"></i>').join('')}</div>
      <div class="walkout-screen"><img src="${escapeHTML(player.portrait)}" alt=""><span>${escapeHTML(player.name)}</span></div>
    </div>`;
  }
  if (!['SR','SSR'].includes(player.rarity)) return '';
  return `<div class="walkout-tunnel" aria-hidden="true"><div class="tunnel-door"></div>${corridor}<div class="tunnel-spot"></div>${silhouette}</div>`;
}
