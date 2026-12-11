export type AppLang = "zh-CN" | "en";

export function detectInitialLang(): AppLang {
  try {
    const raw = localStorage.getItem("language");
    if (raw) {
      let cleaned = raw;
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed === "string") cleaned = parsed;
      } catch {
        // plain string
      }
      if (cleaned.toLowerCase().startsWith("en")) return "en";
      if (cleaned.toLowerCase().startsWith("zh")) return "zh-CN";
    }
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("en")) {
    return "en";
  }
  return "zh-CN";
}

export function persistLang(lang: AppLang): void {
  try {
    localStorage.setItem("language", lang);
  } catch {
    // ignore
  }
}

export const COPY = {
  "zh-CN": {
    themeName: "自由城",
    themeSub: "LIBERTY CITY OPS",
    navOverview: "CEO 办公室",
    navOrbital: "天基炮探针",
    navWanted: "通缉事件",
    liveUplink: "实时链路",
    simMode: "仿真演示",
    online: "在线",
    offline: "失联",
    all: "全部",
    searchNode: "搜索节点 / 城市 / 分组...",
    throughput: "全网吞吐",
    nodesOnline: "在线单位",
    wantedLevel: "通缉等级",
    adminPanel: "管理后台",
    soundOn: "音效开",
    soundOff: "静音",
    // CEO Overview
    ceoTitle: "SECUROSERV 资产总览",
    ceoSubtitle: "自由城高层行政终端 · 实时全球算力与带宽盘点",
    kpiCompute: "算力资产池",
    kpiMemory: "内存与存储池",
    kpiBandwidth: "全网实时吞吐",
    kpiBilling: "月度运维估值",
    kpiLatency: "全网平均在线率",
    fleetTitle: "全球部署编队",
    fleetSub: "点击任意单位启动轨道拉升并锁定至天基炮控制台",
    lockOnBtn: "天基炮锁定",
    cores: "核",
    expiringSoon: "台临期",
    noNodes: "当前筛选条件下无可见节点",
    // Orbital Cannon
    modeSurveillance: "1 · 监视模式",
    modeManual: "2 · 手动瞄准",
    modeAuto: "3 · 自动瞄准",
    opticsSatellite: "卫星",
    opticsThermal: "热成像",
    opticsLink: "链路",
    targetsTitle: "目标名单",
    countryOnly: "仅国家级",
    locationUnknown: "位置未知",
    orbitalScan: "轨道深度扫描",
    scanning: "充能测绘中...",
    scanComplete: "遥测数据已同步",
    targetLocked: "已锁定目标",
    targetAcquired: "磁吸锁定就绪",
    noTarget: "未锁定目标",
    releaseLock: "解除锁定",
    telemetryTitle: "目标遥测情报",
    tabLoad: "系统负载",
    tabPing: "延迟与丢包",
    tabSpecs: "硬件与契约",
    pickCoordsHint: "Alt+点击地图可复制精确经纬度",
    copiedCoords: "已复制经纬度",
    // Wanted Events
    wantedTitle: "LSPD 通缉调度中心",
    wantedSub: "实时状态监测与历史异常回溯引擎",
    activeWarrants: "在逃通缉档案",
    dispatchFeed: "警务调度时间线",
    classifiedLogs: "LSPD 机密审计",
    allClearTitle: "全城安宁 · 0 星良民状态",
    allClearDesc: "所有受控服务器运行平稳，未检测到离线、过载或高丢包通缉。",
    filterAll: "全部事件",
    filterOffline: "节点失联",
    filterResource: "资源过载",
    filterNetwork: "网络丢包",
    filterRecovery: "威胁解除",
    trackOrbital: "天基炮追踪",
    // Private Site
    authTitle: "SECUROSERV 安全终端",
    authSubtitle: "该站点已开启私有访问保护，请验证身份以接管控制台",
    username: "特工账号",
    password: "访问密钥",
    twoFactor: "2FA 动态验证码",
    signIn: "接入终端",
    signInOAuth: "使用 OAuth 验证接入",
    // Keybinds
    kbMove: "推镜/缩放",
    kbMode: "切换模式",
    kbOptics: "光学滤镜",
    kbScan: "深度扫描",
    kbCycle: "切换目标",
    kbRelease: "脱锁",
  },
  en: {
    themeName: "Liberty City",
    themeSub: "LIBERTY CITY OPS",
    navOverview: "CEO OFFICE",
    navOrbital: "ORBITAL CANNON",
    navWanted: "WANTED EVENTS",
    liveUplink: "LIVE UPLINK",
    simMode: "SIMULATOR",
    online: "ONLINE",
    offline: "OFFLINE",
    all: "ALL",
    searchNode: "Search node / city / group...",
    throughput: "THROUGHPUT",
    nodesOnline: "UNITS ONLINE",
    wantedLevel: "WANTED",
    adminPanel: "ADMIN",
    soundOn: "SFX ON",
    soundOff: "MUTED",
    // CEO Overview
    ceoTitle: "SECUROSERV ASSET OVERVIEW",
    ceoSubtitle: "Liberty City Executive Terminal · Global Infrastructure Telemetry",
    kpiCompute: "COMPUTE POOL",
    kpiMemory: "MEMORY & STORAGE",
    kpiBandwidth: "LIVE THROUGHPUT",
    kpiBilling: "MONTHLY OPEX",
    kpiLatency: "FLEET AVAILABILITY",
    fleetTitle: "DEPLOYED ASSETS",
    fleetSub: "Select any unit to initiate Orbital Zoom lock-on",
    lockOnBtn: "ORBITAL LOCK",
    cores: "CORES",
    expiringSoon: "EXPIRING",
    noNodes: "No visible nodes match current filter",
    // Orbital Cannon
    modeSurveillance: "1 · SURVEILLANCE",
    modeManual: "2 · MANUAL AIM",
    modeAuto: "3 · AUTO-TARGET",
    opticsSatellite: "SATELLITE",
    opticsThermal: "THERMAL",
    opticsLink: "NET LINK",
    targetsTitle: "TARGET LIST",
    countryOnly: "Country only",
    locationUnknown: "Location unknown",
    orbitalScan: "ORBITAL SCAN",
    scanning: "CHARGING SCAN...",
    scanComplete: "TELEMETRY SYNCED",
    targetLocked: "TARGET LOCKED",
    targetAcquired: "TARGET ACQUIRED",
    noTarget: "NO LOCK",
    releaseLock: "RELEASE",
    telemetryTitle: "TARGET TELEMETRY",
    tabLoad: "SYSTEM LOAD",
    tabPing: "PING & LOSS",
    tabSpecs: "SPECS & CONTRACT",
    pickCoordsHint: "Alt+Click map to copy exact coordinates",
    copiedCoords: "COORDINATES COPIED",
    // Wanted Events
    wantedTitle: "LSPD DISPATCH CENTER",
    wantedSub: "Real-Time Threat Assessment & Historical Anomaly Engine",
    activeWarrants: "ACTIVE WARRANTS",
    dispatchFeed: "DISPATCH TIMELINE",
    classifiedLogs: "LSPD CLASSIFIED",
    allClearTitle: "ALL CLEAR · 0-STAR STATUS",
    allClearDesc: "All monitored nodes operating within nominal parameters. Zero active warrants.",
    filterAll: "ALL",
    filterOffline: "OFFLINE",
    filterResource: "OVERLOAD",
    filterNetwork: "NETWORK",
    filterRecovery: "CLEARED",
    trackOrbital: "ORBITAL TRACK",
    // Private Site
    authTitle: "SECUROSERV TERMINAL",
    authSubtitle: "Private site protection enabled. Authenticate to access command HUD.",
    username: "AGENT ID",
    password: "ACCESS KEY",
    twoFactor: "2FA CODE",
    signIn: "AUTHENTICATE",
    signInOAuth: "AUTHENTICATE VIA OAUTH",
    // Keybinds
    kbMove: "PAN / ZOOM",
    kbMode: "MODE",
    kbOptics: "OPTICS",
    kbScan: "ORBITAL SCAN",
    kbCycle: "CYCLE TARGET",
    kbRelease: "RELEASE",
  },
} as const;
