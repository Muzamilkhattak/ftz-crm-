"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FaLock,
  FaLockOpen,
  FaPen,
  FaTrash,
  FaWifi,
} from "react-icons/fa6";
import { Button } from "@/components/ui/button";
import type { OfficeWifiConfig } from "@/lib/office-wifi";

type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export function OfficeWifiSetup({
  config,
  currentIp,
  onSaveCurrentSlot,
  onSaveManualSlot,
  onClearSlot,
  onToggleLock,
}: {
  config: OfficeWifiConfig;
  currentIp: string;
  onSaveCurrentSlot: (slot: 1 | 2, label?: string) => Promise<ActionResult>;
  onSaveManualSlot: (
    slot: 1 | 2,
    ip: string,
    label?: string,
  ) => Promise<ActionResult>;
  onClearSlot: (slot: 1 | 2) => Promise<ActionResult>;
  onToggleLock: (enabled: boolean) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [editingSlot, setEditingSlot] = useState<1 | 2 | null>(null);
  const [manualIp, setManualIp] = useState("");
  const [manualLabel, setManualLabel] = useState("");

  function runAction(fn: () => Promise<ActionResult>, successFallback: string) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res.ok) {
          setFeedback({ kind: "error", text: res.error });
          return;
        }
        setFeedback({
          kind: "success",
          text: res.message ?? successFallback,
        });
        setEditingSlot(null);
        router.refresh();
      } catch (err) {
        setFeedback({
          kind: "error",
          text: err instanceof Error ? err.message : "Could not update Wi-Fi settings.",
        });
      }
    });
  }

  function startEdit(slot: 1 | 2) {
    const label = slot === 1 ? config.wifi1Label : config.wifi2Label;
    const ip = slot === 1 ? config.wifi1Ip : config.wifi2Ip;
    setEditingSlot(slot);
    setManualLabel(label);
    setManualIp(ip ?? currentIp);
    setFeedback(null);
  }

  const slots: Array<{ slot: 1 | 2; label: string; ip: string | null }> = [
    { slot: 1, label: config.wifi1Label, ip: config.wifi1Ip },
    { slot: 2, label: config.wifi2Label, ip: config.wifi2Ip },
  ];

  const isCurrentAllowed = Boolean(
    (config.wifi1Ip && currentIp === config.wifi1Ip) ||
      (config.wifi2Ip && currentIp === config.wifi2Ip),
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FaWifi className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Office Wi-Fi Setup (CEO Only)
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  config.enabled
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {config.enabled ? (
                  <>
                    <FaLock className="h-2.5 w-2.5" /> Lock ON
                  </>
                ) : (
                  <>
                    <FaLockOpen className="h-2.5 w-2.5" /> Lock OFF
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Current IP:{" "}
              <span className="font-mono font-semibold text-slate-800">
                {currentIp}
              </span>
              {isCurrentAllowed && (
                <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  Authorized
                </span>
              )}{" "}
              · VPN band rakh kar Office Wi-Fi se connect karein aur Save dabayein.
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          disabled={isPending}
          variant={config.enabled ? "outline" : "default"}
          onClick={() =>
            runAction(
              () => onToggleLock(!config.enabled),
              !config.enabled
                ? "Office Wi-Fi Lock ON ho gaya."
                : "Office Wi-Fi Lock OFF ho gaya.",
            )
          }
          className={
            config.enabled
              ? "h-9 rounded-xl border-slate-300 px-3.5 text-xs font-bold"
              : "h-9 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800"
          }
        >
          {config.enabled ? (
            <>
              <FaLockOpen className="mr-1.5 h-3 w-3" />
              Disable Wi-Fi Lock
            </>
          ) : (
            <>
              <FaLock className="mr-1.5 h-3 w-3" />
              Enable Wi-Fi Lock
            </>
          )}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {slots.map(({ slot, label, ip }) => {
          const isEditing = editingSlot === slot;
          return (
            <div
              key={slot}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">{label}</div>
                  <div className="mt-0.5 font-mono text-xs text-slate-600">
                    {ip ?? "Not set yet"}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => startEdit(slot)}
                    title="Edit IP / Label"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-50"
                  >
                    <FaPen className="h-3 w-3" />
                  </button>
                  {ip && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (!confirm(`Clear saved IP for ${label}?`)) return;
                        runAction(
                          () => onClearSlot(slot),
                          `${label} IP removed.`,
                        );
                      }}
                      title="Clear saved IP"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-700 disabled:opacity-50"
                    >
                      <FaTrash className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-2 border-t border-slate-200 pt-2.5">
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder={`Office Wi-Fi ${slot}`}
                    maxLength={40}
                    className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={manualIp}
                    onChange={(e) => setManualIp(e.target.value)}
                    placeholder="e.g. 203.123.45.10"
                    className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        runAction(
                          () => onSaveManualSlot(slot, manualIp, manualLabel),
                          `${manualLabel || label} saved.`,
                        )
                      }
                      className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      Save IP
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => setEditingSlot(null)}
                      className="h-8 rounded-lg px-2.5 text-xs"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() =>
                    runAction(
                      () => onSaveCurrentSlot(slot, label),
                      `Current IP (${currentIp}) saved as ${label}.`,
                    )
                  }
                  className="h-8 w-full rounded-lg bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Save Current Wi-Fi as #{slot}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
            feedback.kind === "error"
              ? "bg-red-50 text-red-700"
              : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
