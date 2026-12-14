// Tot l'estat pertany al prototip i es perd en recarregar-lo.
const root = document.documentElement;
const screen = document.querySelector('#screen');
const tabs = document.querySelector('#tabs');
const sheet = document.querySelector('#sheet');
const title = document.querySelector('#sheet-title');
const body = document.querySelector('#sheet-content');
const art = '../../assets/';
const coast = 'coast.png';
const photo = 'memory-coast.jpg';
const world = art + 'atlas-welcome-world.png';
const state = {
  tab: 'map', theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  lang: 'es', reduce: false, zoom: 2, gps: 'ready', offline: false, empty: false,
  update: true, turn: false, centered: true, origin: '', point: '', query: '', memoryFilter: 'dates', period: 'month', step: 0, photoSaved: false,
};
let panel = '';
let opener;
const t = (es, en) => state.lang === 'es' ? es : en;
const paths = {
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  explore: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm4 5-2 6-6 2 2-6z',
  memories: 'M3 6h18v13H3zm2 11 4-4 3 2 4-5 3 3M7 9h1',
  passport: 'M5 3h14v18H5zm7 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-4 4h8m-4-4v8',
  profile: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5 20v-1a7 5 0 0 1 14 0v1',
  locate: 'M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 5v2m0-11v3m0 14v3M2 12h3m14 0h3',
  arrow: 'M4 12h15m-5-5 5 5-5 5', chevron: 'm9 6 6 6-6 6', up: 'm6 15 6-6 6 6',
  close: 'm6 6 12 12M18 6 6 18', search: 'M10 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm4 9 5 5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zm9 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  plus: 'M5 12h14m-7-7v14', layers: 'm12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  mark: 'M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0ZM12 9v2',
  lock: 'M6 10h12v10H6zm3 0V7a3 3 0 0 1 6 0v3',
  reward: 'm12 3 2.6 5.5 6 .8-4.3 4.1 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.3-4.1 6-.8z',
  trail: 'M5 16v4m-2-2h4m12-14v4m-2-2h4M7 18h6a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h8',
};
const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[name] + '"/></svg>';
const image = (src, alt = '') => '<img src="' + src + '" alt="' + alt + '">';
const button = (label, key, kind = 'primary', value = '') =>
  '<button type="button" class="button ' + kind + '" data-action="' + key + '" data-value="' + value + '">' + label + '</button>';
const round = (name, label, key) =>
  '<button type="button" class="round" aria-label="' + label + '" data-action="' + key + '">' + icon(name) + '</button>';
const heading = (name, accessory = '') => '<header class="page-heading"><h1>' + name + '</h1>' + accessory + '</header>';
const section = (name, content) => '<section class="section"><h2>' + name + '</h2>' + content + '</section>';
const row = (name, detail, key, value = '', symbol = 'arrow') =>
  '<button type="button" class="row" data-action="' + key + '" data-value="' + value + '">' +
  icon(symbol) + '<span><strong>' + name + '</strong>' + (detail ? '<small>' + detail + '</small>' : '') + '</span>' + icon('chevron') + '</button>';
const empty = (symbol, name, detail, next) => '<div class="empty">' + icon(symbol) + '<h2>' + name + '</h2><p>' + detail + '</p>' + next + '</div>';
const pill = (label, variant = '') => '<span class="pill ' + variant + '">' + label + '</span>';
const choice = (choices, current, key, label) => '<div role="group" aria-label="' + label + '" class="choices">' +
  choices.map(([value, name]) => '<button type="button" data-action="' + key + '" data-value="' + value + '" aria-pressed="' + (current === value) + '">' + name + '</button>').join('') + '</div>';
