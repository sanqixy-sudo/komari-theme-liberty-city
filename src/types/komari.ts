export type TrafficLimitType = "sum" | "max" | "min" | "up" | "down";

export interface NodeBasicInfo {
  uuid: string;
  name: string;
  cpu_name: string;
  virtualization: string;
  arch: string;
  cpu_cores: number;
  cpu_physical_cores?: number;
  os: string;
  kernel_version: string;
  gpu_name: string;
  region: string;
  public_remark?: string;
  mem_total: number;
  swap_total: number;
  disk_total: number;
  version: string;
  weight: number;
  price: number;
  tags: string;
  billing_cycle: number;
  auto_renewal?: boolean;
  currency: string;
  group: string;
  traffic_limit: number;
  traffic_limit_type?: TrafficLimitType | string;
  expired_at: string;
  created_at: string;
  updated_at: string;
  ipv4?: string;
  ipv6?: string;
}

export interface LiveRecord {
  cpu: { usage: number };
  ram: { used: number };
  swap: { used: number };
  load: { load1: number; load5: number; load15: number };
  disk: { used: number };
  network: {
    up: number;
    down: number;
    totalUp: number;
    totalDown: number;
  };
  connections: { tcp: number; udp: number };
  gpu?: {
    count: number;
    average_usage: number;
  };
  temp?: number;
  uptime: number;
  process: number;
  message: string;
  updated_at: string;
}

export interface LiveDataSnapshot {
  online: string[];
  data: Record<string, LiveRecord>;
}

export interface LibertyThemeSettings {
  org_name: string;
  enable_sound: boolean;
  reduce_flashing: boolean;
  ceo_bg_url: string;
  ceo_atmosphere: "night" | "gold" | "rain";
  fleet_style: "gta" | "atlas";
  show_billing_stats: boolean;
  orbital_default_optics: "satellite" | "thermal" | "link";
  orbital_scanlines: boolean;
  ip_geolocation_enabled: boolean;
  custom_coordinates: string;
  warn_cpu_threshold: number;
  crit_cpu_threshold: number;
  warn_ram_threshold: number;
  crit_ram_threshold: number;
  warn_disk_threshold: number;
  lockdown_offline_count: number;
  expire_warn_days: number;
}

export interface PublicInfo {
  sitename: string;
  description: string;
  private_site: boolean;
  disable_password_login: boolean;
  oauth_enable: boolean;
  oauth_provider: string;
  metric_retention_days?: number;
  theme: string;
  theme_settings?: Partial<LibertyThemeSettings> & Record<string, unknown>;
  [key: string]: unknown;
}

export interface AccountInfo {
  logged_in: boolean;
  username: string;
  uuid?: string;
  sso_type?: string;
  sso_id?: string;
  "2fa_enabled"?: boolean;
}

export interface PublicPingTask {
  id: number;
  weight?: number;
  name: string;
  type?: string;
  interval?: number;
  clients?: string[];
  default_on?: boolean;
}

export interface PingMetricStat {
  entity_id: string;
  task_id: string;
  name?: string;
  type?: string;
  total: number;
  valid: number;
  loss: number;
  min?: number | null;
  max?: number | null;
  avg?: number | null;
  latest?: number | null;
  p50?: number | null;
  p99?: number | null;
  stddev?: number | null;
}

export interface MetricPoint {
  time: string;
  value: number | null;
}

export interface MetricSeries {
  metric_key: string;
  entity_id: string;
  unit?: string;
  tags?: Record<string, string>;
  points: MetricPoint[];
}

export interface ResolvedNodeGeo {
  uuid: string;
  lat: number;
  lng: number;
  countryCode: string;
  cityLabel: string;
  source: "explicit" | "ip" | "city" | "country";
  clusterKey: string;
}

export type WantedChargeSeverity = 1 | 2 | 3 | 4 | 5;

export interface WantedCharge {
  code: string;
  labelZh: string;
  labelEn: string;
  detail: string;
  stars: WantedChargeSeverity;
  category: "offline" | "resource" | "network" | "billing" | "reboot";
}

export interface NodeWantedStatus {
  uuid: string;
  nodeName: string;
  countryCode: string;
  cityLabel: string;
  online: boolean;
  stars: 0 | 1 | 2 | 3 | 4 | 5;
  charges: WantedCharge[];
  tag: "CLEAR" | "MINOR" | "CAUTION" | "SERIOUS" | "WASTED" | "RESPAWNED";
}

export interface DispatchEvent {
  id: string;
  timestamp: number;
  uuid: string;
  nodeName: string;
  countryCode: string;
  category: "offline" | "resource" | "network" | "recovery" | "reboot" | "admin";
  titleZh: string;
  titleEn: string;
  detail: string;
  prevStars?: number;
  nextStars: number;
  badge?: "WASTED" | "MISSION PASSED" | "RESPAWNED" | "LOCKDOWN" | "CLASSIFIED";
  source: "live" | "history" | "admin";
}

export interface AdminAuditLog {
  id?: number;
  ip?: string;
  uuid?: string;
  message?: string;
  msg_type?: string;
  time?: string;
}
