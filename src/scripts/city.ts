import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { distanceMeters, type Point } from '../lib/geo';
import type { City, Group, SiteTrack } from '../lib/schema';
import { WEEK, addDays, formatDate, formatTime, laterSessions, nowIn, occurrences, type Occurrence } from '../lib/sessions';
import { contactLink } from '../lib/contact';
import { ACCESS, SETTING, SIZE, VISITORS, costText, directionsUrl, initials } from '../lib/labels';
import { NETWORKS } from '../lib/social';
import { RUNNER_SVG } from '../lib/runner';
import { el } from './dom';

type Data = { id: string; city: City; groups: Group[]; tracks: SiteTrack[]; base: string };
const { id: cityId, city, groups, tracks, base }: Data = JSON.parse(document.getElementById('data')!.textContent!);
const trackById = new Map(tracks.map((t) => [t.id, t]));
const groupsAt = new Map<string, Group[]>();
for (const g of groups) {
  for (const id of new Set(g.sessions.flatMap((s) => s.tracks))) groupsAt.set(id, [...(groupsAt.get(id) ?? []), g]);
}

// A city without a club shows all of its tracks.
const clubTracks = groups.length ? tracks.filter((t) => groupsAt.has(t.id)) : tracks;

const trip = document.getElementById('trip') as HTMLFormElement;
const filters = document.getElementById('filters') as HTMLFormElement;
const list = document.getElementById('list')!;
const status = document.getElementById('status')!;
const field = (form: HTMLFormElement, name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
const PAGE = 20;
let tab: 'sessions' | 'tracks' = 'sessions';
let start: Point | null = null;
let shown = PAGE;

// State from the URL
const query = new URLSearchParams(location.search);
const isDate = (v: string | null): v is string => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '') && !Number.isNaN(Date.parse(v!));
const { date: today } = nowIn(city.timezone);
const metric = city.region !== 'United States';
const from = query.get('from');
const to = query.get('to');
field(trip, 'from').value = isDate(from) ? from : today;
field(trip, 'to').value = isDate(to) ? to : addDays(field(trip, 'from').value, WEEK);
if (query.get('show') === 'tracks' || !groups.length) tab = 'tracks';
for (const name of ['setting', 'access', 'size', 'schools']) {
  const select = field(filters, name) as HTMLSelectElement;
  if (query.has(name) && [...select.options].some((o) => o.value === query.get(name))) select.value = query.get(name)!;
}

// Map
const map = L.map('map', { preferCanvas: true }).setView([city.center.lat, city.center.lon], city.zoom);
if (document.createElement('canvas').getContext('webgl2')) {
  setWorkerUrl(workerUrl);
  map.setMaxZoom(19);
  L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/positron' }).addTo(map);
} else {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
}
const markers = L.layerGroup().addTo(map);
const startMarker = L.layerGroup().addTo(map);

const distanceText = (p: Point) => {
  if (!start) return null;
  const d = distanceMeters(start, p) / (metric ? 1000 : 1609.344);
  return `${d < 10 ? d.toFixed(1) : Math.round(d)} ${metric ? 'km' : 'miles'} away`;
};
const link = (href: string, text: string, className = '') =>
  el('a', { href, class: className, target: '_blank', rel: 'noopener' }, text);
const directionsButton = (t: SiteTrack) => {
  const button = link(directionsUrl(t), 'Get directions', 'directions');
  button.setAttribute('aria-label', `Get directions to ${t.name}`);
  return button;
};

/** Shows the area around the starting point. The club view has few tracks, so it includes the closest one. */
function frameStart(point: Point) {
  const closest = tab === 'sessions' ? [...clubTracks].sort(byDistance)[0] : undefined;
  if (closest) map.fitBounds([[point.lat, point.lon], [closest.lat, closest.lon]], { padding: [50, 50], maxZoom: 13 });
  else map.setView([point.lat, point.lon], 13);
}