const note = copy => '<p class="sheet-note">' + copy + '</p>';
const frame = src => '<div class="sheet-art">' + image(src) + '</div>';
const seal = kind => '<span class="seal seal-' + kind + '" aria-hidden="true">' + icon({ visited: 'explore', historical: 'memories', unlocked: 'reward', locked: 'lock', region: 'map' }[kind]) + '</span>';
const labels = () => ({ map: t('Mapa', 'Map'), explore: t('Explorar', 'Explore'), memories: t('Recuerdos', 'Memories'), passport: t('Pasaporte', 'Passport'), profile: t('Perfil', 'Profile') });
const scales = () => [t('Mundial', 'World'), t('Nacional', 'Country'), t('Regional', 'Region'), t('Local', 'Local')];
const gpsNames = () => ({ ready: t('Exploración activa', 'Exploring'), searching: t('Buscando señal', 'Finding signal'), paused: t('Exploración pausada', 'Exploration paused'),
  weak: t('Precisión insuficiente', 'Low accuracy'), denied: t('Ubicación sin permiso', 'Location permission off') });
const places = () => [
  { id: 'cape', title: t('Cabo de Bruma', 'Mist Cape'), subtitle: t('Mirador costero · 2,4 km', 'Coastal viewpoint · 2.4 km'), detail: t('Un sendero sobre los acantilados abre la vista al Atlántico.', 'A cliffside path opens onto the Atlantic.'), image: photo },
  { id: 'port', title: t('Puerto del Viento', 'Wind Harbour'), subtitle: t('Pueblo · 5,1 km', 'Village · 5.1 km'), detail: t('Un pequeño puerto al abrigo de la bahía.', 'A small harbour sheltered by the bay.'), image: coast },
];

function mapView() {
  const name = state.zoom === 0 ? t('Mi atlas', 'My atlas') : (places().find(place => place.id === state.point)?.title ||
    (state.point === 'photo' ? t('Recuerdo en la costa', 'Coastal memory') : t('Costa de Levante', 'Leeward Coast')));
  const terrain = state.zoom === 0 ? world : coast;
  const chartLabel = ['', t('Litoral de Levante', 'Leeward Coast'), t('Bahía del Norte', 'North Bay'), t('Senda del Cabo', 'Cape Trail')][state.zoom];
  return '<section class="map-view zoom-' + state.zoom + ' gps-' + state.gps + '">' +
    '<div class="terrain' + (state.turn ? ' rotated' : '') + (!state.centered ? ' offset' : '') + '" aria-hidden="true">' +
    '<div class="land-image muted-terrain">' + image(terrain) + '</div>' +
    (state.empty ? '' : '<div class="land-image open-terrain">' + image(terrain) + '</div><div class="reward-area"></div>') +
    (chartLabel ? '<span class="chart-label">' + chartLabel + '</span>' : '') + '</div>' +
    '<header class="map-header"><div class="map-identity">' + image(art + 'brand/terra-emblem.png') +
    '<div><h1>' + name + '</h1><p>' + (state.empty ? t('Atlas por descubrir', 'Atlas yet to explore') : t('2,4 km² explorados', '2.4 km² explored')) + '</p></div></div>' +
    round('layers', t('Capas y escalas', 'Layers and scales'), 'layers') + '</header>' +
    '<div class="map-instruments"><button type="button" class="round" data-action="north" aria-label="' + t('Orientar al norte', 'Face north') +
    '"><span class="north' + (state.turn ? ' turned' : '') + '">N</span></button>' + round('locate', t('Centrar ubicación', 'Center location'), 'locate') + '</div>' +
    (!state.empty && !['denied', 'searching'].includes(state.gps) ? '<span role="img" aria-label="' + t('Posición de muestra', 'Sample position') + '" class="gps-dot"></span>' : '') +
    (!state.empty && state.zoom > 0 ? round('memories', t('Recuerdo histórico', 'Historical memory'), 'memory-pin') : '') +
    (state.origin ? '<span class="map-pin" role="img" aria-label="' + t('Lugar seleccionado', 'Selected place') + '">' + icon('mark') + '</span>' : '') +
    '<div class="map-footer"><div class="map-scale"><span>' + scales()[state.zoom] + ' · ' + ['2.000 km', '100 km', '5 km', '250 m'][state.zoom] +
    '</span><button type="button" class="credit" data-action="credits">' + t('Créditos del mapa', 'Map credits') + '</button></div><div class="map-peek">' +
    (state.offline ? '<button type="button" class="offline" data-action="offline">' + t('Sin conexión · Cartografía local', 'Offline · Local map') + '</button>' : '') +
    (state.origin ? button(t('Volver a la ficha', 'Back to details'), 'return', 'secondary') :
      state.update && !state.empty ? row(t('Nuevos descubrimientos', 'New discoveries'), t('1 recorrido · 1 sello', '1 route · 1 stamp'), 'updates', '', 'trail') : '') +
    '<button type="button" class="gps-peek" data-action="gps"><span class="status-dot"></span><span>' + gpsNames()[state.gps] + '</span>' + icon('up') + '</button></div></div></section>';
}

