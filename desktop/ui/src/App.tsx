import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfigProvider, App as AntApp, theme as antdTheme } from "antd";
import zhCN from "antd/locale/zh_CN";
import enUS from "antd/locale/en_US";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import PluginsPage from "./pages/Plugins";
import KnowledgePage from "./pages/Knowledge";
import OverviewPage from "./pages/Overview";
import DiagnosticsPage from "./pages/Diagnostics";
import ProcessesPage from "./pages/Processes";
import ServicesPage from "./pages/Services";
import NetworkPage from "./pages/Network";
import LogsPage from "./pages/Logs";
import CleanupPage from "./pages/Cleanup";
import StartupPage from "./pages/Startup";
import SoftwarePage from "./pages/Software";
import SettingsPage from "./pages/Settings";
import { appInfo, relaunchAsAdmin, setWindowTheme, systemSnapshot } from "./api";
import {
  I18nProvider,
  loadLanguage,
  saveLanguage,
  type Language,
  translations,
} from "./i18n";
import {
  loadRefreshInterval,
  normalizeRefreshInterval,
  saveRefreshInterval,
  type RefreshInterval,
} from "./preferences";
import type { AppInfo, PageKey, SystemSnapshot } from "./types";

const ALL_PAGES: PageKey[] = [
  "plugins",
  "knowledge",
  "overview",
  "diagnostics",
  "processes",
  "services",
  "network",
  "logs",
  "cleanup",
  "startup",
  "software",
  "settings",
];

function pageFromHash(): PageKey {
  if (typeof window === "undefined") return "overview";
  const key = window.location.hash.replace(/^#\/?/, "") as PageKey;
  return ALL_PAGES.includes(key) ? key : "overview";
}

function AppErrorBridge() {
  const { message } = AntApp.useApp();
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) message.error(detail);
    };
    window.addEventListener("opsdeck:error", handler);
    return () => window.removeEventListener("opsdeck:error", handler);
  }, [message]);
  return null;
}

