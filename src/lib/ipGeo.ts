import * as ipaddr from "ipaddr.js";
import type { NodeBasicInfo } from "@/types/komari";

export interface IpCityLocation {
  lat: number;
  lng: number;
  city: string;
  countryCode?: string;
}

// Provider order and caching adapted from Atlas. See public/licenses/atlas-MIT.txt.
const providers = [
  { url: (ip: string) => `https://api.ip.sb/geoip/${ip}`, blockedUntil: 0 },
  { url: (ip: string) => `https://ipwho.is/${ip}`, blockedUntil: 0 },
  { url: (ip: string) => `https://ipinfo.io/${ip}/json`, blockedUntil: 0 },
  { url: (ip: string) => `https://ipapi.co/${ip}/json/`, blockedUntil: 0 },
];
const CACHE_PREFIX = "komari-liberty-city:ip-geo:v2:";
const SUCCESS_TTL = 30 * 24 * 60 * 60 * 1000;
const FAILURE_TTL = 2 * 60 * 1000;
const PROVIDER_COOLDOWN = 45 * 1000;
const BATCH_SIZE = 4;

const memoryCache = new Map<string, { expiresAt: number; geo: IpCityLocation | null }>();

export function getNodePublicIps(node: NodeBasicInfo): string[] {
  const ips = new Set<string>();
  for (const value of [node.ipv4, node.ipv6]) {
    const ip = typeof value === "string" ? value.trim() : "";
    // Reject guest masks, hostnames, scoped addresses, and legacy IPv4 shorthand.
    if (!/^[\da-f:.]+$/i.test(ip)) continue;
    if (!ip.includes(":") && !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) continue;
    if (!ipaddr.isValid(ip)) continue;
    const address = ipaddr.process(ip);
    if (address.range() === "unicast") ips.add(address.toString());
  }
  return [...ips];
}

function cleanLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return !trimmed || /^(?:unknown|n\/?a|none|-+)$/i.test(trimmed) ? "" : trimmed;
}

function parseLocation(payload: Record<string, unknown>): IpCityLocation | null {
  if (payload.success === false || payload.error) return null;

  const [rawLat, rawLng] = typeof payload.loc === "string"
    ? payload.loc.split(",")
    : [payload.latitude, payload.longitude];
  const lat = parseCoordinate(rawLat, 90);
  const lng = parseCoordinate(rawLng, 180);
  if (lat === null || lng === null) return null;

  const country = payload.country_code ?? payload.country;
  const countryCode = typeof country === "string" && /^[a-z]{2}$/i.test(country)
    ? country.toUpperCase()
    : undefined;

  // Keep valid coordinates even when a datacenter IP omits `city` (e.g. SG/HK/small states).
  const city =
    cleanLabel(payload.city) ||
    cleanLabel(payload.region) ||
    cleanLabel(payload.region_name) ||
    cleanLabel(payload.country_name) ||
    countryCode ||
    `${lat.toFixed(2)}, ${lng.toFixed(2)}`;

  return { lat, lng, city, countryCode };
}

export function parseCoordinate(value: unknown, limit: number): number | null {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && Math.abs(number) <= limit
    ? number
    : null;
}

function readCache(ip: string): IpCityLocation | null | undefined {
  const mem = memoryCache.get(ip);
  if (mem && mem.expiresAt > Date.now()) return mem.geo;
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + ip);
    if (!raw) return undefined;
    const entry = JSON.parse(raw);
    if (!entry || !Number.isFinite(entry.expiresAt) || entry.expiresAt <= Date.now()) {
      window.localStorage.removeItem(CACHE_PREFIX + ip);
      return undefined;
    }
    if (entry.geo === null) {
      memoryCache.set(ip, { expiresAt: entry.expiresAt, geo: null });
      return null;
    }
    const parsed = parseLocation(entry.geo);
    if (parsed) memoryCache.set(ip, { expiresAt: entry.expiresAt, geo: parsed });
    return parsed ?? undefined;
  } catch {
    return undefined;
  }
}

function writeCache(ip: string, geo: IpCityLocation | null) {
  const expiresAt = Date.now() + (geo ? SUCCESS_TTL : FAILURE_TTL);
  memoryCache.set(ip, { expiresAt, geo });
  try {
    const payload = geo && {
      city: geo.city,
      country_code: geo.countryCode,
      latitude: geo.lat,
      longitude: geo.lng,
    };
    window.localStorage.setItem(CACHE_PREFIX + ip, JSON.stringify({ expiresAt, geo: payload }));
  } catch {
    // Local storage can be unavailable or full.
  }
}

async function lookupIpCity(ip: string, signal: AbortSignal): Promise<IpCityLocation | null> {
  const cached = readCache(ip);
  if (cached !== undefined) return cached;

  for (const provider of providers) {
    if (signal.aborted) return null;
    if (provider.blockedUntil > Date.now()) continue;
    try {
      const response = await fetch(provider.url(encodeURIComponent(ip)), {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (!response.ok) {
        if (response.status === 403 || response.status === 429 || response.status >= 500) {
          provider.blockedUntil = Date.now() + PROVIDER_COOLDOWN;
        }
        continue;
      }

      const payload = await response.json();
      const geo = payload && typeof payload === "object" ? parseLocation(payload) : null;
      if (geo && !signal.aborted) {
        writeCache(ip, geo);
        return geo;
      }
    } catch {
      if (!signal.aborted) provider.blockedUntil = Date.now() + PROVIDER_COOLDOWN;
    }
  }

  if (!signal.aborted) writeCache(ip, null);
  return null;
}

export async function resolveNodeIpCities(
  nodes: NodeBasicInfo[],
  signal: AbortSignal,
  onLocation: (ip: string, location: IpCityLocation) => void,
) {
  const candidates = nodes.map(getNodePublicIps).filter((ips) => ips.length > 0);
  const pending = new Map<string, Promise<IpCityLocation | null>>();

  for (let start = 0; start < candidates.length && !signal.aborted; start += BATCH_SIZE) {
    await Promise.all(candidates.slice(start, start + BATCH_SIZE).map(async (ips) => {
      for (const ip of ips) {
        if (signal.aborted) return;
        let lookup = pending.get(ip);
        if (!lookup) {
          lookup = lookupIpCity(ip, signal).then((geo) => {
            if (geo && !signal.aborted) onLocation(ip, geo);
            return geo;
          });
          pending.set(ip, lookup);
        }
        if (await lookup) return;
      }
    }));
  }
}
