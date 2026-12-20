import { describe, it, expect } from 'vitest';
import {
  buildExactMapEmbedUrl,
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  formatDistanceAndEta,
  isPlaceholderBengaluruCoord,
  parseCoordinatesFromMapsInput,
} from '@/lib/utils/location';

describe('Snap Shopp exact location & directions utilities', () => {
  it('parses exact pin coords (!3d...!4d...) and viewport coords (@lat,lng) from Google Maps links', () => {
    const pinUrl =
      'https://www.google.com/maps/place/Test+Shop/@19.0800,72.9000,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d19.086521!4d72.908214!16s';
    expect(parseCoordinatesFromMapsInput(pinUrl)).toEqual({
      lat: 19.086521,
      lng: 72.908214,
    });

    const viewportOnly = 'https://www.google.com/maps/@18.5204,73.8567,15z';
    expect(parseCoordinatesFromMapsInput(viewportOnly)).toEqual({
      lat: 18.5204,
      lng: 73.8567,
    });

    expect(parseCoordinatesFromMapsInput('19.1136, 72.8697')).toEqual({
      lat: 19.1136,
      lng: 72.8697,
    });
  });

  it('builds Google Maps turn-by-turn directions URLs with optional customer GPS origin', () => {
    const url = buildGoogleMapsDirectionsUrl({
      lat: 19.0865,
      lng: 72.9082,
      city: 'Mumbai',
      originLat: 19.076,
      originLng: 72.8777,
      travelMode: 'driving',
    });

    expect(url).toContain('https://www.google.com/maps/dir/');
    expect(url).toContain('destination=19.086500%2C72.908200');
    expect(url).toContain('origin=19.076000%2C72.877700');
    expect(url).toContain('travelmode=driving');
  });

  it('detects legacy SQL placeholder Bengaluru coords for non-Bengaluru cities and embeds exact address instead', () => {
    expect(isPlaceholderBengaluruCoord(12.9716, 77.6412, 'Mumbai')).toBe(true);
    expect(isPlaceholderBengaluruCoord(12.9716, 77.6412, 'Bengaluru')).toBe(false);

    const embed = buildExactMapEmbedUrl({
      lat: 12.9716,
      lng: 77.6412,
      name: 'Manasvi Da Butique',
      address: 'Ghatkopar West',
      city: 'Mumbai',
    });
    expect(embed).toContain('maps.google.com/maps');
    expect(embed).toContain('Ghatkopar');
    expect(embed).toContain('output=embed');
  });

  it('computes distance km and readable travel ETA cleanly', () => {
    const km = calculateDistanceKm(19.076, 72.8777, 19.0865, 72.9082);
    expect(km).toBeGreaterThan(2.5);
    expect(km).toBeLessThan(5);
    expect(formatDistanceAndEta(km)).toContain('km away');
  });
});
