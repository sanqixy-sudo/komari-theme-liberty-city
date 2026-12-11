import type {
  DispatchEvent,
  LiveDataSnapshot,
  LiveRecord,
  MetricSeries,
  NodeBasicInfo,
  PingMetricStat,
  PublicInfo,
  PublicPingTask,
} from "@/types/komari";

const GB = 1024 ** 3;
const TB = 1024 ** 4;
const MB = 1024 ** 2;

export const MOCK_PUBLIC_INFO: PublicInfo = {
  sitename: "LIBERTY CITY OPS",
  description: "GTA V / Liberty City Tactical Infrastructure Monitor",
  private_site: false,
  disable_password_login: false,
  oauth_enable: false,
  oauth_provider: "",
  metric_retention_days: 30,
  theme: "LibertyCity",
  theme_settings: {},
};

const nowIso = new Date().toISOString();
const daysFromNow = (days: number) => new Date(Date.now() + days * 86400000).toISOString();

export const MOCK_NODES: NodeBasicInfo[] = [
  // Multi-city USA (just like the user's reference screenshot: West Coast x2, Mountain, Central, East Coast!)
  {
    uuid: "sim-us-la-01",
    name: "US-LA-CN2-01 (洛杉矶)",
    cpu_name: "AMD EPYC 9654 96-Core",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Debian 12",
    kernel_version: "6.1.0-28-amd64",
    gpu_name: "",
    region: "🇺🇸",
    mem_total: 16 * GB,
    swap_total: 4 * GB,
    disk_total: 240 * GB,
    version: "1.6.2",
    weight: 100,
    price: 29.9,
    tags: "cn2gia;prod;la",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 4 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(42),
    created_at: nowIso,
    updated_at: nowIso,
    public_remark: "US West Edge Gateway",
  },
  {
    uuid: "sim-us-la-02",
    name: "US-LA-CORE-02 (Los Angeles)",
    cpu_name: "AMD EPYC 7763",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Ubuntu 24.04",
    kernel_version: "6.8.0-49-generic",
    gpu_name: "",
    region: "US",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 160 * GB,
    version: "1.6.2",
    weight: 95,
    price: 16.5,
    tags: "edge;lax",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 2 * TB,
    traffic_limit_type: "max",
    expired_at: daysFromNow(5),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-us-den-01",
    name: "US-DEN-RELAY (Denver)",
    cpu_name: "Intel Xeon Platinum 8480+",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Ubuntu 24.04",
    kernel_version: "6.8.0",
    gpu_name: "",
    region: "US",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 120 * GB,
    version: "1.6.2",
    weight: 90,
    price: 12.0,
    tags: "relay;den",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 3 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(65),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-us-dfw-01",
    name: "US-DFW-DB (达拉斯)",
    cpu_name: "AMD EPYC 7B13",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Debian 12",
    kernel_version: "6.6.0",
    gpu_name: "",
    region: "US",
    mem_total: 32 * GB,
    swap_total: 4 * GB,
    disk_total: 500 * GB,
    version: "1.6.2",
    weight: 88,
    price: 45.0,
    tags: "database;dfw",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 6 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(120),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-us-nyc-01",
    name: "US-NYC-LIBERTY (纽约核心)",
    cpu_name: "AMD EPYC 9354P",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 16,
    os: "Ubuntu 24.04",
    kernel_version: "6.8.0",
    gpu_name: "NVIDIA L4",
    region: "🇺🇸",
    mem_total: 64 * GB,
    swap_total: 8 * GB,
    disk_total: 1000 * GB,
    version: "1.6.2",
    weight: 110,
    price: 89.0,
    tags: "hq;nyc;liberty",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 10 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(180),
    created_at: nowIso,
    updated_at: nowIso,
    public_remark: "Liberty City Primary Command Cluster",
  },
  {
    uuid: "sim-ca-yyz-01",
    name: "CA-YYZ-01 (多伦多)",
    cpu_name: "Intel Xeon Gold 6338",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "AlmaLinux 9",
    kernel_version: "5.14.0",
    gpu_name: "",
    region: "🇨🇦",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 100 * GB,
    version: "1.6.2",
    weight: 82,
    price: 14.0,
    tags: "backup;yyz",
    billing_cycle: 30,
    currency: "$",
    group: "North America",
    traffic_limit: 2 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(28),
    created_at: nowIso,
    updated_at: nowIso,
  },
  // Asia-Pacific
  {
    uuid: "sim-jp-tyo-01",
    name: "JP-TYO-BBTEC (东京)",
    cpu_name: "AMD EPYC 9654",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Debian 12",
    kernel_version: "6.1.0",
    gpu_name: "",
    region: "🇯🇵",
    mem_total: 16 * GB,
    swap_total: 4 * GB,
    disk_total: 200 * GB,
    version: "1.6.2",
    weight: 105,
    price: 38.0,
    tags: "tyo;low-latency",
    billing_cycle: 30,
    currency: "$",
    group: "Asia Pacific",
    traffic_limit: 4 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(55),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-jp-osa-01",
    name: "JP-OSA-EDGE (大阪)",
    cpu_name: "Intel Xeon E5-2699",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Debian 12",
    kernel_version: "6.1.0",
    gpu_name: "",
    region: "JP",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 120 * GB,
    version: "1.6.2",
    weight: 76,
    price: 15.0,
    tags: "osa",
    billing_cycle: 30,
    currency: "$",
    group: "Asia Pacific",
    traffic_limit: 2 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(90),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-hk-01",
    name: "HK-CN2-ALPHA (香港)",
    cpu_name: "AMD EPYC 7543P",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Debian 12",
    kernel_version: "6.1.0",
    gpu_name: "",
    region: "🇭🇰",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 100 * GB,
    version: "1.6.2",
    weight: 108,
    price: 24.0,
    tags: "hk;cn2",
    billing_cycle: 30,
    currency: "$",
    group: "Asia Pacific",
    traffic_limit: 1 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(19),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-sg-01",
    name: "SG-CORE-01 (新加坡)",
    cpu_name: "AMD EPYC 7713",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Ubuntu 24.04",
    kernel_version: "6.8.0",
    gpu_name: "",
    region: "🇸🇬",
    mem_total: 16 * GB,
    swap_total: 4 * GB,
    disk_total: 320 * GB,
    version: "1.6.2",
    weight: 92,
    price: 26.0,
    tags: "sg;apac",
    billing_cycle: 30,
    currency: "$",
    group: "Asia Pacific",
    traffic_limit: 5 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(74),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-cn-sha-01",
    name: "CN-SHA-BGP (上海)",
    cpu_name: "Intel Xeon Platinum 8369B",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Ubuntu 22.04",
    kernel_version: "5.15.0",
    gpu_name: "",
    region: "🇨🇳",
    mem_total: 16 * GB,
    swap_total: 0,
    disk_total: 200 * GB,
    version: "1.6.2",
    weight: 98,
    price: 180.0,
    tags: "sha;bgp",
    billing_cycle: 30,
    currency: "¥",
    group: "Asia Pacific",
    traffic_limit: 2 * TB,
    traffic_limit_type: "up",
    expired_at: daysFromNow(140),
    created_at: nowIso,
    updated_at: nowIso,
  },
  // Europe & Oceania
  {
    uuid: "sim-de-fra-01",
    name: "DE-FRA-CORE (法兰克福)",
    cpu_name: "AMD EPYC 9454",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 8,
    os: "Debian 12",
    kernel_version: "6.6.0",
    gpu_name: "",
    region: "🇩🇪",
    mem_total: 16 * GB,
    swap_total: 4 * GB,
    disk_total: 250 * GB,
    version: "1.6.2",
    weight: 85,
    price: 19.5,
    tags: "fra;eu",
    billing_cycle: 30,
    currency: "€",
    group: "Europe",
    traffic_limit: 10 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(88),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-gb-lon-01",
    name: "GB-LON-EDGE (伦敦)",
    cpu_name: "Intel Xeon Gold 6248R",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Ubuntu 24.04",
    kernel_version: "6.8.0",
    gpu_name: "",
    region: "🇬🇧",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 160 * GB,
    version: "1.6.2",
    weight: 78,
    price: 14.0,
    tags: "lon;eu",
    billing_cycle: 30,
    currency: "€",
    group: "Europe",
    traffic_limit: 4 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(36),
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    uuid: "sim-au-syd-01",
    name: "AU-SYD-01 (悉尼)",
    cpu_name: "AMD EPYC 7443",
    virtualization: "kvm",
    arch: "x86_64",
    cpu_cores: 4,
    os: "Debian 12",
    kernel_version: "6.1.0",
    gpu_name: "",
    region: "🇦🇺",
    mem_total: 8 * GB,
    swap_total: 2 * GB,
    disk_total: 120 * GB,
    version: "1.6.2",
    weight: 70,
    price: 18.0,
    tags: "syd;oceania",
    billing_cycle: 30,
    currency: "$",
    group: "Asia Pacific",
    traffic_limit: 2 * TB,
    traffic_limit_type: "sum",
    expired_at: daysFromNow(52),
    created_at: nowIso,
    updated_at: nowIso,
  },
];