const feature = (name, detail, src, key, value = '') => '<button class="feature" type="button" data-action="' + key + '" data-value="' + value + '">' +
  image(src) + '<span class="feature-caption"><span><strong>' + name + '</strong><small>' + detail + '</small></span>' + icon('arrow') + '</span></button>';

function exploreView() {
  return '<div class="page">' + heading(labels().explore) + '<div class="search">' + icon('search') +
    '<input type="search" id="place-search" aria-label="' + t('Buscar un lugar', 'Search for a place') + '" placeholder="' +
    t('Busca un lugar', 'Search for a place') + '"></div><div id="explore-results"></div></div>';
}
function showResults() {
  const normalize = value => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const query = normalize(state.query.trim());
  const matches = places().filter(place => normalize(place.title).includes(query));
  const results = document.querySelector('#explore-results');
  results.innerHTML = matches.length ? section(query ? t('Resultados', 'Results') : t('Cerca de ti', 'Nearby'),
    matches.map((place, index) => !query && index === 0 ? feature(place.title, place.subtitle, place.image, 'place', place.id) :
      row(place.title, place.subtitle, 'place', place.id, 'mark')).join('')) :
    empty('search', t('Sin coincidencias', 'No matches'), t('Prueba el nombre del cabo o del puerto.', 'Try the cape or harbour name.'), button(t('Borrar búsqueda', 'Clear search'), 'clear', 'secondary'));
  if (!query) results.innerHTML += section(t('Próximamente en tu atlas', 'Next in your atlas'), row(t('Territorios pendientes', 'Unvisited territories'),
    t('2 lugares de la costa', '2 coastal places'), 'territories', '', 'map') + row(t('Objetivo semanal', 'Weekly goal'),
    t('Completa una salida a pie', 'Complete one walk'), 'goal', '', 'trail'));
}

function memoriesView() {
  const title = { dates: t('21 de septiembre', '21 September'), places: t('Costa de Levante', 'Leeward Coast'),
    albums: t('Álbum · Entre dos mares', 'Album · Between Two Seas'), map: t('Mapa de recuerdos', 'Memory map') }[state.memoryFilter];
  const mapped = state.memoryFilter === 'map';
  const content = state.empty ? empty('memories', t('Tu primer recuerdo', 'Your first memory'),
    t('Guarda una foto o abre una expedición cuando quieras volver a ese lugar.', 'Save a photo or open an expedition to come back to that place.'),
    button(t('Abrir cámara', 'Open camera'), 'camera')) : section(title, feature(
      mapped ? t('Ver en el mapa', 'View on map') : t('La costa al atardecer', 'Coast at dusk'),
      state.photoSaved ? t('Foto de muestra guardada', 'Sample photo saved') : t('Cabo de Bruma · Un recuerdo', 'Mist Cape · One memory'),
      mapped ? coast : photo, mapped ? 'show-photo' : 'memory')) +
      (state.memoryFilter === 'dates' || state.memoryFilter === 'places' ? section(state.memoryFilter === 'dates' ? t('16 de septiembre', '16 September') : t('Puerto del Viento', 'Wind Harbour'),
        row(t('Paseo por el puerto', 'Harbour walk'), t('Expedición · Vista de ruta', 'Expedition · Route preview'), 'journey', '', 'trail')) : '');
  return '<div class="page">' + heading(labels().memories, round('camera', t('Cámara', 'Camera'), 'camera')) +
    choice([['dates', t('Fechas', 'Dates')], ['places', t('Lugares', 'Places')], ['albums', t('Álbumes', 'Albums')], ['map', t('Mapa', 'Map')]],
      state.memoryFilter, 'memory-filter', labels().memories) + content + button(t('Importar recuerdos', 'Import memories'), 'import', 'text') + '</div>';
}

