import { db } from "../db";
import {
  evaluateOfficeWifiAccess,
  isValidIp,
  normalizeIp,
  type OfficeWifiAccessResult,
  type OfficeWifiConfig,
} from "../../lib/office-wifi";

const CONFIG_ID = "default";

export const DEFAULT_OFFICE_WIFI_CONFIG: OfficeWifiConfig = {
  enabled: false,
  wifi1Label: "Office Wi-Fi 1",
  wifi1Ip: null,
  wifi2Label: "Office Wi-Fi 2",
  wifi2Ip: null,
};

export async function getOfficeNetworkConfig(): Promise<OfficeWifiConfig> {
  const row = await db.officeNetworkConfig.findUnique({
    where: { id: CONFIG_ID },
  });
  if (!row) {
    return { ...DEFAULT_OFFICE_WIFI_CONFIG };
  }
  return {
    enabled: row.enabled,
    wifi1Label: row.wifi1Label,
    wifi1Ip: row.wifi1Ip,
    wifi2Label: row.wifi2Label,
    wifi2Ip: row.wifi2Ip,
  };
}

export async function checkOfficeWifiAccess(
  clientIp: string,
): Promise<OfficeWifiAccessResult> {
  const config = await getOfficeNetworkConfig();
  return evaluateOfficeWifiAccess(config, clientIp);
}

export async function saveOfficeWifiSlot({
  slot,
  ip,
  label,
  actorId,
}: {
  slot: 1 | 2;
  ip: string;
  label?: string;
  actorId: string;
}): Promise<{ ok: true; config: OfficeWifiConfig } | { ok: false; error: string }> {
  const normalized = normalizeIp(ip);
  if (!isValidIp(normalized)) {
    return {
      ok: false,
      error: `Invalid IP address "${ip || "unknown"}". Please connect to Wi-Fi and enter a valid IPv4/IPv6 address.`,
    };
  }

  const trimmedLabel = label?.trim().slice(0, 40);
  const data =
    slot === 1
      ? {
          wifi1Ip: normalized,
          ...(trimmedLabel ? { wifi1Label: trimmedLabel } : {}),
          updatedById: actorId,
        }
      : {
          wifi2Ip: normalized,
          ...(trimmedLabel ? { wifi2Label: trimmedLabel } : {}),
          updatedById: actorId,
        };

  const row = await db.officeNetworkConfig.upsert({
    where: { id: CONFIG_ID },
    create: {
      id: CONFIG_ID,
      ...DEFAULT_OFFICE_WIFI_CONFIG,
      ...data,
    },
    update: data,
  });

  return {
    ok: true,
    config: {
      enabled: row.enabled,
      wifi1Label: row.wifi1Label,
      wifi1Ip: row.wifi1Ip,
      wifi2Label: row.wifi2Label,
      wifi2Ip: row.wifi2Ip,
    },
  };
}

export async function clearOfficeWifiSlot({
  slot,
  actorId,
}: {
  slot: 1 | 2;
  actorId: string;
}): Promise<OfficeWifiConfig> {
  const existing = await getOfficeNetworkConfig();
  const nextWifi1 = slot === 1 ? null : existing.wifi1Ip;
  const nextWifi2 = slot === 2 ? null : existing.wifi2Ip;
  const nextEnabled = !nextWifi1 && !nextWifi2 ? false : existing.enabled;

  const row = await db.officeNetworkConfig.upsert({
    where: { id: CONFIG_ID },
    create: {
      id: CONFIG_ID,
      ...DEFAULT_OFFICE_WIFI_CONFIG,
      enabled: nextEnabled,
      wifi1Ip: nextWifi1,
      wifi2Ip: nextWifi2,
      updatedById: actorId,
    },
    update: {
      enabled: nextEnabled,
      ...(slot === 1 ? { wifi1Ip: null } : { wifi2Ip: null }),
      updatedById: actorId,
    },
  });

  return {
    enabled: row.enabled,
    wifi1Label: row.wifi1Label,
    wifi1Ip: row.wifi1Ip,
    wifi2Label: row.wifi2Label,
    wifi2Ip: row.wifi2Ip,
  };
}

export async function setOfficeWifiLockEnabled({
  enabled,
  actorId,
}: {
  enabled: boolean;
  actorId: string;
}): Promise<{ ok: true; config: OfficeWifiConfig } | { ok: false; error: string }> {
  const existing = await getOfficeNetworkConfig();
  if (enabled && !existing.wifi1Ip && !existing.wifi2Ip) {
    return {
      ok: false,
      error: "Pehle kam az kam Office Wi-Fi 1 ya Wi-Fi 2 ka IP save karein, phir lock ON karein.",
    };
  }

  const row = await db.officeNetworkConfig.upsert({
    where: { id: CONFIG_ID },
    create: {
      id: CONFIG_ID,
      ...DEFAULT_OFFICE_WIFI_CONFIG,
      enabled,
      updatedById: actorId,
    },
    update: {
      enabled,
      updatedById: actorId,
    },
  });

  return {
    ok: true,
    config: {
      enabled: row.enabled,
      wifi1Label: row.wifi1Label,
      wifi1Ip: row.wifi1Ip,
      wifi2Label: row.wifi2Label,
      wifi2Ip: row.wifi2Ip,
    },
  };
}