export const MOCK_PING_TASKS: PublicPingTask[] = [
  { id: 1, name: "Cloudflare 1.1.1.1", type: "icmp", interval: 60, clients: MOCK_NODES.map((n) => n.uuid) },
  { id: 2, name: "China Telecom CN2", type: "tcp", interval: 60, clients: MOCK_NODES.map((n) => n.uuid) },
  { id: 3, name: "Frankfurt IXP", type: "icmp", interval: 60, clients: MOCK_NODES.map((n) => n.uuid) },
];

export const MOCK_PING_STATS: PingMetricStat[] = MOCK_NODES.flatMap((node, idx) => {
  const isSpiky = node.uuid === "sim-hk-01";
  const isOffline = node.uuid === "sim-jp-osa-01";
  return [
    {
      entity_id: node.uuid,
      task_id: "1",
      name: "Cloudflare 1.1.1.1",
      total: 120,
      valid: isOffline ? 0 : isSpiky ? 104 : 120,
      loss: isOffline ? 100 : isSpiky ? 13.3 : idx % 4 === 0 ? 0.8 : 0,
      min: 3.2 + idx * 1.1,
      avg: 12.4 + idx * 3.2,
      p50: 11.8 + idx * 3.0,
      p99: isSpiky ? 196.4 : 26.5 + idx * 5.2,
      latest: 13.1 + idx * 3.1,
    },
    {
      entity_id: node.uuid,
      task_id: "2",
      name: "China Telecom CN2",
      total: 120,
      valid: isOffline ? 0 : 119,
      loss: isOffline ? 100 : isSpiky ? 8.2 : 0.4,
      min: 28 + idx * 8,
      avg: 42 + idx * 11,
      p50: 40 + idx * 10,
      p99: 68 + idx * 14,
      latest: 44 + idx * 11,
    },
  ];
});

