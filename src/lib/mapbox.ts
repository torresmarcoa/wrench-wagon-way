export const MAPBOX_TOKEN =
  "pk.eyJ1IjoibGlicmFhcHAiLCJhIjoiY21wM2NuZmppMGNrYTJ0cHFpaTZoZWpyaCJ9.WkBQZlKTZmpRIEc4RYCCkw";

export const MAP_STYLE_LIGHT = "mapbox://styles/mapbox/light-v11";
export const MAP_STYLE_DARK = "mapbox://styles/mapbox/dark-v11";

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      access_token: MAPBOX_TOKEN,
      language: "es",
      limit: "1",
      types: "address,place,locality,neighborhood",
    });
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?${params}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.features?.[0]?.place_name ?? null;
  } catch {
    return null;
  }
}