function passportView() {
  const latest = '<button type="button" class="passport-cover" data-action="stamp" data-value="visited">' + seal('visited') +
    '<span>' + pill(t('Último sello', 'Latest stamp')) + '<strong>' + t('Costa de Levante', 'Leeward Coast') +
    '</strong><small>' + t('Visita GPS · 21 sep', 'GPS visit · 21 Sep') + '</small></span>' + icon('arrow') + '</button>';
  const content = state.empty ? empty('passport', t('Un pasaporte por llenar', 'A passport to fill'),
    t('Tu primera visita confirmada abrirá la colección.', 'Your first confirmed visit will start the collection.'),
    button(t('Abrir mapa', 'Open map'), 'tab', 'primary', 'map')) :
    latest + section(t('Colecciones', 'Collections'), '<button class="collection" type="button" data-action="stamp" data-value="locked">' +
      '<span>' + seal('region') + seal('unlocked') + seal('locked') + '</span><strong>' + t('Costas del Atlántico', 'Atlantic Coasts') +
      '</strong><small>' + t('2 de 3 sellos', '2 of 3 stamps') + '</small><progress max="3" value="2" aria-label="' + t('Dos de tres sellos', 'Two of three stamps') + '"></progress></button>') +
    section(t('Otros sellos', 'Other stamps'), row(t('Recuerdo de la costa', 'Coastal memory'), t('Procedencia histórica', 'Historical source'), 'stamp', 'historical', 'memories') +
      row(t('Bahía del Norte', 'North Bay'), t('Desbloqueo territorial', 'Territory unlock'), 'stamp', 'unlocked', 'reward'));
  return '<div class="page">' + heading(labels().passport) + content + '</div>';
}

function plot() {
  const weekly = state.period === 'week';
  const values = weekly ? [28, 12, 45, 70] : [24, 40, 52, 79];
  const names = weekly ? [t('Lu', 'Mon'), t('Ma', 'Tue'), t('Mi', 'Wed'), t('Ju', 'Thu')] : ['Jun', 'Jul', t('Ago', 'Aug'), 'Sep'];
  return '<div class="plot" role="img" aria-label="' + (weekly ? t('Superficie semanal: 0,28; 0,12; 0,45; 0,70 km²', 'Weekly area: 0.28, 0.12, 0.45, 0.70 km²') :
    t('Superficie por mes: 0,24; 0,40; 0,52; 0,79 km²', 'Area per month: 0.24, 0.40, 0.52, 0.79 km²')) + '">' +
    values.map((value, index) => '<span><i style="--bar:' + value + '%"></i><small>' + names[index] + '</small></span>').join('') + '</div>';
}
function profileView() {
  const identity = '<div class="identity"><span class="avatar" aria-hidden="true">A</span><div><h2>Alex</h2><p>' +
    (state.empty ? t('Principiante', 'Beginner') : t('Explorador', 'Explorer')) + '</p></div></div>';
  const metrics = '<dl class="metrics"><div><dt>' + t('Huella física', 'Physical footprint') + '</dt><dd>' +
    (state.empty ? '0 m²' : t('2,4 km²', '2.4 km²')) + '</dd></div><div><dt>' + t('Distancia registrada', 'Recorded distance') +
    '</dt><dd>' + (state.empty ? '0 km' : '31 km') + '</dd></div><div><dt>' + t('Territorios visitados', 'Territories visited') +
    '</dt><dd>' + (state.empty ? '0' : '3') + '</dd></div></dl>';
  const chart = state.empty ? empty('trail', t('Aún sin recorridos', 'No routes yet'), t('Tu evolución aparecerá después de explorar.', 'Your progress will appear after exploring.'),
    button(t('Abrir mapa', 'Open map'), 'tab', 'primary', 'map')) :
    section(t('Superficie nueva · km²', 'New area · km²'), choice([['week', t('Semana', 'Week')], ['month', t('Mes', 'Month')]], state.period, 'period', t('Periodo', 'Period')) + plot());
  return '<div class="page">' + heading(labels().profile) + identity + metrics + chart +
    section(t('Tu progreso', 'Your progress'), row(t('Logros', 'Achievements'), '', 'achievements', '', 'reward') +
      row(t('Estadísticas detalladas', 'Detailed statistics'), '', 'statistics', '', 'trail') + row(t('Ajustes', 'Settings'), '', 'settings', '', 'layers')) + '</div>';
}

