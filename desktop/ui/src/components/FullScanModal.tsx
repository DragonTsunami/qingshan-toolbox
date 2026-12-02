import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  CustomerServiceOutlined,
  ExclamationCircleFilled,
  FileTextOutlined,
  GlobalOutlined,
  LoadingOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { Alert, App, Button, Modal, Progress, Space, Tag } from "antd";
import { useCallback, useEffect, useState } from "react";
import { openExternalUrl } from "../api";
import {
  runOneClickFullScan,
  type FullScanProgress,
  type FullScanResult,
  type ScanItemStatus,
} from "../fullScan";
import { useI18n } from "../i18n";
import type { PageKey } from "../types";

interface FullScanModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate?: (page: PageKey) => void;
}

function statusIcon(status: ScanItemStatus) {
  if (status === "ok") return <CheckCircleFilled style={{ color: "#22c55e", fontSize: 16 }} />;
  if (status === "warn") return <ExclamationCircleFilled style={{ color: "#f59e0b", fontSize: 16 }} />;
  return <CloseCircleFilled style={{ color: "#ef4444", fontSize: 16 }} />;
}

export default function FullScanModal({ open, onClose, onNavigate }: FullScanModalProps) {
  const { message } = App.useApp();
  const { language } = useI18n();
  const isEn = language === "en-US";

  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<FullScanProgress>({ step: 0, total: 6, label: "" });
  const [result, setResult] = useState<FullScanResult | null>(null);
  const [error, setError] = useState("");

  const startScan = useCallback(async () => {
    setScanning(true);
    setError("");
    setResult(null);
    setProgress({
      step: 0,
      total: 6,
      label: isEn ? "Preparing full host scan..." : "正在准备全盘主机扫描...",
    });
    try {
      const scanResult = await runOneClickFullScan(language, (next) => setProgress(next));
      setResult(scanResult);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setScanning(false);
    }
  }, [isEn, language]);

  useEffect(() => {
    if (open) {
      void startScan();
    }
  }, [open, startScan]);

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(successMsg);
    } catch {
      message.error(isEn ? "Failed to copy to clipboard" : "复制到剪贴板失败");
    }
  };

  const percent = progress.total > 0 ? Math.round((progress.step / progress.total) * 100) : 0;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={680}
      zIndex={1300}
      destroyOnClose
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <SafetyCertificateOutlined style={{ color: "var(--accent)", fontSize: 18 }} />
          <span>{isEn ? "One-Click Full Host Scan & Export" : "一键全盘扫描与故障排查"}</span>
        </div>
      }
      footer={
        scanning
          ? [
              <Button key="close" onClick={onClose}>
                {isEn ? "Close" : "关闭"}
              </Button>,
            ]
          : [
              <Button key="rescan" icon={<ReloadOutlined />} onClick={() => void startScan()}>
                {isEn ? "Scan Again" : "重新扫描"}
              </Button>,
              result && (
                <Button
                  key="copy"
                  icon={<CopyOutlined />}
                  onClick={() =>
                    void copyText(
                      result.reportMarkdown,
                      isEn ? "Full scan report copied to clipboard" : "完整扫描报告已复制到剪贴板",
                    )
                  }
                >
                  {isEn ? "Copy Report" : "复制报告内容"}
                </Button>
              ),
              <Button key="close" type="primary" onClick={onClose}>
                {isEn ? "Done" : "完成"}
              </Button>,
            ]
      }
    >
      {scanning && (
        <div style={{ padding: "24px 8px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 500 }}>
            <LoadingOutlined style={{ color: "var(--accent)", fontSize: 18 }} />
            <span>{progress.label}</span>
          </div>
          <Progress percent={percent} status="active" strokeColor="var(--accent)" />
          <div style={{ fontSize: 12, color: "var(--muted)" }}>
            {isEn
              ? "Inspecting host resources, network adapters & cables, hardware SMART, core services, and recent error logs..."
              : "正在全面核查主机资源、网卡与网线链路、硬件健康、系统核心服务与近期错误日志，并在结束后自动导出报告文件..."}
          </div>
        </div>
      )}

      {!scanning && error && (
        <Alert
          type="error"
          showIcon
          style={{ marginTop: 12 }}
          message={isEn ? "Full scan failed" : "全盘扫描失败"}
          description={error}
        />
      )}

      {!scanning && result && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 12 }}>
          <Alert
            type={result.overallStatus === "ok" ? "success" : result.overallStatus === "warn" ? "warning" : "error"}
            showIcon
            message={
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <span>{result.headline}</span>
                <Tag color={result.softwareHealthy ? "green" : "orange"} style={{ marginRight: 0 }}>
                  {result.softwareHealthy
                    ? (isEn ? "Software Layer Healthy" : "软件层面无异常")
                    : (isEn ? "Software Attention Needed" : "软件/日志存在告警")}
                </Tag>
              </div>
            }
            description={
              <span style={{ fontSize: 12 }}>
                {isEn ? `Scanned at: ${result.scannedAt}` : `扫描完成时间：${result.scannedAt}`}
              </span>
            }
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              maxHeight: 260,
              overflowY: "auto",
              paddingRight: 2,
            }}
          >
            {result.items.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--bg-soft)",
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                <div style={{ marginTop: 2 }}>{statusIcon(item.status)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{item.title}</strong>
                    <Tag
                      bordered={false}
                      color={item.status === "ok" ? "success" : item.status === "warn" ? "warning" : "error"}
                      style={{ marginRight: 0 }}
                    >
                      {item.status === "ok"
                        ? (isEn ? "Normal" : "正常")
                        : item.status === "warn"
                        ? (isEn ? "Warning" : "警告")
                        : (isEn ? "Issue" : "异常")}
                    </Tag>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text)", marginTop: 2 }}>{item.summary}</div>
                  {item.detail && (
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 3, wordBreak: "break-all" }}>
                      {item.detail}
                    </div>
                  )}
                  {item.suggestion && (
                    <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 4 }}>
                      {isEn ? `Tip: ${item.suggestion}` : `排查建议：${item.suggestion}`}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px dashed var(--accent)",
              background: "var(--panel)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                <FileTextOutlined style={{ color: "var(--accent)" }} />
                <span>{isEn ? "Diagnostic report file exported automatically:" : "已自动导出一份主机诊断报告文件："}</span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-2)",
                  fontFamily: "var(--font-code)",
                  marginTop: 4,
                  wordBreak: "break-all",
                }}
              >
                {result.exportedPath}
              </div>
            </div>
            <Button
              size="small"
              icon={<CopyOutlined />}
              onClick={() =>
                void copyText(
                  result.exportedPath,
                  isEn ? "File path copied" : "文件路径已复制",
                )
              }
            >
              {isEn ? "Copy Path" : "复制路径"}
            </Button>
          </div>

          <Alert
            type="info"
            showIcon
            icon={<CustomerServiceOutlined />}
            message={isEn ? "Need further help? Seek online or IT ops support" : "求助提示：可前往网上求助或联系专门的运维人员"}
            description={
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 2 }}>
                <div style={{ fontSize: 12.5 }}>
                  {isEn
                    ? "If the issue persists, please attach the exported report file above when asking in online tech communities or sending it to dedicated IT operations personnel."
                    : "若仍无法自行恢复，建议携带上方已导出的诊断报告文件前往网上技术社区求助，或直接发送给专门的 IT 运维人员协助处理。"}
                </div>
                <Space wrap size="small">
                  <Button
                    size="small"
                    icon={<GlobalOutlined />}
                    onClick={() => void openExternalUrl("https://github.com/DragonTsunami/qingshan-toolbox/issues")}
                  >
                    {isEn ? "Ask Online (GitHub)" : "去网上求助 (GitHub)"}
                  </Button>
                  {onNavigate && (
                    <Button
                      size="small"
                      onClick={() => {
                        onClose();
                        onNavigate("knowledge");
                      }}
                    >
                      {isEn ? "Open Knowledge Base" : "查看故障资料库"}
                    </Button>
                  )}
                </Space>
              </div>
            }
          />
        </div>
      )}
    </Modal>
  );
}
