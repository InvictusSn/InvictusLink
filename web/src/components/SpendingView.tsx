import { useEffect, useState, type FormEvent } from "react";
import { DollarSign, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { ApiError, bridgeApi, type CostDashboard, type DailyDigest } from "../api/bridgeClient";

interface SpendingViewProps {
  token: string;
  digest: DailyDigest | null;
  costs: CostDashboard | null;
  onRefresh: () => Promise<void>;
}

function fmtUsd(val: number): string {
  return `$${val.toFixed(val >= 1 ? 2 : 4)}`;
}

export function SpendingView({ token, digest, costs, onRefresh }: SpendingViewProps) {
  const [monthlyInput, setMonthlyInput] = useState("");
  const [dailyInput, setDailyInput] = useState("");
  const [savingLimits, setSavingLimits] = useState(false);

  useEffect(() => {
    setMonthlyInput(costs?.monthlyLimitUsd != null ? String(costs.monthlyLimitUsd) : "");
    setDailyInput(costs?.dailyLimitUsd != null ? String(costs.dailyLimitUsd) : "");
  }, [costs?.monthlyLimitUsd, costs?.dailyLimitUsd]);

  const handleSaveLimits = async (e: FormEvent) => {
    e.preventDefault();
    const monthly = monthlyInput.trim() ? Number(monthlyInput) : null;
    const daily = dailyInput.trim() ? Number(dailyInput) : null;
    if ((monthly !== null && (Number.isNaN(monthly) || monthly < 0)) || (daily !== null && (Number.isNaN(daily) || daily < 0))) {
      toast.error("Please enter valid non-negative dollar amounts.");
      return;
    }
    setSavingLimits(true);
    try {
      await bridgeApi.setCostLimits(token, monthly, daily);
      await onRefresh();
      toast.success("Spending limits updated");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update spending limits");
    } finally {
      setSavingLimits(false);
    }
  };

  const monthPct =
    costs && costs.monthlyLimitUsd && costs.monthlyLimitUsd > 0
      ? Math.min(100, Math.round((costs.monthUsd / costs.monthlyLimitUsd) * 100))
      : null;
  const dailyPct =
    costs && costs.dailyLimitUsd && costs.dailyLimitUsd > 0
      ? Math.min(100, Math.round((costs.todayUsd / costs.dailyLimitUsd) * 100))
      : null;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground m-0">
              Spending &amp; Daily Digest
            </h2>
            <p className="text-xs text-secondary-foreground mt-0.5 m-0">
              Track API spend, prompt cache &amp; local savings, and daily run health.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-subtle)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 hover:border-[var(--iv-border-strong)] cursor-pointer"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
              Today&apos;s Runs
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1 m-0">
              {digest ? digest.totalRuns : "—"}
            </p>
            <p className="text-xs text-success mt-1 m-0 tabular-nums">
              {digest ? `${digest.successRate}% success · ${digest.timeSavedMinutes}m saved` : "Loading…"}
            </p>
          </div>

          <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
              Today&apos;s Spend
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1 m-0">
              {costs ? fmtUsd(costs.todayUsd) : "—"}
            </p>
            {dailyPct !== null && (
              <div className="mt-2 h-1.5 rounded-full bg-elevated overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            )}
          </div>

          <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
              {costs?.monthLabel || "This Month"}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-foreground mt-1 m-0">
              {costs ? fmtUsd(costs.monthUsd) : "—"}
            </p>
            {monthPct !== null && (
              <div className="mt-2 h-1.5 rounded-full bg-elevated overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${monthPct}%` }}
                />
              </div>
            )}
          </div>

          <div className="rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
              Local &amp; Cache Savings
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-success mt-1 m-0">
              {costs
                ? fmtUsd((costs.estimatedSavingsUsd ?? 0) + (costs.cacheSavingsUsd ?? 0))
                : "—"}
            </p>
            <p className="text-xs text-secondary-foreground mt-1 m-0 tabular-nums">
              {costs ? `${costs.localRuns} zero-cost local runs` : "—"}
            </p>
          </div>
        </div>

        {/* Spending Alert Banner if present */}
        {costs?.alert && (
          <div
            className="rounded-[var(--iv-radius-card)] p-3.5 border text-xs font-medium"
            style={{
              background: "var(--iv-warning-soft)",
              borderColor: "var(--iv-warning-soft-border)",
              color: "var(--iv-status-warning)",
            }}
          >
            {costs.alert.message}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Provider Breakdown */}
          <div className="lg:col-span-8 rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={15} className="text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                Breakdown by Provider
              </h3>
            </div>
            {!costs || costs.byProvider.length === 0 ? (
              <p className="text-xs text-secondary-foreground m-0 py-4">
                No metered provider runs recorded for this month yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--iv-border-subtle)] text-muted-foreground">
                      <th className="py-2 text-left font-semibold">Provider</th>
                      <th className="py-2 text-right font-semibold">Runs</th>
                      <th className="py-2 text-right font-semibold">Tokens</th>
                      <th className="py-2 text-right font-semibold">Spend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {costs.byProvider.map((row) => (
                      <tr
                        key={row.label}
                        className="border-b border-[var(--iv-border-subtle)] last:border-b-0"
                      >
                        <td className="py-2.5 font-medium text-foreground">
                          {row.label}
                          {row.isLocal && (
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-elevated text-success">
                              Local $0
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-secondary-foreground">
                          {row.runs}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-secondary-foreground">
                          {(row.promptTokens + row.completionTokens).toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-foreground">
                          {fmtUsd(row.costUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Budget Limits Form */}
          <form
            onSubmit={(e) => void handleSaveLimits(e)}
            className="lg:col-span-4 rounded-[var(--iv-radius-card)] bg-card border border-[var(--iv-border-subtle)] p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <DollarSign size={15} className="text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground m-0">
                Budget Guardrails
              </h3>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="monthly-limit-usd"
                className="block text-xs text-secondary-foreground"
              >
                Monthly Limit (USD, blank = none)
              </label>
              <input
                id="monthly-limit-usd"
                type="number"
                min="0"
                step="0.5"
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                placeholder="e.g. 25"
                className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="daily-limit-usd" className="block text-xs text-secondary-foreground">
                Daily Limit (USD, blank = none)
              </label>
              <input
                id="daily-limit-usd"
                type="number"
                min="0"
                step="0.25"
                value={dailyInput}
                onChange={(e) => setDailyInput(e.target.value)}
                placeholder="e.g. 5"
                className="w-full h-9 px-3 rounded-[var(--iv-radius-control)] bg-elevated border border-[var(--iv-border-strong)] text-xs font-mono text-foreground"
              />
            </div>
            <button
              type="submit"
              disabled={savingLimits}
              className="w-full h-9 rounded-[var(--iv-radius-control)] bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles size={13} />
              {savingLimits ? "Saving…" : "Save Limits"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