// Les cinc pantalles comparteixen els controls i la navegació del mateix estudi.
const views = { map: mapView, explore: exploreView, memories: memoriesView, passport: passportView, profile: profileView };
function render() {
  root.dataset.theme = state.theme;
  root.dataset.reduced = String(state.reduce);
  root.lang = state.lang;
  document.querySelector('#board-link').textContent = t('← Estudio', '← Studio');
  document.querySelector('#lab-label').textContent = t('Prototipo · Datos de muestra', 'Prototype · Sample data');
  document.querySelector('#scenario-button').textContent = t('Escenarios', 'Scenarios');
  screen.classList.toggle('map-screen', state.tab === 'map');
  screen.innerHTML = views[state.tab]();
  tabs.setAttribute('aria-label', t('Navegación principal', 'Main navigation'));
  tabs.innerHTML = Object.entries(labels()).map(([key, label]) => '<button type="button" data-action="tab" data-value="' + key +
    '"' + (state.tab === key ? ' aria-current="page"' : '') + '>' + icon(key) + '<span>' + label + '</span></button>').join('');
  if (state.tab === 'explore') {
    document.querySelector('#place-search').value = state.query;
    showResults();
  }
}

function preferences() {
  return choice([['light', t('Claro', 'Light')], ['dark', t('Oscuro', 'Dark')]], state.theme, 'theme', t('Tema', 'Theme')) +
    choice([['es', 'Español'], ['en', 'English']], state.lang, 'language', t('Idioma', 'Language')) +
    '<button type="button" class="switch" role="switch" aria-checked="' + state.reduce + '" data-action="motion"><span>' +
    t('Reducir movimiento', 'Reduce motion') + '</span><i aria-hidden="true"></i></button>';
}
function scenarioView() {
  return preferences() + '<hr>' + choice([['full', t('Con contenido', 'With content')], ['empty', t('Vacío', 'Empty')]],
    state.empty ? 'empty' : 'full', 'dataset', t('Datos de muestra', 'Sample data')) +
    choice(Object.entries(gpsNames()), state.gps, 'gps-state', 'GPS') +
    button(state.offline ? t('Desactivar modo sin conexión', 'Turn offline off') : t('Simular sin conexión', 'Simulate offline'), 'connection', 'secondary') +
    row(t('Primera apertura', 'First launch'), '', 'welcome', '', 'explore') +
    row(t('Volver de una ruta', 'Return from a route'), '', 'returning', '', 'trail') +
    row(t('Nuevo sello', 'New stamp'), '', 'reward', '', 'reward');
}
function welcomeView() {
  const names = [t('El atlas de tu vida', 'The atlas of your life'), t('Explora a tu ritmo', 'Explore at your pace'),
    t('Buscando ubicación', 'Finding your location'), t('Tu primera huella', 'Your first footprint')];
  let view;
  if (state.step === 0) view = frame(world) + note(t('Descubre el mundo al recorrerlo. Cada lugar visitado queda en tu atlas.', 'Discover the world as you move. Visited places stay in your atlas.')) +
    button(t('Empezar', 'Get started'), 'next') + button(t('Entrar al mapa', 'Open map'), 'skip', 'text');
  if (state.step === 1) view = note(t('La ubicación permite revelar terreno mientras exploras. Puedes abrir el mapa sin concederla.',
    'Location reveals terrain as you explore. You can open the map without granting it.')) +
    button(t('Simular permiso en uso', 'Simulate while-in-use permission'), 'next') + button(t('Ahora no', 'Not now'), 'skip', 'text');
  if (state.step === 2) view = note(t('Estamos esperando una ubicación precisa.', 'Waiting for an accurate location.')) +
    button(t('Simular ubicación precisa', 'Simulate accurate location'), 'reveal');
  if (state.step === 3) view = '<div class="first-reveal">' + frame(coast) + '</div>' +
    note(t('La huella de muestra ya aparece en tu mapa.', 'The sample footprint is now on your map.')) + button(t('Ver mi mapa', 'View my map'), 'close');
  return [names[state.step], view];
}

