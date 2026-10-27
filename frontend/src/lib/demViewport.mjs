// MapLibre camera bounds are CRS84 degrees, not projected coordinates. The DEM
// API accepts ordered rectangles within +/-85; one viewport may need two calls.
export function demViewport(bounds) {
  if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new TypeError('La vista requiere cuatro coordenadas geográficas.');
  const [west, south, east, north] = bounds;
  if (Math.abs(west) > 540 || Math.abs(east) > 540 || south < -90 || north > 90 || south >= north) throw new TypeError('La vista debe usar longitud y latitud WGS84; no coordenadas proyectadas.');
  const s = Math.max(-85, south), n = Math.min(85, north);
  if (s >= n) return { boxes: [], coverage: 'outside_dem_coverage', message: 'Esta vista está fuera de la cobertura DEM de −85° a 85°. El mapa sigue disponible.' };
  let span = east - west;
  if (Math.abs(span) >= 360) return { boxes: [[-180, s, 180, n]], coverage: south !== s || north !== n ? 'latitude_clipped' : 'full' };
  if (span < 0) span += 360;
  if (span <= 0) throw new TypeError('La vista no tiene extensión longitudinal.');
  if (west >= -180 && east <= 180 && west < east) return { boxes: [[west, s, east, n]], coverage: south !== s || north !== n ? 'latitude_clipped' : 'full' };
  const w = ((west + 180) % 360 + 360) % 360 - 180, e = w + span;
  const boxes = (e <= 180 ? [[w, s, e, n]] : [[w, s, 180, n], [-180, s, e - 360, n]]).filter(b => b[2] - b[0] > 1e-9);
  return { boxes, coverage: south !== s || north !== n ? 'latitude_clipped' : 'full' };
}

export function combineDemSurfaces(parts, viewport) {
  if (!Array.isArray(parts) || parts.length !== viewport.boxes.length || !parts.length) throw new TypeError('Faltan superficies DEM de la vista.');
  if (parts.length === 1) return { ...parts[0], viewportCoverage: viewport.coverage };
  const minElevation = Math.min(...parts.map(p => p.statistics.minElevation));
  const maxElevation = Math.max(...parts.map(p => p.statistics.maxElevation));
  // Keep separate matrices: concatenating them would invent continuity at 180°.
  return { parts, dataMode: parts[0].dataMode, source: parts[0].source, resolution: parts[0].resolution, viewportCoverage: viewport.coverage, statistics: { minElevation, maxElevation, relief: maxElevation - minElevation } };
}
