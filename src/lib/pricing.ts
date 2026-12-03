export const BASE_PRICE = 75;
export const PRICE_PER_APP = 10;
export const FEATURE_CODING_PRICE = 45;
export const MAX_PRICE = 150;

export type PackageId = "starter" | "plus" | "full";

export const PACKAGES: {
  id: PackageId;
  name: string;
  price: number;
  tag: string;
  features: string[];
}[] = [
  {
    id: "starter",
    name: "Starter",
    price: 75,
    tag: "PKG-01",
    features: ["MGU app store install", "Remote session (~45 min)", "Quick walkthrough after"],
  },
  {
    id: "plus",
    name: "Plus",
    price: 105,
    tag: "PKG-02",
    features: ["Everything in Starter", "3 apps of your choice", "App setup & sign-in help"],
  },
  {
    id: "full",
    name: "Full Build",
    price: 150,
    tag: "PKG-03",
    features: ["App store + unlimited listed apps", "Popular feature coding", "Priority scheduling"],
  },
];

/** Live quote for the app picker: base + per app + optional coding, capped. */
export function quote(appCount: number, featureCoding: boolean): number {
  const apps = Math.max(0, Math.floor(appCount));
  const total = BASE_PRICE + apps * PRICE_PER_APP + (featureCoding ? FEATURE_CODING_PRICE : 0);
  return Math.min(MAX_PRICE, total);
}

export const APPS = [
  { id: "spotify", name: "Spotify", cat: "Music" },
  { id: "youtube", name: "YouTube", cat: "Video" },
  { id: "waze", name: "Waze", cat: "Navigation" },
  { id: "netflix", name: "Netflix", cat: "Video (parked)" },
  { id: "chrome", name: "Web Browser", cat: "Utility" },
  { id: "plex", name: "Plex", cat: "Media" },
  { id: "abrp", name: "ABRP", cat: "EV routing" },
  { id: "obd", name: "OBD Gauges", cat: "Performance" },
  { id: "podcast", name: "Podcasts", cat: "Audio" },
  { id: "weather", name: "Weather Radar", cat: "Utility" },
];