interface NodeSimProfile {
  baseCpu: number;
  baseRamRatio: number;
  baseDiskRatio: number;
  baseUp: number;
  baseDown: number;
  baseUptime: number;
  offline?: boolean;
}

const PROFILES: Record<string, NodeSimProfile> = {
  "sim-us-la-01": { baseCpu: 46, baseRamRatio: 0.61, baseDiskRatio: 0.54, baseUp: 38 * MB, baseDown: 29 * MB, baseUptime: 86400 * 24 },
  "sim-us-la-02": { baseCpu: 28, baseRamRatio: 0.48, baseDiskRatio: 0.42, baseUp: 14 * MB, baseDown: 12 * MB, baseUptime: 86400 * 11 },
  "sim-us-den-01": { baseCpu: 22, baseRamRatio: 0.39, baseDiskRatio: 0.35, baseUp: 9 * MB, baseDown: 11 * MB, baseUptime: 86400 * 41 },
  "sim-us-dfw-01": { baseCpu: 84, baseRamRatio: 0.86, baseDiskRatio: 0.72, baseUp: 52 * MB, baseDown: 48 * MB, baseUptime: 86400 * 63 },
  "sim-us-nyc-01": { baseCpu: 58, baseRamRatio: 0.67, baseDiskRatio: 0.62, baseUp: 94 * MB, baseDown: 76 * MB, baseUptime: 86400 * 92 },
  "sim-ca-yyz-01": { baseCpu: 19, baseRamRatio: 0.34, baseDiskRatio: 0.28, baseUp: 7 * MB, baseDown: 6 * MB, baseUptime: 86400 * 18 },
  "sim-jp-tyo-01": { baseCpu: 63, baseRamRatio: 0.71, baseDiskRatio: 0.58, baseUp: 44 * MB, baseDown: 51 * MB, baseUptime: 86400 * 31 },
  "sim-jp-osa-01": { baseCpu: 0, baseRamRatio: 0, baseDiskRatio: 0.49, baseUp: 0, baseDown: 0, baseUptime: 0, offline: true },
  "sim-hk-01": { baseCpu: 92.5, baseRamRatio: 0.79, baseDiskRatio: 0.64, baseUp: 62 * MB, baseDown: 55 * MB, baseUptime: 86400 * 9 },
  "sim-sg-01": { baseCpu: 35, baseRamRatio: 0.52, baseDiskRatio: 0.44, baseUp: 24 * MB, baseDown: 19 * MB, baseUptime: 86400 * 54 },
  "sim-cn-sha-01": { baseCpu: 41, baseRamRatio: 0.57, baseDiskRatio: 0.51, baseUp: 31 * MB, baseDown: 27 * MB, baseUptime: 86400 * 78 },
  "sim-de-fra-01": { baseCpu: 32, baseRamRatio: 0.49, baseDiskRatio: 0.46, baseUp: 28 * MB, baseDown: 22 * MB, baseUptime: 86400 * 44 },
  "sim-gb-lon-01": { baseCpu: 27, baseRamRatio: 0.43, baseDiskRatio: 0.38, baseUp: 16 * MB, baseDown: 18 * MB, baseUptime: 86400 * 29 },
  "sim-au-syd-01": { baseCpu: 21, baseRamRatio: 0.37, baseDiskRatio: 0.31, baseUp: 11 * MB, baseDown: 9 * MB, baseUptime: 86400 * 37 },
};

