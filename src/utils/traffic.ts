import { t } from "@/i18n";
// 与后端 computeUsedByType 保持一致，空或未知类型按 max 处理。
export interface TrafficDisplay {
  fraction: number;
  color: string;
  remainingLabel: string;
  /** 距下次流量重置的天数文案（空串=不显示）。 */
  resetDaysLabel: string;
  usedValue: string;
  usedUnit: string;
  usedLabel: string;
  limitLabel: string;
  detail: string;
  typeLabel: string;
}

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * 按节点的 `traffic_limit_type` 从累计上/下行总量算出已用流量。默认(空/未知)为 "max",与后端一致。
 */
export function computeTrafficUsed(
  type: string | null | undefined,
  up: number,
  down: number,
): number {
  const safeUp = nonNegative(up);
  const safeDown = nonNegative(down);
  switch ((type ?? "").trim().toLowerCase()) {
    case "up":
      return safeUp;
    case "down":
      return safeDown;
    case "sum":
      return safeUp + safeDown;
    case "min":
      return Math.min(safeUp, safeDown);
    case "max":
    default:
      return Math.max(safeUp, safeDown);
  }
}

interface TrafficUsage {
  used: number;
  limit: number;
  unlimited: boolean;
  remaining: number;
  fraction: number;
}

// 首页卡片与实例详情共用同一归约口径。
export function resolveTrafficUsage(
  type: string | null | undefined,
  up: number,
  down: number,
  limit: number,
): TrafficUsage {
  const used = computeTrafficUsed(type, up, down);
  const unlimited = !(limit > 0);
  const remaining = unlimited ? 0 : Math.max(0, limit - used);
  const fraction = unlimited ? 0 : Math.max(0, Math.min(1, used / limit));
  return { used, limit, unlimited, remaining, fraction };
}

/**
 * 距下次流量重置的天数：resetDay 为每月重置日（1~31），按 UTC+08 日期计算，
 * 与探针 Agent 的计费周期口径一致；31 日在短月钳制到当月最后一日。
 * resetDay 为 0（不重置）/缺失/非法时返回空串（不显示）。
 */
export function getResetDaysLeft(resetDay: unknown, nowTs = Date.now()): number | null {
  const rd = Number(resetDay);
  if (!Number.isInteger(rd) || rd < 1 || rd > 31) return null;
  const ts = Number(nowTs);
  if (!Number.isFinite(ts) || ts <= 0) return null;
  const now = new Date(ts + 8 * 3600 * 1000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const day = now.getUTCDate();
  const clampDay = (yy: number, mm: number) =>
    Math.min(rd, new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate());
  let target = Date.UTC(y, m, clampDay(y, m));
  if (target <= Date.UTC(y, m, day)) {
    target = Date.UTC(y, m + 1, clampDay(y, m + 1));
  }
  const todayStart = Date.UTC(y, m, day);
  const days = Math.round((target - todayStart) / (1000 * 3600 * 24));
  return days > 0 ? days : null;
}

export function trafficTypeLabel(type: string | null | undefined): string {
  switch ((type ?? "").trim().toLowerCase()) {
    case "up":
      return t("仅上行");
    case "down":
      return t("仅下行");
    case "sum":
      return t("上行+下行");
    case "min":
      return t("上下取小");
    case "max":
    default:
      return t("上下取大");
  }
}
