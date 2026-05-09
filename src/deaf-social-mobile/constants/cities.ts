export type CityName = "Birmingham" | "London" | "Manchester";

export const CITIES: Record<CityName, { lat: number; lng: number; radiusKm: number }> = {
    Birmingham: { lat: 52.4862, lng: -1.8904, radiusKm: 20 },
    London: { lat: 51.5074, lng: -0.1278, radiusKm: 25 },
    Manchester: { lat: 53.4808, lng: -2.2426, radiusKm: 20 },
};