function setStart(point: Point | null, choice: string, message: string) {
  start = point;
  const select = field(trip, 'near') as HTMLSelectElement;
  for (const o of select.options) if (o.value === 'pin' || o.value === 'me') o.hidden = o.value !== choice;
  select.value = choice;
  status.textContent = message;
  startMarker.clearLayers();
  if (point) {
    const icon = L.divIcon({ html: RUNNER_SVG, className: 'runner', iconSize: [40, 42] });
    L.marker([point.lat, point.lon], { icon, alt: 'Your starting point', keyboard: false, interactive: false })
      .addTo(startMarker);
    frameStart(point);
  }
}

function logo(g: Group) {
  if (g.logo) {
    return el('img', {
      class: 'logo', src: `${base}/logos/${g.logo.file}`, alt: '', width: '56', height: '56', loading: 'lazy',
      style: g.logo.background ? `background:${g.logo.background}` : '',
    });
  }
  return el('span', { class: 'logo initials', 'aria-hidden': 'true' }, initials(g.name));
}

/** Link to our page about the club. */
const clubLink = (g: Group) => el('a', { href: `${base}/${cityId}/${g.id}/` }, g.name);

/** One icon for each social profile of the club, or nothing. */
function socialIcons(g: Group) {
  const found = NETWORKS.filter(({ id }) => g.social?.[id]);
  if (!found.length) return null;
  return el('span', { class: 'social' }, ...found.map(({ id, label, path }) => {
    const a = link(g.social![id]!, '');
    a.setAttribute('aria-label', `${g.name} on ${label}`);
    a.title = label;
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
    return a;
  }));
}

function sessionCard({ group, session, date }: Occurrence, showDate = false) {
  const venues = session.tracks.map((id) => trackById.get(id)!);
  const one = venues.length === 1;
  return el('article', { class: 'card session' },
    el('p', { class: 'time' }, formatTime(session.time)),
    el('div', { class: 'body' },
      showDate && el('p', { class: 'next' }, `Next session: ${formatDate(date)}`),
      el('div', { class: 'club' }, logo(group), el('div', {},
        el('h3', {}, clubLink(group)),
        el('p', {}, session.workout),
      ), socialIcons(group)),
      el('ul', { class: 'venues' }, ...venues.map((t) => el('li', {},
        el('span', {}, el('strong', {}, t.name), distanceText(t) && ` ${distanceText(t)}`),
        directionsButton(t),
        t.notice && el('span', { class: 'notice' }, t.notice),
      ))),
      !one && el('p', { class: 'notice' }, 'The venue changes. Ask the club before you travel.'),
      el('p', { class: `badge ${group.visitors}` }, VISITORS[group.visitors]),
      group.visitorNote && el('p', {}, group.visitorNote),
      session.note && el('p', {}, session.note),
      el('p', {}, costText(group.cost)),
      el('p', { class: 'check' },
        'Schedules change. Before you go, check the club website. The link is on the ',
        el('a', { href: `${base}/${cityId}/${group.id}/` }, `${group.name} page`), '.',
      ),
      el('p', { class: 'meta' },
        `We checked this on ${group.lastChecked}. `, link(group.source, 'Source'), '. ',
        el('a', { href: contactLink(base, 'correction', { city: cityId, name: group.name, id: group.id }) }, 'Send a correction'), '.',
      ),
    ),
  );
}

