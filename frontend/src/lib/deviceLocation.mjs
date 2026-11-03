const errorMessage = code => code === 1
  ? 'No se concedió acceso a la ubicación. Puedes buscar el lugar por su nombre.'
  : code === 3
    ? 'El dispositivo tardó demasiado en obtener la ubicación. Inténtalo otra vez o busca el lugar.'
    : 'El dispositivo no pudo obtener la ubicación. Puedes buscar el lugar por su nombre.';

export function deviceTerritory(position) {
  const { latitude: lat, longitude: lng, accuracy } = position?.coords || {};
  if (typeof lat !== 'number' || !Number.isFinite(lat) || Math.abs(lat) > 90 || typeof lng !== 'number' || !Number.isFinite(lng) || Math.abs(lng) > 180) {
    throw new Error('El dispositivo no devolvió coordenadas geográficas válidas.');
  }
  const timestamp = new Date(position.timestamp);
  return {
    id: 'device:position', type: 'device', name: 'Ubicación de tu dispositivo', displayName: 'Ubicación de tu dispositivo',
    coordinates: [lng, lat], lat, lng, geometry: { type: 'Point', coordinates: [lng, lat] }, source: 'device',
    ...(typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0 ? { accuracyM: accuracy } : {}),
    ...(position.timestamp != null && Number.isFinite(timestamp.getTime()) ? { capturedAt: timestamp.toISOString() } : {}),
  };
}

// The browser has no cancellation API for getCurrentPosition. Cancellation below
// ignores late callbacks; it does not claim to stop the device's native request.
export function requestDeviceLocation(geolocation, onPosition, onError) {
  let cancelled = false;
  if (typeof geolocation?.getCurrentPosition !== 'function') {
    onError('Este navegador no ofrece ubicación. Puedes buscar el lugar por su nombre.');
    return () => { cancelled = true; };
  }
  try {
    geolocation.getCurrentPosition(position => {
      if (cancelled) return;
      let territory;
      try { territory = deviceTerritory(position); }
      catch (error) { onError(error.message); return; }
      onPosition(territory);
    }, error => { if (!cancelled) onError(errorMessage(error?.code)); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
  } catch { if (!cancelled) onError('No se pudo solicitar la ubicación. Comprueba el permiso del navegador o busca el lugar.'); }
  return () => { cancelled = true; };
}