function initialDark(): boolean {
  if (typeof window === "undefined") return false;
  const override = new URLSearchParams(window.location.search).get("theme");
  if (override === "dark") return true;
  if (override === "light") return false;
  const stored = localStorage.getItem("opsdeck.theme");
  if (stored) return stored === "dark";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function App() {
  const [page, setPage] = useState<PageKey>(pageFromHash);
  const [dark, setDark] = useState(initialDark);
  const [language, setLanguage] = useState<Language>(loadLanguage);
  const [refreshInterval, setRefreshInterval] = useState<RefreshInterval>(loadRefreshInterval);
  const [snapshot, setSnapshot] = useState<SystemSnapshot | null>(null);
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (window.location.hash !== `#${page}`) {
      window.history.replaceState(null, "", `#${page}`);
    }
  }, [page]);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("opsdeck.theme", dark ? "dark" : "light");
    void setWindowTheme(dark).catch(() => undefined);
  }, [dark]);

  useEffect(() => {
    saveLanguage(language);
    document.documentElement.lang = language === "en-US" ? "en" : "zh-CN";
  }, [language]);

  useEffect(() => {
    saveRefreshInterval(refreshInterval);
  }, [refreshInterval]);

  const refresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const [nextSnapshot, nextInfo] = await Promise.all([systemSnapshot(), appInfo()]);
      setSnapshot(nextSnapshot);
      setInfo(nextInfo);
    } catch (error) {
      console.error("刷新失败", error);
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, refreshInterval * 1000);
    return () => window.clearInterval(timer);
  }, [refresh, refreshInterval]);

  const elevate = useCallback(async () => {
    try {
      await relaunchAsAdmin();
    } catch (error) {
      window.dispatchEvent(new CustomEvent("opsdeck:error", { detail: String(error) }));
    }
  }, []);

  const pageMeta = useMemo(() => {
    const dict = translations[language] || translations["zh-CN"];
    return {
      plugins: {
        title: dict["page.plugins.title"] ?? "插件",
        subtitle: dict["page.plugins.subtitle"] ?? "声明式扩展工作台能力",
      },
      knowledge: {
        title: dict["page.knowledge.title"] ?? "资料库",
        subtitle: dict["page.knowledge.subtitle"] ?? "运维日常高频故障排查链与权威解决方案",
      },
      overview: {
        title: dict["page.overview.title"] ?? "概览",
        subtitle: dict["page.overview.subtitle"] ?? "本机健康状态与关键指标",
      },
      diagnostics: {
        title: dict["page.diagnostics.title"] ?? "健康诊断",
        subtitle: dict["page.diagnostics.subtitle"] ?? "电池、磁盘、显卡与快速修复",
      },
      processes: {
        title: dict["page.processes.title"] ?? "进程管理",
        subtitle: dict["page.processes.subtitle"] ?? "查看资源占用并安全地结束进程",
      },
      services: {
        title: dict["page.services.title"] ?? "服务管理",
        subtitle: dict["page.services.subtitle"] ?? "控制系统服务的启动、停止与重启",
      },
      network: {
        title: dict["page.network.title"] ?? "网络诊断",
        subtitle: dict["page.network.subtitle"] ?? "接口、端口连通性与 DNS 解析",
      },
      logs: {
        title: dict["page.logs.title"] ?? "日志中心",
        subtitle: dict["page.logs.subtitle"] ?? "最近 3 天事件日志的检索、详情与清理",
      },
      cleanup: {
        title: dict["page.cleanup.title"] ?? "磁盘清理",
        subtitle: dict["page.cleanup.subtitle"] ?? "扫描并释放可安全删除的临时文件",
      },
      startup: {
        title: dict["page.startup.title"] ?? "启动项",
        subtitle: dict["page.startup.subtitle"] ?? "管理开机启动项与计划任务",
      },
      software: {
        title: dict["page.software.title"] ?? "软件清单",
        subtitle: dict["page.software.subtitle"] ?? "已安装程序、版本与安装信息",
      },
      settings: {
        title: dict["page.settings.title"] ?? "设置",
        subtitle: dict["page.settings.subtitle"] ?? "应用信息、权限与后续能力",
      },
    } satisfies Record<PageKey, { title: string; subtitle: string }>;
  }, [language]);

  const pageContent = useMemo(() => {
    switch (page) {
      case "plugins":
        return <PluginsPage />;
      case "knowledge":
        return <KnowledgePage />;
      case "diagnostics":
        return <DiagnosticsPage snapshot={snapshot} />;
      case "processes":
        return <ProcessesPage refreshInterval={refreshInterval} />;
      case "services":
        return <ServicesPage elevated={snapshot?.isElevated ?? false} />;
      case "network":
        return <NetworkPage />;
      case "logs":
        return (
          <LogsPage
            elevated={snapshot?.isElevated ?? false}
            onElevate={elevate}
          />
        );
      case "cleanup":
        return (
          <CleanupPage
            elevated={snapshot?.isElevated ?? false}
            onElevate={elevate}
          />
        );
      case "startup":
        return <StartupPage />;
      case "software":
        return <SoftwarePage />;
      case "settings":
        return (
          <SettingsPage
            info={info}
            snapshot={snapshot}
            dark={dark}
            language={language}
            onLanguageChange={setLanguage}
            onToggleTheme={() => setDark((value) => !value)}
            onElevate={elevate}
          />
        );
      case "overview":
      default:
        return (
          <OverviewPage
            snapshot={snapshot}
            onNavigate={setPage}
            onRefresh={refresh}
            refreshing={refreshing}
          />
        );
    }
  }, [page, snapshot, info, dark, language, refreshing, refresh, refreshInterval]);

  const ink = dark ? "#f9fafb" : "#0f1115";
  const onInk = dark ? "#353638" : "#ffffff";
  const accent = dark ? "#7aaaff" : "#4176e6";
  const border = dark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.10)";

  return (
    <ConfigProvider
      locale={language === "en-US" ? enUS : zhCN}
      theme={{
        algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: accent,
          colorInfo: accent,
          colorLink: accent,
          colorSuccess: "#22c55e",
          colorWarning: "#f59e0b",
          colorError: dark ? "#f25a5a" : "#ec1313",
          colorBgBase: dark ? "#151517" : "#ffffff",
          colorBgContainer: dark ? "#232324" : "#ffffff",
          colorBgElevated: dark ? "#2c2c2e" : "#ffffff",
          colorBgLayout: dark ? "#151517" : "#ffffff",
          colorBorder: border,
          colorBorderSecondary: dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)",
          colorText: dark ? "#f9fafb" : "#0f1115",
          colorTextSecondary: dark ? "#cfd3d6" : "#61666b",
          colorTextTertiary: dark ? "#adb2b8" : "#81858c",
          colorTextQuaternary: dark ? "#81858c" : "#adb2b8",
          colorTextLightSolid: onInk,
          colorFillSecondary: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)",
          colorFillTertiary: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
          borderRadius: 10,
          borderRadiusLG: 16,
          borderRadiusSM: 8,
          controlHeight: 36,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif',
          boxShadow: "0 1px 2px rgba(16,24,40,0.04)",
          boxShadowSecondary: "0 8px 24px rgba(16,24,40,0.08)",
        },
        components: {
          Button: {
            colorPrimary: ink,
            colorPrimaryHover: dark ? "#ebeef2" : "#292929",
            colorPrimaryActive: dark ? "#cfd3d6" : "#000000",
            primaryColor: onInk,
            defaultBg: dark ? "#232324" : "#f5f6f7",
            defaultBorderColor: "transparent",
            defaultColor: dark ? "#f9fafb" : "#0f1115",
            defaultHoverBg: dark ? "#2c2c2e" : "#ebeef2",
            defaultHoverBorderColor: "transparent",
            defaultHoverColor: dark ? "#f9fafb" : "#0f1115",
            fontWeight: 500,
            primaryShadow: "none",
            defaultShadow: "none",
            dangerShadow: "none",
          },
          Table: {
            headerBg: dark ? "#1b1b1c" : "#f9fafb",
            headerColor: dark ? "#adb2b8" : "#81858c",
            headerSplitColor: "transparent",
            rowHoverBg: dark ? "#2c2c2e" : "#f9fafb",
            borderColor: dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)",
            cellPaddingBlock: 11,
          },
          Input: {
            colorBgContainer: dark ? "#232324" : "#f5f6f7",
            activeBorderColor: accent,
            hoverBorderColor: dark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)",
            activeShadow: `0 0 0 3px ${accent}1f`,
          },
          Segmented: {
            trackBg: dark ? "#1b1b1c" : "#f5f6f7",
            itemSelectedBg: dark ? "#353638" : "#ffffff",
            itemColor: dark ? "#adb2b8" : "#61666b",
            itemSelectedColor: dark ? "#f9fafb" : "#0f1115",
            itemHoverColor: dark ? "#f9fafb" : "#0f1115",
            trackPadding: 2,
          },
          Tag: {
            defaultBg: dark ? "#2c2c2e" : "#f5f6f7",
            defaultColor: dark ? "#cfd3d6" : "#61666b",
          },
          Modal: {
            contentBg: dark ? "#232324" : "#ffffff",
            headerBg: dark ? "#232324" : "#ffffff",
          },
          Tooltip: {
            colorBgSpotlight: dark ? "#f9fafb" : "#0f1115",
            colorTextLightSolid: dark ? "#151517" : "#ffffff",
          },
        },
      }}
    >
      <I18nProvider language={language} onLanguageChange={setLanguage}>
        <AntApp>
          <AppErrorBridge />
          <div className="app-shell">
            <Sidebar
              page={page}
              onNavigate={setPage}
              snapshot={snapshot}
              info={info}
              onElevate={elevate}
            />
            <div className="app-main">
              {page !== "plugins" && (
                <TopBar
                  title={pageMeta[page].title}
                  subtitle={pageMeta[page].subtitle}
                  snapshot={snapshot}
                  refreshing={refreshing}
                  refreshInterval={refreshInterval}
                  onRefreshIntervalChange={(seconds) =>
                    setRefreshInterval(normalizeRefreshInterval(seconds))
                  }
                  onRefresh={refresh}
                />
              )}
              <main className="app-content">{pageContent}</main>
            </div>
          </div>
        </AntApp>
      </I18nProvider>
    </ConfigProvider>
  );
}

export default App;
