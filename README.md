<div align="center">

# 自由城 · Liberty City

**GTA V / SecuroServ 风格 [Komari Monitor](https://github.com/komari-monitor/komari) 探针主题 · by sanqixy**

[![Version](https://img.shields.io/badge/version-1.2.1-5d96cc?style=flat-square)](https://github.com/sanqixy-sudo/komari-theme-liberty-city/releases)
[![Komari Theme](https://img.shields.io/badge/Komari-Theme-c8a96e?style=flat-square)](https://github.com/komari-monitor/komari)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![License](https://img.shields.io/badge/license-MIT-white?style=flat-square)](LICENSE)

融合 **GTA V 暂停菜单 / SecuroServ CEO 办公室终端** 美学与高密度服务器监控体验。  
提供 **GTA 夜色** 与 **Atlas 浅色** 两套可即时切换的完整视觉，内置电影级双幕开场加载、全球态势雷达、天基炮轨道探针与 LSPD 事件调度系统。

[下载最新版 ZIP](https://github.com/sanqixy-sudo/komari-theme-liberty-city/releases/latest) · [界面预览](#-界面预览) · [快速安装](#-快速安装) · [主题配置](#-主题设置项)

</div>

---

## 📸 界面预览

### GTA 夜色 · SecuroServ CEO 终端（默认）
0px 锋利直角、GTA V 暂停菜单纯白反白高亮、自由城高楼窗景沉浸底、5 段刻度属性槽与双栏态势大屏。

![GTA 夜色首屏](docs/screenshots/gta-overview.png)

### GTA V 电影级开场加载画面
宽银幕双幕 2.5D 视差切换（自由城夜景 ↔ 高空卫星侦察）、5 颗通缉星逐颗点亮、双栏实时节点简报卡与右下角经典旋转加载弧。

![GTA V 开场加载画面](docs/screenshots/gta-loading.png)

### 更多视图对比

| Atlas 浅色模式（全页联动） | 天基炮轨道探针（`/orbital`） |
| :---: | :---: |
| ![Atlas 浅色模式](docs/screenshots/atlas-overview.png) | ![天基炮轨道探针](docs/screenshots/orbital-cannon.png) |

<details>
<summary>📱 展开查看 390px 移动端适配实拍</summary>

<p align="center">
  <img src="docs/screenshots/mobile-gta.png" alt="移动端适配" width="360" />
</p>

</details>

---

## ✨ 核心特性

- **双视觉即时切换（全页联动）**
  - **GTA 夜色**：0px 锐利直角、暂停菜单纯白反白 + 钢蓝顶条、SecuroServ 香槟金点缀、自由城办公室落地窗夜景沉浸底，以及 GTA V 标志性 5 段刻度属性槽。
  - **Atlas 浅色**：冷灰宣纸底 + 纯白柔和圆角悬浮卡，顶栏与页脚全页联动浅色模式，访客切换自动保存到当前浏览器 `localStorage`。
- **GTA V 电影级开场加载**
  - 宽银幕双幕视差推镜，5 颗纯白通缉星随进度点亮，100% 俯冲曝光切入主终端；每个会话仅播一次，数据就绪后按 `SPACE / ESC` 或点击画面可随时秒跳。
- **双栏态势大屏 + 高密度资产卡片**
  - 桌面端采用「左 65% 满幅点阵全球雷达地图 + 右 35% 2×3 资产矩阵」构图，首屏直接完整露出首排服务器卡片。
  - 「全部」视图平铺 **A–Z 自然排序**，不再按小分组拆行留白；同时支持按分组、状态（在线/离线/高负载/临期）与关键词实时筛选。
  - 卡片完整展示 CPU / 内存 / 硬盘 / 流量、实时上下行速率与累计流量、到期天数与多币种折算余值、TCP/UDP/进程数以及近 4 小时线路延迟与丢包色条。
- **精准地理定位（开箱即用）**
  - 默认开启节点公网 IP 城市定位，使用 `localStorage` 持久化缓存 30 天，多定位源自动容灾；支持自定义 JSON 精准坐标及 `loc:lat,lng` 标签，离线内置高频 VPS 机房与城市词库。
- **天基炮轨道探针 (`/orbital`)**
  - 暗色真实卫星地图、三种瞄准模式（监视 / 手动 / 自动锁定）、三套光学滤镜（卫星 / 热成像 / 真实节点间链路）、同位置节点聚合与移动端可收起抽屉。按住 `Alt` 点击地图任意位置可复制经纬度。
- **LSPD 事件记录页 (`/wanted`)**
  - 0~5 星通缉体系，实时追踪离线、高负载与临期异常档案、调度时间线及管理员审计日志，支持一键轨道锁定目标节点。
- **全站品牌名自适应**
  - 浏览器标签页、顶栏导航、首页大标题、开场加载画面、私密登录页与页脚默认显示你的 Komari 站名，并自动提取品牌徽标缩写；也可在后台一键自定义名称覆盖全站。

---

## 🚀 快速安装

### 方式一：直接下载预构建安装包（推荐）

1. 前往 [Releases 页面](https://github.com/sanqixy-sudo/komari-theme-liberty-city/releases/latest) 下载 `LibertyCity-v1.2.1.zip`。
2. 登录你的 Komari 管理后台，进入 **主题管理** → 上传并启用该 ZIP 包。
3. 进入 **自由城主题设置** 按需微调自定义显示名称、默认视觉方案、办公室背景图、氛围滤镜或自定义节点坐标。

### 方式二：从源码构建

```bash
git clone https://github.com/sanqixy-sudo/komari-theme-liberty-city.git
cd komari-theme-liberty-city
npm install
npm run package
```

构建完成后，安装包生成在 `release/LibertyCity-v1.2.1.zip`，可使用校验脚本检查完整性：

```bash
node scripts/verify-release.mjs
```

---

## ⚙️ 主题设置项

| 配置项 | 键名 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| 自定义显示名称 | `org_name` | 留空（显示站名） | 同步替换浏览器标签页、顶栏、首页大标题、开场加载与页脚 |
| 首页默认视觉方案 | `fleet_style` | `gta` | `gta`（GTA 夜色）或 `atlas`（Atlas 浅色） |
| 自定义办公室背景 URL | `ceo_bg_url` | 内置自由城夜景 | 支持替换为任意自定义背景图 URL |
| 办公室氛围滤镜 | `ceo_atmosphere` | `night` | `night`（深夜冷调）/ `gold`（落日暖金）/ `rain`（霓虹细雨） |
| 启用节点 IP 城市定位 | `ip_geolocation_enabled` | `true` | 默认开启并持久缓存到本地；如需关闭可在此切换 |
| 自定义节点精准坐标 | `custom_coordinates` | 留空 | JSON 映射节点 UUID/名称到 `[纬度, 经度]` 或城市名 |
| 默认光学滤镜 | `orbital_default_optics` | `satellite` | `satellite`（卫星）/ `thermal`（热成像）/ `link`（节点链路） |
| 战术合成音效 | `enable_sound` | `false` | Web Audio 合成菜单与轨道扫描音效 |
| 减弱闪烁与动态 | `reduce_flashing` | `false` | 关闭警灯频闪、推镜缩放与扫描震动 |

---

## 🛠️ 本地直连开发调试

复制 `.env.example` 为 `.env.local` 并填入你的 Komari 服务地址：

```env
VITE_API_TARGET=https://your-komari-domain.com
```

启动本地开发服务器：

```bash
npm run dev
```

> 不配置 `VITE_API_TARGET` 时，本地开发会自动启用 14 台多城市仿真节点，方便离线预览与界面调试。

---

## 📄 开源许可与致谢

- 本项目基于 [MIT License](LICENSE) 开源。
- 地理区域坐标与部分城市译名参考自 [MagnetOscar/Atlas](https://github.com/MagnetOscar/Atlas)，随包保留其 [MIT 许可文件](public/licenses/atlas-MIT.txt)。
