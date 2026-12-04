import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface CoordinatesResult {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
}

export async function getCurrentCoordinates(): Promise<CoordinatesResult> {
  if (Capacitor.isNativePlatform()) {
    const perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions({
        permissions: ['location', 'coarseLocation'],
      });
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        throw new Error(
          'Location permission denied. Enable Location in Android Settings or tap the map to pin.'
        );
      }
    }
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 10000,
      });
      return {
        latitude: Number(pos.coords.latitude.toFixed(5)),
        longitude: Number(pos.coords.longitude.toFixed(5)),
        accuracyMeters: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : undefined,
      };
    } catch {
      const fallback = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 30000,
      });
      return {
        latitude: Number(fallback.coords.latitude.toFixed(5)),
        longitude: Number(fallback.coords.longitude.toFixed(5)),
        accuracyMeters: fallback.coords.accuracy ? Math.round(fallback.coords.accuracy) : undefined,
      };
    }
  }

  if (!navigator.geolocation) {
    throw new Error('GPS is unavailable in this browser. Tap the map below to choose the spot.');
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
          accuracyMeters: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : undefined,
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission blocked. Allow location or tap the map below to pin.'));
        } else {
          reject(new Error('Could not acquire GPS fix (try outdoors or tap the map below to pin).'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  });
}