function detailView(kind) {
  if (kind === 'place') {
    const place = places().find(item => item.id === state.point) || places()[0];
    return [place.title, frame(place.image) + pill(place.subtitle) + note(place.detail) + button(t('Localizar en el mapa', 'Locate on map'), 'show-place') +
      '<details><summary>' + t('Procedencia', 'Source') + '</summary>' + note(t('Lugar ficticio del prototipo.', 'Fictional place in the prototype.')) + '</details>'];
  }
  if (kind === 'memory') return [t('La costa al atardecer', 'Coast at dusk'), frame(photo) + pill(t('Cabo de Bruma · 21 sep', 'Mist Cape · 21 Sep')) +
    note(t('La última luz sobre el sendero.', 'The last light over the path.')) + button(t('Ver recuerdo en el mapa', 'View memory on map'), 'show-photo')];
  const data = { visited: [t('Costa de Levante', 'Leeward Coast'), t('Visita GPS · 21 sep', 'GPS visit · 21 Sep')],
    historical: [t('Un día en la costa', 'A Day on the Coast'), t('Recuerdo histórico', 'Historical memory')],
    unlocked: [t('Bahía del Norte', 'North Bay'), t('Desbloqueo territorial', 'Territory unlock')],
    locked: [t('Puerto del Viento', 'Wind Harbour'), t('Pendiente · requiere una visita confirmada', 'Pending · requires a confirmed visit')] };
  const id = kind === 'reward' ? 'visited' : state.point;
  const [name, detail] = data[id] || data.visited;
  return [kind === 'reward' ? t('Un nuevo sello', 'A new stamp') : t('Detalle del sello', 'Stamp details'),
    '<div class="seal-detail' + (kind === 'reward' ? ' celebrate' : '') + '">' + seal(id) + '<h3>' + name + '</h3><p>' + detail + '</p></div>' +
    (kind === 'reward' ? button(t('Abrir Pasaporte', 'Open Passport'), 'tab', 'primary', 'passport') :
      id === 'locked' ? button(t('Ver lugares pendientes', 'View unvisited places'), 'territories', 'secondary') : '')];
}

