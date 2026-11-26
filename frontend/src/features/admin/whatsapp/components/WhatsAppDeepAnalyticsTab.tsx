import React, { useCallback, useEffect, useState } from 'react';
import {
  whatsappApi,
  WabaHealthResponse,
  DeepWhatsappAnalyticsResponse
} from '../../../../services/admin/whatsappApi';
import { Program } from '../../../../types/event';
import {
  BarChart3Icon,
  RefreshCwIcon,
  ShieldCheckIcon,
  ClockIcon,
  AlertTriangleIcon,
  TrendingUpIcon,
  ZapIcon
} from '../../../../components/Icons';
import toast from 'react-hot-toast';

interface WhatsAppDeepAnalyticsTabProps {
  events: Program[];
  initialEventId?: string;
}

const formatSlaDuration = (secs: number | null) => {
  if (secs === null || secs === undefined) return '—';
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const remS = secs % 60;
  if (mins < 60) return `${mins}m ${remS}s`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  return `${hrs}h ${remM}m`;
};

const qualityColor = (rating: string) => {
  const q = String(rating || '').toUpperCase();
  if (q === 'GREEN') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (q === 'YELLOW') return 'bg-amber-100 text-amber-800 border-amber-200';
  if (q === 'RED') return 'bg-rose-100 text-rose-800 border-rose-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

export const WhatsAppDeepAnalyticsTab: React.FC<WhatsAppDeepAnalyticsTabProps> = ({
  events,
  initialEventId = 'all'
}) => {
  const [days, setDays] = useState<number>(30);
  const [eventId, setEventId] = useState<string>(initialEventId || 'all');
  const [loading, setLoading] = useState(true);
  const [wabaHealth, setWabaHealth] = useState<WabaHealthResponse | null>(null);
  const [analytics, setAnalytics] = useState<DeepWhatsappAnalyticsResponse | null>(null);

  const fetchAll = useCallback(async (forceHealth = false) => {
    setLoading(true);
    try {
      const [healthRes, deepRes] = await Promise.all([
        whatsappApi.getWabaHealth(forceHealth),
        whatsappApi.getDeepAnalytics({ days, eventId })
      ]);
      setWabaHealth(healthRes);
      setAnalytics(deepRes);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load deep WhatsApp analytics.');
    } finally {
      setLoading(false);
    }
  }, [days, eventId]);

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  const maxDailyVol = Math.max(
    1,
    ...(analytics?.dailySeries || []).map(d => Math.max(d.outbound || 0, d.inbound || 0))
  );
  const maxHourlyVol = Math.max(
    1,
    ...(analytics?.hourlyHeatmap || []).map(h => Math.max(h.inbound || 0, h.outboundRead || 0))
  );
  const peakHourObj = (analytics?.hourlyHeatmap || []).reduce(
    (best, cur) => (cur.inbound + cur.outboundRead > best.inbound + best.outboundRead ? cur : best),
    { hourIst: 10, label: '10AM', inbound: 0, outboundRead: 0 }
  );

  return (
    <div className="space-y-4">
      {/* Controls & Live Meta Cloud API WABA Health Strip */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 text-[#881337] flex items-center justify-center shrink-0">
              <BarChart3Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">Deep WhatsApp Intelligence</h2>
              <p className="text-xs text-slate-500">
                Support SLA speed, template reply conversion, IST peak hours, Meta WABA quality & error Pareto.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              {[7, 14, 30, 90].map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    days === d ? 'bg-[#881337] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>

            <select
              value={eventId}
              onChange={e => setEventId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 max-w-[200px]"
              aria-label="Filter analytics by event"
            >
              <option value="all">All Events</option>
              {events.map(ev => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => fetchAll(true)}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* WABA Health & Webhook Heartbeat Card */}
        {wabaHealth && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase text-stone-400 block">Phone Quality</span>
                <span className="text-xs font-black text-stone-900 truncate block">
                  {wabaHealth.phone.verifiedName}
                </span>
                <span className="text-[10px] font-mono text-stone-500">
                  {wabaHealth.phone.displayPhoneNumber || wabaHealth.mode.toUpperCase()}
                </span>
              </div>
              <span className={`px-2 py-1 rounded-lg border text-[10px] font-black shrink-0 ${qualityColor(wabaHealth.phone.qualityRating)}`}>
                {wabaHealth.phone.qualityRating}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-stone-400 block">Daily Meta Tier</span>
                <span className="text-sm font-black text-stone-900">{wabaHealth.phone.messagingLimitTier}</span>
                <span className="text-[10px] text-stone-500 block">Graph {wabaHealth.apiVersion}</span>
              </div>
              <ShieldCheckIcon className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>

            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] font-extrabold uppercase text-stone-400 block">Last Inbound Webhook</span>
              <span className="text-xs font-bold text-stone-900 block mt-0.5">
                {wabaHealth.webhookHeartbeat.lastInboundAt
                  ? new Date(wabaHealth.webhookHeartbeat.lastInboundAt).toLocaleString('en-IN')
                  : 'No inbound messages recorded'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200">
              <span className="text-[10px] font-extrabold uppercase text-stone-400 block">Last Read/Delivery Webhook</span>
              <span className="text-xs font-bold text-stone-900 block mt-0.5">
                {wabaHealth.webhookHeartbeat.lastDeliveryStatusAt
                  ? new Date(wabaHealth.webhookHeartbeat.lastDeliveryStatusAt).toLocaleString('en-IN')
                  : 'No delivery receipts yet'}
              </span>
            </div>
          </div>
        )}
      </div>

      {loading && !analytics ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400 space-y-2">
          <RefreshCwIcon className="w-6 h-6 animate-spin mx-auto text-[#881337]" />
          <p className="text-xs font-bold">Crunching {days}-day WhatsApp telemetry...</p>
        </div>
      ) : analytics && (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Outbound Sent</span>
              <span className="text-xl font-black text-slate-900">{analytics.summary.sent.toLocaleString()}</span>
              <span className="text-[10px] text-slate-500 block">{analytics.summary.queued} queued/pending</span>
            </div>

            <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-emerald-700 block">Delivery Rate</span>
              <span className="text-xl font-black text-emerald-900">{analytics.summary.deliveryRate}%</span>
              <span className="text-[10px] text-emerald-700 block">{analytics.summary.delivered.toLocaleString()} delivered</span>
            </div>

            <div className="bg-sky-50/60 p-3.5 rounded-2xl border border-sky-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-sky-700 block">Read (Opened)</span>
              <span className="text-xl font-black text-sky-900">{analytics.summary.readRate}%</span>
              <span className="text-[10px] text-sky-700 block">{analytics.summary.read.toLocaleString()} read ticks</span>
            </div>

            <div className="bg-rose-50/60 p-3.5 rounded-2xl border border-rose-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-rose-700 block">Failures & Opt-Out</span>
              <span className="text-xl font-black text-rose-900">{analytics.summary.failureRate}%</span>
              <span className="text-[10px] text-rose-700 block">
                {analytics.summary.failed} failed &bull; {analytics.summary.optOutCount} STOP
              </span>
            </div>

            <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-amber-800 block">Live 24h Windows</span>
              <span className="text-xl font-black text-amber-950">{analytics.inboxSnapshot.active24hWindows}</span>
              <span className="text-[10px] text-amber-800 block">
                {analytics.inboxSnapshot.expiringSoonWindows} expiring &lt;2h
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-extrabold uppercase text-[#881337] flex items-center gap-1">
                <ClockIcon className="w-3 h-3" /> Median Reply SLA
              </span>
              <span className="text-xl font-black text-slate-900">
                {formatSlaDuration(analytics.sla.medianResponseSeconds)}
              </span>
              <span className="text-[10px] text-slate-500 block">
                Avg: {formatSlaDuration(analytics.sla.avgResponseSeconds)} ({analytics.sla.measuredSamples} pairs)
              </span>
            </div>
          </div>

          {/* Daily Trend & IST Peak Activity Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <TrendingUpIcon className="w-4 h-4 text-[#881337]" />
                    <span>Daily Traffic ({days} Days IST)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">Outbound dispatches vs customer inbound replies</p>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold">
                  <span className="flex items-center gap-1 text-[#881337]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#881337]" /> Outbound
                  </span>
                  <span className="flex items-center gap-1 text-emerald-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Inbound
                  </span>
                </div>
              </div>

              {analytics.dailySeries.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">No message traffic in this period.</p>
              ) : (
                <div className="flex items-end gap-1.5 h-44 overflow-x-auto pb-2 pt-3 border-b border-slate-100">
                  {analytics.dailySeries.map(d => {
                    const outH = Math.max(4, Math.round((d.outbound / maxDailyVol) * 100));
                    const inH = Math.max(d.inbound > 0 ? 4 : 0, Math.round((d.inbound / maxDailyVol) * 100));
                    return (
                      <div
                        key={d.date}
                        className="flex-1 min-w-[20px] h-full flex flex-col items-center justify-end gap-1 group"
                        title={`${d.date}: Out ${d.outbound} (Delivered ${d.delivered}, Read ${d.read}, Failed ${d.failed}) | In ${d.inbound}`}
                      >
                        <div className="w-full flex items-end justify-center gap-0.5 h-full">
                          <div
                            style={{ height: `${outH}%` }}
                            className="w-2.5 sm:w-3 rounded-t-sm bg-[#881337]/90 group-hover:bg-[#881337] transition-all"
                          />
                          <div
                            style={{ height: `${inH}%` }}
                            className="w-2.5 sm:w-3 rounded-t-sm bg-emerald-500/90 group-hover:bg-emerald-600 transition-all"
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-400 rotate-0 truncate max-w-[36px]">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <ZapIcon className="w-4 h-4 text-amber-600" />
                    <span>24h IST Reply &amp; Open Heatmap</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Peak engagement hour: <strong className="text-slate-900">{peakHourObj.label} IST</strong> ({peakHourObj.inbound} replies, {peakHourObj.outboundRead} reads)
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1 h-44 pt-3 pb-2 border-b border-slate-100">
                {analytics.hourlyHeatmap.map(h => {
                  const readH = Math.max(h.outboundRead > 0 ? 4 : 2, Math.round((h.outboundRead / maxHourlyVol) * 100));
                  const inH = Math.max(h.inbound > 0 ? 4 : 0, Math.round((h.inbound / maxHourlyVol) * 100));
                  return (
                    <div
                      key={h.hourIst}
                      className="flex-1 min-w-[8px] h-full flex flex-col items-center justify-end gap-1"
                      title={`${h.label} IST: ${h.inbound} inbound replies, ${h.outboundRead} reads`}
                    >
                      <div className="w-full flex items-end justify-center gap-[1px] h-full">
                        <div style={{ height: `${readH}%` }} className="w-1.5 rounded-t-xs bg-sky-500/80" />
                        <div style={{ height: `${inH}%` }} className="w-1.5 rounded-t-xs bg-emerald-600" />
                      </div>
                      {h.hourIst % 4 === 0 && (
                        <span className="text-[8px] font-mono text-slate-400">{h.label}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Template Performance & Reply Conversion Table */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">Template Funnel &amp; Customer Reply Conversion</h3>
                <p className="text-[11px] text-slate-500">
                  Tracks delivery, open rates, and % of recipients who replied (reopening 24h chat window)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400 font-extrabold">
                    <th className="py-2 pr-3">Template</th>
                    <th className="py-2 px-2 text-right">Sent</th>
                    <th className="py-2 px-2 text-right">Delivered</th>
                    <th className="py-2 px-2 text-right">Read</th>
                    <th className="py-2 px-2 text-right">Failed</th>
                    <th className="py-2 pl-2 text-right">24h Reply Conv.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.templatePerformance.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No template dispatches found in the selected timeframe.
                      </td>
                    </tr>
                  ) : (
                    analytics.templatePerformance.map(tpl => (
                      <tr key={tpl.templateName} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-slate-900 font-mono text-[11px]">{tpl.templateName}</div>
                          <span className="text-[10px] text-slate-500 uppercase">{tpl.category}</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800">{tpl.sent}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-emerald-700 font-bold">
                          {tpl.deliveryRate}% <span className="text-slate-400 font-normal">({tpl.delivered})</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sky-700 font-bold">
                          {tpl.readRate}% <span className="text-slate-400 font-normal">({tpl.read})</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-rose-700 font-bold">{tpl.failed}</td>
                        <td className="py-2.5 pl-2 text-right font-mono">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black">
                            {tpl.replyConversionRate}%
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Staff Leaderboard, Media Breakdown, & Error Pareto */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5">
              <h3 className="text-sm font-black text-slate-900">Team Operator Leaderboard</h3>
              {analytics.staffLeaderboard.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No manual staff replies in this period.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.staffLeaderboard.map((s, idx) => (
                    <div key={s.adminName} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-stone-900 truncate block">
                          #{idx + 1} {s.adminName}
                        </span>
                        <span className="text-[10px] text-stone-500">
                          {s.freeformCount} chat &bull; {s.templateCount} templates
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#881337] text-white text-xs font-black shrink-0">
                        {s.repliesSent}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5">
              <h3 className="text-sm font-black text-slate-900">Message Format Mix</h3>
              {analytics.mediaBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No messages logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {analytics.mediaBreakdown.map(m => (
                    <div key={m.contentType} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-extrabold uppercase text-stone-800">{m.contentType}</span>
                        <span className="text-[10px] text-stone-500 block">
                          In: {m.inbound} &bull; Out: {m.outbound}
                        </span>
                      </div>
                      <span className="font-mono font-black text-stone-900">{m.total}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <AlertTriangleIcon className="w-4 h-4 text-rose-600" />
                <span>Meta Error Diagnostics (Pareto)</span>
              </h3>
              {analytics.failureDiagnostics.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  Zero delivery failures recorded in this period!
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {analytics.failureDiagnostics.map(err => (
                    <div key={err.code} className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1 text-xs">
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-black text-rose-900">Error #{err.code}</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                          {err.count}x
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-rose-950">{err.description}</p>
                      <p className="text-[10px] text-rose-800">{err.remediation}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
