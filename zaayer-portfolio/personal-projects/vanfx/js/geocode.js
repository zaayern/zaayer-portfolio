export async function geocodeAddress(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    throw new Error('Enter a Metro Vancouver postal code or address, or use GPS.');
  }

  const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      data.error ||
        'Could not find that location in Metro Vancouver. Try a postal code like V5H 4M1.'
    );
  }

  return {
    lat: data.lat,
    lng: data.lng,
    label: data.label || trimmed,
    source: 'geocode',
  };
}

export async function fetchAddressSuggestions(query, signal) {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 3) return [];

  const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}&suggest=1`, { signal });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.suggestions) ? data.suggestions : [];
}

export function requestBrowserGps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error(
          'Location access is unavailable in this browser—enter a Metro Vancouver postal code or address instead.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Current location',
          source: 'gps',
        });
      },
      () => {
        reject(
          new Error(
            'Location access was denied—enter a Metro Vancouver postal code or address instead.'
          )
        );
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      }
    );
  });
}