function panelView(kind) {
  switch (kind) {
    case 'scenario': return [t('Escenarios del estudio', 'Studio scenarios'), scenarioView()];
    case 'welcome': return welcomeView();
    case 'place': case 'memory': case 'stamp': case 'reward': return detailView(kind);
    case 'journey': return [t('Paseo por el puerto', 'Harbour walk'), frame(coast) + note(t('16 de septiembre · Puerto del Viento', '16 September · Wind Harbour')) + button(t('Abrir la ruta en el mapa', 'Open route on map'), 'show-route')];
    case 'layers': return [t('Capas y escalas', 'Layers and scales'),
      choice(scales().map((label, index) => [String(index), label]), String(state.zoom), 'zoom', t('Escala', 'Scale')) +
      '<ul class="map-legend"><li><i class="unknown"></i>' + t('Niebla', 'Fog') + '</li><li><i class="visited"></i>' + t('Huella GPS', 'GPS footprint') +
      '</li><li><i class="unlocked"></i>' + t('Desbloqueo', 'Unlock') + '</li><li><i class="memory"></i>' + t('Recuerdo', 'Memory') + '</li></ul>' +
      button(t('Girar vista', 'Rotate view'), 'rotate', 'secondary')];
    case 'gps': {
      const hints = { ready: t('Precisión de muestra: ±8 m.', 'Sample accuracy: ±8 m.'), searching: t('Esperando una posición válida.', 'Waiting for a valid fix.'),
        weak: t('La huella se reanudará al recuperar precisión.', 'The footprint resumes once accuracy improves.'),
        paused: t('El atlas conserva tu progreso.', 'The atlas keeps your progress.'), denied: t('El atlas y los recuerdos siguen disponibles.', 'Your atlas and memories are still available.') };
      const labels = { ready: t('Pausar', 'Pause'), paused: t('Reanudar', 'Resume'), denied: t('Ver permiso', 'Review permission'),
        searching: t('Simular señal recuperada', 'Simulate restored signal'), weak: t('Simular mejor precisión', 'Simulate better accuracy') };
      return [gpsNames()[state.gps], note(hints[state.gps]) + button(labels[state.gps], state.gps === 'denied' ? 'permission' : 'toggle-gps')];
    }
    case 'updates': return [t('Desde tu última visita', 'Since your last visit'), button(t('Marcar como revisado', 'Mark as reviewed'), 'review') +
      row(t('Primer recorrido de la costa', 'First coastal route'), t('Huella física', 'Physical footprint'), 'zoom', '3', 'trail') +
      row(t('Sello de la costa', 'Coast stamp'), t('Visita GPS', 'GPS visit'), 'reward', '', 'passport')];
    case 'offline': return [t('Sin conexión', 'Offline'), note(t('La huella de muestra sigue guardada. Se muestra el atlas local disponible.',
      'The sample footprint is saved. The local atlas is available.')) + button(t('Ver mapa mundial', 'View world map'), 'zoom', 'primary', '0')];
    case 'credits': return [t('Créditos del mapa', 'Map credits'), note(t('La costa es una ilustración del estudio. Atlas mundial local basado en Natural Earth.',
      'The coast is a studio illustration. The local world atlas is based on Natural Earth.'))];
    case 'camera': return [t('Cámara', 'Camera'), frame(photo) + note(state.photoSaved ?
      t('La imagen de muestra ya está en Recuerdos.', 'The sample image is in Memories.') : t('Encuadre de muestra de la cámara.', 'Sample camera view.')) +
      (state.photoSaved ? button(t('Ver en Recuerdos', 'Open Memories'), 'tab', 'primary', 'memories') : button(t('Guardar foto de muestra', 'Save sample photo'), 'save-photo'))];
    case 'import': return [t('Importar recuerdos', 'Import memories'), note(t('Vista previa de selección. Una foto histórica se guarda como recuerdo con su procedencia.',
      'Selection preview. A historical photo is saved as a memory with its source.')) + button(t('Ver recuerdo de muestra', 'View sample memory'), 'memory')];
    case 'territories': return [t('Territorios pendientes', 'Unvisited territories'), places().map(place => row(place.title, place.subtitle, 'place', place.id, 'mark')).join('')];
    case 'goal': return [t('Objetivo semanal', 'Weekly goal'), note(t('Completa una salida a pie esta semana.', 'Complete one walk this week.')) +
      '<progress aria-label="' + t('Ninguna de una salida', 'Zero of one walk') + '" value="0" max="1"></progress>'];
    case 'statistics': return [t('Estadísticas', 'Statistics'), note(state.empty ? t('Todavía no hay actividad registrada.', 'No recorded activity yet.') :
      t('Distancia registrada: 31 km. Distancia nueva: 19 km. Superficie desbloqueada: 0,8 km².',
        'Recorded distance: 31 km. New distance: 19 km. Unlocked area: 0.8 km².'))];
    case 'achievements': return [t('Logros', 'Achievements'), state.empty ? note(t('Tu primera salida abrirá los logros.', 'Your first outing will start your achievements.')) :
      row(t('Primera salida', 'First outing'), t('Logro de muestra', 'Sample achievement'), 'reward', '', 'reward')];
    case 'settings': return [t('Ajustes', 'Settings'), preferences() +
      note(t('Los cambios de este estudio se conservan solo mientras está abierto.', 'Studio changes last only while it is open.'))];
    default: throw new Error('Unknown panel: ' + kind);
  }
}

// El diàleg natiu manté el focus dins del plafó i permet tancar-lo amb Esc.
function openPanel(kind) {
  if (!sheet.open && !opener?.isConnected) opener = document.activeElement;
  panel = kind;
  const [name, content] = panelView(kind);
  title.textContent = name;
  const close = document.querySelector('#close-sheet');
  close.setAttribute('aria-label', t('Cerrar', 'Close'));
  close.innerHTML = icon('close');
  body.innerHTML = content;
  if (!sheet.open) sheet.showModal();
  body.scrollTop = 0;
  title.focus();
}
function refreshPanel(control) {
  const { action, value } = control.dataset;
  render();
  openPanel(panel);
  const updated = [...body.querySelectorAll('[data-action]')].find(item => item.dataset.action === action && item.dataset.value === value);
  updated?.focus();
}
function closePanel() { if (sheet.open) sheet.close(); }
sheet.addEventListener('close', () => {
  if (sheet.open) return;
  panel = '';
  (opener?.isConnected ? opener : screen).focus();
  opener = undefined;
});
sheet.addEventListener('click', event => { if (event.target === sheet) closePanel(); });