function trackCard(t: SiteTrack) {
  const here = groupsAt.get(t.id) ?? [];
  const facts = [t.length, t.lanes && `${t.lanes} lanes`, t.surface, t.lit && 'lights'].filter(Boolean).join(', ');
  return el('article', { class: 'card track', id: `track-${t.id}` },
    el('h3', {}, t.name),
    distanceText(t) && el('p', { class: 'away' }, distanceText(t)),
    el('p', { class: 'tags' }, el('span', { class: t.access }, ACCESS[t.access]), el('span', {}, SETTING[t.setting]), el('span', {}, SIZE[t.size]), t.school && el('span', {}, 'School or college')),
    facts && el('p', {}, facts),
    t.address && el('p', {}, t.address),
    t.accessNote && el('p', {}, t.accessNote),
    t.access === 'unknown' && el('p', {}, t.school ? 'Many school tracks are closed to the public. Check before you go.' : 'Public access is not confirmed. Check before you go.'),
    t.notice && el('p', { class: 'notice' }, t.notice),
    here.length
      ? el('div', { class: 'here' }, el('strong', {}, 'Clubs that run here'), ...here.map((g) => el('p', {}, logo(g), clubLink(g), socialIcons(g))))
      : !t.notice && el('div', { class: 'start' },
          el('strong', {}, 'No known club runs here.'),
          el('p', {}, 'Be the first. Pick a day, invite a few runners and start a weekly track meetup.'),
        ),
    directionsButton(t),
    el('p', { class: 'actions' },
      t.website && link(t.website, 'Website'), link(t.source, 'Source'),
      el('a', { href: contactLink(base, 'correction', { city: cityId, name: t.name, id: t.id }) }, 'Send a correction'),
    ),
  );
}

/** For a city without a known club. */
const askForClub = () => el('p', { class: 'empty' },
  `We do not know a club with a track session in ${city.name} yet. Do you know one? `,
  el('a', { href: contactLink(base, 'club', { city: cityId }) }, 'Tell us about it'),
  ' so that we can add it.',
);

const byDistance = (a: SiteTrack, b: SiteTrack) => (start ? distanceMeters(start, a) - distanceMeters(start, b) : a.name.localeCompare(b.name));

function filteredTracks() {
  const [setting, access, size, schools] = ['setting', 'access', 'size', 'schools'].map((n) => field(filters, n).value);
  return tracks
    .filter((t) => (!setting || t.setting === setting) && (!access || t.access === access) && (!size || t.size === size) && (schools !== 'no' || !t.school))
    .sort(byDistance);
}

function drawMarkers(visible: SiteTrack[]) {
  markers.clearLayers();
  // The tracks with a club are on top.
  for (const t of [...visible].sort((a, b) => Number(groupsAt.has(a.id)) - Number(groupsAt.has(b.id)))) {
    const club = groupsAt.has(t.id);
    L.circleMarker([t.lat, t.lon], {
      radius: 8, color: '#fff', weight: 2, fillColor: club ? '#b93f26' : '#4a5a55', fillOpacity: 0.95, bubblingMouseEvents: false,
    })
      .bindPopup(() => el('div', { class: 'popup' },
        el('strong', {}, t.name),
        el('span', {}, `${ACCESS[t.access]}. ${SETTING[t.setting]}. ${SIZE[t.size]}.`),
        club && el('div', { class: 'here' },
          el('strong', {}, 'Clubs that run here'),
          ...groupsAt.get(t.id)!.map((g) => el('p', {}, logo(g), clubLink(g))),
        ),
        directionsButton(t),
      ))
      .addTo(markers);
  }
}

function saveUrl() {
  const q = new URLSearchParams();
  if (field(trip, 'from').value !== today) q.set('from', field(trip, 'from').value);
  if (field(trip, 'to').value !== addDays(today, WEEK)) q.set('to', field(trip, 'to').value);
  const near = field(trip, 'near').value;
  // The location of the visitor is never put in the URL.
  if (near === 'pin' && start) q.set('near', `${start.lat.toFixed(3)},${start.lon.toFixed(3)}`);
  else if (near && near !== 'me') q.set('near', near);
  if (tab === 'tracks') {
    q.set('show', 'tracks');
    for (const name of ['setting', 'access', 'size', 'schools']) {
      const select = field(filters, name) as HTMLSelectElement;
      if (select.selectedIndex !== 0) q.set(name, select.value);
    }
  }
  history.replaceState(null, '', q.size ? `?${q}` : location.pathname);
}