export function createMockLiveSnapshot(tick: number): LiveDataSnapshot {
  const online: string[] = [];
  const data: Record<string, LiveRecord> = {};
  const now = new Date().toISOString();

  MOCK_NODES.forEach((node, idx) => {
    const p = PROFILES[node.uuid] ?? {
      baseCpu: 30,
      baseRamRatio: 0.45,
      baseDiskRatio: 0.4,
      baseUp: 10 * MB,
      baseDown: 8 * MB,
      baseUptime: 86400 * 10,
    };

    if (!p.offline) {
      online.push(node.uuid);
    }

    const wave = Math.sin((tick + idx * 1.7) * 0.42);
    const wave2 = Math.cos((tick + idx * 2.3) * 0.27);
    const cpu = p.offline ? 0 : Math.max(2, Math.min(99.2, p.baseCpu + wave * 6.5 + wave2 * 2.8));
    const ramUsed = p.offline
      ? 0
      : Math.round(node.mem_total * Math.max(0.12, Math.min(0.97, p.baseRamRatio + wave2 * 0.03)));
    const diskUsed = Math.round(node.disk_total * p.baseDiskRatio);
    const up = p.offline ? 0 : Math.max(120_000, Math.round(p.baseUp * (1 + wave * 0.28)));
    const down = p.offline ? 0 : Math.max(100_000, Math.round(p.baseDown * (1 + wave2 * 0.25)));

    data[node.uuid] = {
      cpu: { usage: Number(cpu.toFixed(1)) },
      ram: { used: ramUsed },
      swap: { used: Math.round(node.swap_total * 0.14) },
      load: {
        load1: p.offline ? 0 : Number(((cpu / 100) * node.cpu_cores * 0.85).toFixed(2)),
        load5: p.offline ? 0 : Number(((cpu / 100) * node.cpu_cores * 0.78).toFixed(2)),
        load15: p.offline ? 0 : Number(((cpu / 100) * node.cpu_cores * 0.72).toFixed(2)),
      },
      disk: { used: diskUsed },
      network: {
        up,
        down,
        totalUp: Math.round((node.traffic_limit || TB) * (0.28 + (idx % 5) * 0.09) + tick * up * 2),
        totalDown: Math.round((node.traffic_limit || TB) * (0.24 + (idx % 4) * 0.08) + tick * down * 2),
      },
      connections: {
        tcp: p.offline ? 0 : Math.round(140 + idx * 35 + wave * 24),
        udp: p.offline ? 0 : Math.round(18 + idx * 4 + Math.abs(wave2 * 9)),
      },
      temp: p.offline ? 0 : Number((39 + cpu * 0.38).toFixed(1)),
      uptime: p.offline ? 0 : p.baseUptime + tick * 2,
      process: p.offline ? 0 : 128 + idx * 14,
      message: "",
      updated_at: now,
    };
  });

  return { online, data };
}