function go(tab, holdOrigin = false) {
  if (!holdOrigin) { state.origin = ''; state.centered = true; state.point = ''; }
  state.tab = tab;
  closePanel();
  render();
  screen.scrollTop = 0;
  screen.focus();
}
function status(text) { document.querySelector('#announcement').textContent = text; }

function command(control) {
  const { action: key, value } = control.dataset;
  switch (key) {
    case 'tab': go(value); return;
    case 'close': closePanel(); return;
    case 'theme': state.theme = value; break;
    case 'language': state.lang = value; break;
    case 'motion': state.reduce = !state.reduce; break;
    case 'connection': state.offline = !state.offline; break;
    case 'dataset': state.empty = value === 'empty'; state.update = !state.empty; state.photoSaved = false; break;
    case 'gps-state': state.gps = value; break;
    case 'toggle-gps': state.gps = state.gps === 'ready' ? 'paused' : 'ready'; break;
    case 'rotate': state.turn = !state.turn; break;
    case 'locate':
      if (state.gps !== 'ready') { openPanel('gps'); return; }
      state.turn = false; state.centered = true; state.zoom = 3; render(); screen.querySelector('[data-action="locate"]').focus();
      status(t('Mapa centrado en la posición de muestra', 'Map centered on sample location')); return;
    case 'north': state.turn = false; render(); screen.querySelector('[data-action="north"]').focus(); status(t('Orientación norte', 'Facing north')); return;
    case 'zoom': state.zoom = Number(value); go('map', true); return;
    case 'welcome':
      state.step = 0; state.tab = 'map'; state.zoom = 0; state.origin = ''; state.point = ''; state.empty = true; state.update = false;
      render(); openPanel('welcome'); return;
    case 'permission': state.step = 1; openPanel('welcome'); return;
    case 'next':
      state.step++;
      if (state.step === 2) { state.gps = 'searching'; render(); }
      openPanel('welcome'); return;
    case 'skip': state.gps = 'denied'; state.empty = true; state.update = false; go('map'); return;
    case 'reveal':
      state.step = 3; state.gps = 'ready'; state.empty = false; state.update = false; state.zoom = 3;
      render(); openPanel('welcome'); return;
    case 'returning': state.empty = false; state.update = true; state.gps = 'ready'; go('map'); return;
    case 'review': state.update = false; closePanel(); render(); status(t('Novedades revisadas', 'Updates reviewed')); return;
    case 'stamp': case 'place': state.point = value; openPanel(key); return;
    case 'show-place': state.origin = 'place'; state.centered = false; state.zoom = 3; go('map', true); return;
    case 'show-route': state.origin = 'journey'; state.centered = false; state.point = 'port'; state.zoom = 3; go('map', true); return;
    case 'show-photo': state.origin = 'memory'; state.centered = false; state.point = 'photo'; state.zoom = 2; go('map', true); return;
    case 'return': {
      const origin = state.origin;
      go(origin === 'place' ? 'explore' : 'memories', true);
      state.origin = '';
      openPanel(origin);
      return;
    }
    case 'memory-pin': openPanel('memory'); return;
    case 'memory-filter': case 'period':
      if (key === 'period') state.period = value; else state.memoryFilter = value;
      render(); screen.querySelector('[aria-pressed="true"]')?.focus(); return;
    case 'clear': state.query = ''; render(); document.querySelector('#place-search').focus(); return;
    case 'save-photo': state.photoSaved = true; state.empty = false; openPanel('camera'); return;
    default: openPanel(key); return;
  }
  refreshPanel(control);
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  if (!sheet.open) opener = control;
  command(control);
});
screen.addEventListener('input', event => {
  if (event.target.id !== 'place-search') return;
  state.query = event.target.value;
  showResults();
});
render();
