// Els enllaços externs també poden portar camps buits, repetits o fora dels límits del mapa.
export function routeText(value: unknown, limit = 160) {
  if (typeof value !== 'string' || value.length > limit || value.trim() !== value || !value) return;
  return value;
}

function routeNumber(value: unknown) {
  const text = routeText(value, 32);
  if (!text || !/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i.test(text)) return;
  const number = Number(text);
  if (Number.isFinite(number)) return number;
}

export function routeRecordId(value: unknown) {
  const text = routeText(value, 16);
  if (!text || !/^[1-9][0-9]*$/.test(text)) return;
  const id = Number(text);
  if (Number.isSafeInteger(id)) return id;
}

export function routeCountry(value: unknown) {
  const text = routeText(value, 3);
  if (text && /^[A-Z]{3}$/.test(text)) return text;
}

// El retorn només accepta fitxes conegudes, encara que l'enllaç vingui de fora.
export function mapRouteRecord(kind: unknown, value: unknown, country: unknown) {
  const id = routeText(value);
  if (!id) return;
  if (kind === 'place') return { pathname: '/places' as const, params: { placeId: id, country: routeCountry(country) } };
  if (kind === 'territory') return { pathname: '/territories' as const, params: { id } };
  if (kind === 'journey' && routeRecordId(id)) return { pathname: '/journal' as const, params: { openTrip: id, edit: '0' } };
}

export function mapRoutePlace({ placeLat, placeLon, placeFocus, placeZoom, territoryId, markerId }: Record<string, unknown>) {
  const key = routeText(placeFocus);
  const latitude = routeNumber(placeLat);
  const longitude = routeNumber(placeLon);
  if (!key || latitude === undefined || longitude === undefined || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
  const zoom = routeNumber(placeZoom);
  return { key, latitude, longitude, territory: routeText(territoryId), markerId: routeRecordId(markerId),
    zoom: zoom !== undefined && zoom >= 1 && zoom <= 20 ? zoom : undefined };
}