export function createMockHistorySeries(uuid: string, hours: number): {
  load: MetricSeries[];
  ping: MetricSeries[];
} {
  const pointsCount = 48;
  const now = Date.now();
  const stepMs = (hours * 3600 * 1000) / pointsCount;
  const profile = PROFILES[uuid] ?? PROFILES["sim-us-la-01"];

  const cpuPoints = [];
  const ramPoints = [];
  const netPoints = [];
  const ping1Points = [];
  const ping2Points = [];

  for (let i = 0; i <= pointsCount; i++) {
    const ts = new Date(now - (pointsCount - i) * stepMs).toISOString();
    const t = i * 0.35;
    const cpuVal = profile.offline && i > pointsCount - 6
      ? null
      : Number(Math.max(4, Math.min(99, profile.baseCpu + Math.sin(t) * 9 + Math.cos(t * 0.5) * 4)).toFixed(1));
    const ramVal = profile.offline && i > pointsCount - 6
      ? null
      : Number(Math.max(10, Math.min(97, profile.baseRamRatio * 100 + Math.cos(t * 0.6) * 4)).toFixed(1));
    const netVal = profile.offline && i > pointsCount - 6
      ? null
      : Number(((profile.baseUp + profile.baseDown) / MB * (1 + Math.sin(t * 0.8) * 0.35)).toFixed(1));

    cpuPoints.push({ time: ts, value: cpuVal });
    ramPoints.push({ time: ts, value: ramVal });
    netPoints.push({ time: ts, value: netVal });
    ping1Points.push({
      time: ts,
      value: profile.offline && i > pointsCount - 6 ? null : Number((16 + Math.sin(t * 0.9) * 5 + (uuid === "sim-hk-01" && i % 9 === 0 ? 75 : 0)).toFixed(1)),
    });
    ping2Points.push({
      time: ts,
      value: profile.offline && i > pointsCount - 6 ? null : Number((58 + Math.cos(t * 0.7) * 11).toFixed(1)),
    });
  }

  return {
    load: [
      { metric_key: "cpu", entity_id: uuid, unit: "%", points: cpuPoints },
      { metric_key: "ram", entity_id: uuid, unit: "%", points: ramPoints },
      { metric_key: "network", entity_id: uuid, unit: "MB/s", points: netPoints },
    ],
    ping: [
      { metric_key: "ping_latency", entity_id: uuid, unit: "ms", tags: { task_id: "1", name: "Cloudflare 1.1.1.1" }, points: ping1Points },
      { metric_key: "ping_latency", entity_id: uuid, unit: "ms", tags: { task_id: "2", name: "China Telecom CN2" }, points: ping2Points },
    ],
  };
}

export function createMockSeedEvents(): DispatchEvent[] {
  const now = Date.now();
  return [
    {
      id: "hist-1",
      timestamp: now - 1000 * 60 * 6,
      uuid: "sim-jp-osa-01",
      nodeName: "JP-OSA-EDGE (大阪)",
      countryCode: "JP",
      category: "offline",
      titleZh: "JP-OSA-EDGE (大阪) 卫星信号失联",
      titleEn: "JP-OSA-EDGE SIGNAL LOST",
      detail: "Osaka · Heartbeat timeout > 30s",
      prevStars: 0,
      nextStars: 4,
      badge: "WASTED",
      source: "history",
    },
    {
      id: "hist-2",
      timestamp: now - 1000 * 60 * 14,
      uuid: "sim-hk-01",
      nodeName: "HK-CN2-ALPHA (香港)",
      countryCode: "HK",
      category: "resource",
      titleZh: "HK-CN2-ALPHA (香港) CPU 持续过载",
      titleEn: "HK-CN2-ALPHA CPU OVERLOAD",
      detail: "CPU 94.8% · Packet loss 13.3%",
      prevStars: 1,
      nextStars: 3,
      source: "history",
    },
    {
      id: "hist-3",
      timestamp: now - 1000 * 60 * 32,
      uuid: "sim-us-dfw-01",
      nodeName: "US-DFW-DB (达拉斯)",
      countryCode: "US",
      category: "resource",
      titleZh: "US-DFW-DB (达拉斯) 内存与算力高水位",
      titleEn: "US-DFW-DB HIGH RESOURCE WATERMARK",
      detail: "CPU 85.2% · RAM 86.4%",
      prevStars: 0,
      nextStars: 2,
      source: "history",
    },
    {
      id: "hist-4",
      timestamp: now - 1000 * 60 * 58,
      uuid: "sim-us-nyc-01",
      nodeName: "US-NYC-LIBERTY (纽约核心)",
      countryCode: "US",
      category: "recovery",
      titleZh: "US-NYC-LIBERTY (纽约核心) 流量尖峰回落",
      titleEn: "US-NYC-LIBERTY LOAD NORMALIZED",
      detail: "New York · Returned to 0-star nominal state",
      prevStars: 2,
      nextStars: 0,
      badge: "MISSION PASSED",
      source: "history",
    },
  ];
}
