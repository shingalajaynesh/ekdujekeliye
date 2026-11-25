'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { LinkIcon, CrownIcon } from '../../components/Icons';
import { team100Api } from '../../services/admin/team100Api';
import { PublicScoreboardResponse, Team100LeaderboardItem } from '../../types/team100';

export const PublicScoreboardPage: React.FC = () => {
  const [data, setData] = useState<PublicScoreboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [selectedAmbassador, setSelectedAmbassador] = useState<Team100LeaderboardItem | null>(null);

  const fetchScoreboard = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const res = await team100Api.getPublicScoreboard('prog-25oct-mega-seminar-2026');
      if (res.success) {
        setData(res);
        setLastRefreshed(new Date());
      }
    } catch {
      if (!isSilent) {
        toast.error('લાઇવ સ્કોરબોર્ડ લોડ કરવામાં ભૂલ આવી');
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  // Initial load + Auto-refresh every 30 seconds
  useEffect(() => {
    fetchScoreboard(false);
    const interval = setInterval(() => {
      fetchScoreboard(true);
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchScoreboard]);

  const copyReferralLink = (code: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/event/prog-25oct-mega-seminar-2026?ref=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(link);
    toast.success('તમારી પર્સનલ લિંક કૉપિ થઈ ગઈ!', {
      icon: <LinkIcon className="w-4 h-4 text-rose-600" />
    });
  };

  const shareOnWhatsApp = (item: Team100LeaderboardItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = `${origin}/event/prog-25oct-mega-seminar-2026?ref=${encodeURIComponent(item.referralCode)}`;
    const text = `નમસ્તે! Ek Duje Ke Liye Mega Seminar 2026 માટે સ્પેશિયલ રજીસ્ટ્રેશન લિંક:\n${link}\nમારા રેફરલ કોડ: ${item.referralCode} દ્વારા રજીસ્ટર કરો!`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const filteredLeaderboard = useMemo(() => {
    if (!data?.leaderboard) return [];
    if (!searchQuery.trim()) return data.leaderboard;
    const q = searchQuery.toLowerCase().trim();
    return data.leaderboard.filter(
      item =>
        item.name.toLowerCase().includes(q) ||
        item.referralCode.toLowerCase().includes(q) ||
        (item.maskedPhone && item.maskedPhone.includes(q))
    );
  }, [data?.leaderboard, searchQuery]);

  const podium = data?.podium || [];
  const top1 = podium[0];
  const top2 = podium[1];
  const top3 = podium[2];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 font-sans selection:bg-rose-100 selection:text-rose-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Navigation & Header */}
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-8 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-700 text-white border border-rose-800 flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.45 1-1 1H7" />
                <path d="M14 14.66V17c0 .55.45 1 1 1h2" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase bg-rose-50 text-rose-800 border border-rose-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                  LIVE RACE
                </span>
                <span className="text-xs text-slate-500 font-semibold">25 OCT 2026 • SURAT</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-0.5">
                TEAM 100 <span className="text-rose-700">SCOREBOARD</span>
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                એક દુજે કે લિયે મેગા સેમિનાર • અધિકૃત એમ્બેસેડર રેસ અને લાઇવ લીડરબોર્ડ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <button
              onClick={() => fetchScoreboard(false)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-2 transition shadow-2xs cursor-pointer"
              title="Refresh Leaderboard"
            >
              <svg className={`w-3.5 h-3.5 text-rose-700 ${loading ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
              </svg>
              <span>તાજું કરો (Sync)</span>
            </button>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 block font-medium">છેલ્લું અપડેટ</span>
              <span className="text-xs text-slate-700 font-mono font-bold">
                {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>
        </header>

        {/* Global Stats Ribbon */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 my-8">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">કુલ નોંધાયેલા કપલ્સ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-rose-700 font-mono">{data.totalCouples}</span>
                <span className="text-xs text-slate-500 font-semibold">કપલ્સ</span>
              </div>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">ટીમ લક્ષ્યાંક (Total Quota)</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">{data.totalGoal}</span>
                <span className="text-xs text-slate-500 font-semibold">કપલ્સ</span>
              </div>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">એક્ટિવ એમ્બેસેડર્સ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono">{data.totalMembers}</span>
                <span className="text-xs text-slate-500 font-semibold">સભ્યો</span>
              </div>
            </div>
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">કુલ પ્રગતિ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-amber-700 font-mono">
                  {data.totalGoal > 0 ? Math.round((data.totalCouples / data.totalGoal) * 100) : 0}%
                </span>
                <span className="text-xs text-slate-500 font-semibold">સિદ્ધિ</span>
              </div>
            </div>
          </div>
        )}

        {/* Podium Stage for Top 3 Leaders */}
        {podium.length > 0 && (
          <section className="my-10">
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-black text-amber-900 bg-amber-50 border border-amber-200 tracking-wider uppercase">
                CHAMPIONSHIP PODIUM • ટોચના 3 ચેમ્પિયન્સ
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto pt-6">
              {/* Rank 2 (Silver) */}
              {top2 ? (
                <div className="order-2 md:order-1 relative rounded-2xl bg-white border border-slate-300 p-5 text-center flex flex-col items-center shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-slate-200 text-slate-800 font-black text-lg flex items-center justify-center shadow-xs border-2 border-white -mt-8 mb-2">
                    2
                  </div>
                  <span className="text-[11px] font-black text-slate-600 uppercase tracking-wider">સિલ્વર મેડલિસ્ટ</span>
                  <h3 className="text-base font-black text-slate-900 mt-1">{top2.name}</h3>
                  <span className="text-xs text-slate-400 font-mono mt-0.5">{top2.maskedPhone}</span>
                  <div className="my-3 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 w-full">
                    <span className="text-2xl font-black text-slate-900 font-mono">{top2.registeredCount}</span>
                    <span className="text-[11px] text-slate-500 block font-medium">રજીસ્ટર્ડ કપલ્સ</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                    <div className="bg-slate-500 h-full rounded-full transition-all duration-700" style={{ width: `${top2.progressPercent}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 font-mono">{top2.progressPercent}% (લક્ષ્યાંક: {top2.allocatedSeats || top2.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top2.referralCode, e)}
                      className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition cursor-pointer"
                    >
                      લિંક કૉપિ
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top2, e)}
                      className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition cursor-pointer"
                      title="WhatsApp પર શેર કરો"
                    >
                      WA
                    </button>
                  </div>
                </div>
              ) : <div className="order-2 md:order-1" />}

              {/* Rank 1 (Gold - Center) */}
              {top1 ? (
                <div className="order-1 md:order-2 relative rounded-2xl bg-amber-50/50 border-2 border-amber-300 p-6 text-center flex flex-col items-center shadow-md transform md:-translate-y-3">
                  <div className="w-14 h-14 rounded-full bg-amber-400 text-amber-950 font-black flex items-center justify-center shadow-md border-2 border-white -mt-9 mb-2">
                    <CrownIcon className="w-7 h-7" />
                  </div>
                  <span className="text-[11px] font-black text-amber-900 uppercase tracking-widest">ગોલ્ડ ચેમ્પિયન • RANK 1</span>
                  <h3 className="text-lg font-black text-slate-900 mt-1">{top1.name}</h3>
                  <span className="text-xs text-amber-800 font-mono mt-0.5">{top1.maskedPhone}</span>
                  <div className="my-3 px-6 py-2.5 rounded-xl bg-white border border-amber-200 w-full shadow-2xs">
                    <span className="text-3xl font-black text-rose-700 font-mono">{top1.registeredCount}</span>
                    <span className="text-xs text-slate-600 block font-bold">કપલ્સ રજીસ્ટર્ડ</span>
                  </div>
                  <div className="w-full bg-amber-100 rounded-full h-2.5 overflow-hidden border border-amber-200">
                    <div className="bg-amber-500 h-full rounded-full transition-all duration-700" style={{ width: `${top1.progressPercent}%` }} />
                  </div>
                  <span className="text-xs text-amber-900 mt-1 font-mono font-bold">{top1.progressPercent}% (લક્ષ્યાંક: {top1.allocatedSeats || top1.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top1.referralCode, e)}
                      className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs transition shadow-xs cursor-pointer"
                    >
                      લિંક કૉપિ કરો
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top1, e)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-xs cursor-pointer"
                      title="WhatsApp પર શેર કરો"
                    >
                      WhatsApp શેર
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Rank 3 (Bronze) */}
              {top3 ? (
                <div className="order-3 relative rounded-2xl bg-white border border-amber-700/20 p-5 text-center flex flex-col items-center shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-amber-700 text-white font-black text-lg flex items-center justify-center shadow-xs border-2 border-white -mt-8 mb-2">
                    3
                  </div>
                  <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider">બ્રોન્ઝ મેડલિસ્ટ</span>
                  <h3 className="text-base font-black text-slate-900 mt-1">{top3.name}</h3>
                  <span className="text-xs text-slate-400 font-mono mt-0.5">{top3.maskedPhone}</span>
                  <div className="my-3 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 w-full">
                    <span className="text-2xl font-black text-slate-900 font-mono">{top3.registeredCount}</span>
                    <span className="text-[11px] text-slate-500 block font-medium">રજીસ્ટર્ડ કપલ્સ</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                    <div className="bg-amber-700 h-full rounded-full transition-all duration-700" style={{ width: `${top3.progressPercent}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 font-mono">{top3.progressPercent}% (લક્ષ્યાંક: {top3.allocatedSeats || top3.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top3.referralCode, e)}
                      className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition cursor-pointer"
                    >
                      લિંક કૉપિ
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top3, e)}
                      className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition cursor-pointer"
                      title="WhatsApp પર શેર કરો"
                    >
                      WA
                    </button>
                  </div>
                </div>
              ) : <div className="order-3" />}
            </div>
          </section>
        )}

        {/* Full Leaderboard Table & Search */}
        <section className="mt-10 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <span>સંપૂર્ણ લીડરબોર્ડ રેસ</span>
                <span className="text-xs font-semibold text-slate-500">({filteredLeaderboard.length} સભ્યો)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">તમારું નામ અથવા રેફરલ કોડ શોધીને તમારી પ્રગતિ જુઓ</p>
            </div>

            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="નામ અથવા કોડ શોધો..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3.5 py-2 pl-9 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-rose-500 focus:bg-white transition"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-bold">લાઇવ સ્કોરબોર્ડ ડેટા તૈયાર થઈ રહ્યો છે...</p>
            </div>
          ) : filteredLeaderboard.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              <p className="text-sm font-bold">કોઈ એમ્બેસેડર મળ્યા નથી</p>
              <p className="text-xs text-slate-400 mt-1">કૃપા કરીને અન્ય નામ અથવા કોડ શોધો</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLeaderboard.map((item) => {
                const isSelected = selectedAmbassador?._id === item._id;
                const isTop1 = item.rank === 1;
                const isTop2 = item.rank === 2;
                const isTop3 = item.rank === 3;
                const quota = item.allocatedSeats || item.targetCount || 50;

                return (
                  <div
                    key={item._id}
                    onClick={() => setSelectedAmbassador(isSelected ? null : item)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                      isTop1
                        ? 'bg-amber-50/40 border-amber-300'
                        : isTop2
                        ? 'bg-slate-50/60 border-slate-300'
                        : isTop3
                        ? 'bg-amber-50/20 border-amber-700/20'
                        : 'bg-white hover:bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                            isTop1
                              ? 'bg-amber-400 text-amber-950 font-black'
                              : isTop2
                              ? 'bg-slate-200 text-slate-800'
                              : isTop3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          #{item.rank || '-'}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-slate-900">{item.name}</h4>
                            <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                              {item.referralCode}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-400">{item.maskedPhone}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 justify-between sm:justify-end">
                        <div className="text-right">
                          <span className="text-base font-black text-rose-700 font-mono block">
                            {item.registeredCount} <span className="text-[10px] text-slate-400 font-sans font-semibold">/ {quota}</span>
                          </span>
                          <span className="text-[10px] text-slate-500 font-bold">કપલ્સ નોંધાયા</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => copyReferralLink(item.referralCode, e)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                          >
                            લિંક
                          </button>
                          <button
                            type="button"
                            onClick={(e) => shareOnWhatsApp(item, e)}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
                            title="Share on WhatsApp"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2z" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Tier Breakdown when clicked or available */}
                    {item.tierBreakdown && Object.keys(item.tierBreakdown).length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mr-1">
                          Tier Details:
                        </span>
                        {Object.entries(item.tierBreakdown).map(([tierName, count]) => (
                          <span
                            key={tierName}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-50 text-slate-700 border border-slate-200"
                          >
                            <span>{tierName}:</span>
                            <strong className="text-rose-700">{count}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-12 text-center text-xs text-slate-400 font-medium pb-8 border-t border-slate-200 pt-6">
          <p>© 2026 Ek Duje Ke Liye • Mega Seminar Team 100 Championship</p>
        </footer>
      </div>
    </div>
  );
};

export default PublicScoreboardPage;