function render() {
  filters.hidden = tab !== 'tracks';
  document.getElementById('no-club')!.hidden = tab === 'sessions' && groups.length > 0;
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  if (tab === 'sessions') {
    const [first, last] = [field(trip, 'from').value, field(trip, 'to').value];
    const found = first && last ? occurrences(groups, first, last, nowIn(city.timezone)) : [];
    const later = first && last >= first ? laterSessions(groups, first, last, nowIn(city.timezone)) : [];
    const days = Map.groupBy(found, (o) => o.date);
    list.replaceChildren(
      ...(found.length
        ? [...days].map(([date, items]) => el('section', { class: 'day' }, el('h2', {}, formatDate(date)), ...items.map((o) => sessionCard(o))))
        : !groups.length
        ? [askForClub()]
        : [el('p', { class: 'empty' }, last < first
            ? 'The last day is before the first day. Change one of the dates.'
            : 'No known club meets on a track on these days. Add a day to your visit, or find a track to run on your own.')]),
      ...(later.length
        ? [el('section', { class: 'day' }, el('h2', {}, 'Later'), el('p', {}, 'These clubs have no track session on the days that you chose.'), ...later.map((o) => sessionCard(o, true)))]
        : []),
    );
    drawMarkers(clubTracks);
  } else {
    const found = filteredTracks();
    const more = el('button', { type: 'button', class: 'more' }, 'Show more tracks');
    more.onclick = () => { shown += PAGE; render(); };
    list.replaceChildren(
      ...(groups.length ? [] : [askForClub()]),
      el('p', { class: 'count' }, `${found.length} ${found.length === 1 ? 'track' : 'tracks'}${start ? ', closest first' : ''}. Distances are in a straight line.`),
      ...(city.partial ? [el('p', { class: 'notice' }, `This list is not complete. It has only the tracks that clubs use. More tracks in ${city.name} come later.`)] : []),
      ...found.slice(0, shown).map(trackCard),
      ...(found.length > shown ? [more] : []),
      ...(found.length ? [] : [el('p', { class: 'empty' }, 'No track matches these filters. Change one of them to see more.')]),
    );
    drawMarkers(found);
  }
  saveUrl();
}

// Events
for (const form of [trip, filters]) form.addEventListener('submit', (e) => e.preventDefault());
const pin = (p: Point) => setStart(p, 'pin', 'Distances are from the point on the map.');
const chooseArea = (id: string) => {
  const area = city.areas.find((a) => a.id === id);
  if (area) setStart(area, id, `Distances are from ${area.name}.`);
  else setStart(null, '', 'Choose an area or tap the map to see distances.');
};
trip.addEventListener('change', (e) => {
  if ((e.target as HTMLElement).getAttribute('name') === 'near') chooseArea(field(trip, 'near').value);
  shown = PAGE;
  render();
});
filters.addEventListener('change', () => { shown = PAGE; render(); });
document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
  b.addEventListener('click', () => { tab = b.dataset.tab as typeof tab; shown = PAGE; if (start) frameStart(start); render(); }));
map.on('click', (e) => { pin({ lat: e.latlng.lat, lon: e.latlng.lng }); render(); });
document.getElementById('locate')!.addEventListener('click', () => {
  if (!navigator.geolocation) { status.textContent = 'This browser cannot share a location. Choose an area.'; return; }
  status.textContent = 'Finding your location.';
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      setStart({ lat: coords.latitude, lon: coords.longitude }, 'me', 'Distances are from your location. It stays in your browser.');
      render();
    },
    () => { status.textContent = 'Your location is not available. Choose an area or tap the map.'; },
    { timeout: 10_000 },
  );
});

const near = query.get('near') ?? '';
const coordinates = near.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
if (coordinates && Math.abs(+coordinates[1]) <= 90 && Math.abs(+coordinates[2]) <= 180) pin({ lat: +coordinates[1], lon: +coordinates[2] });
else if (near) chooseArea(near);
render();
