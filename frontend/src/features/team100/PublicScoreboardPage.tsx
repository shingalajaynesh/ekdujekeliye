'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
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
    } catch (err: any) {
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
    toast.success('તમારી પર્સનલ લિંક કૉપિ થઈ ગઈ!', { icon: '🔗' });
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
    <div className="min-h-screen bg-[#0F0204] text-slate-100 font-sans selection:bg-[#D4AF37] selection:text-black">
      {/* Ambient background glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-15%] left-1/2 -translate-x-1/2 w-[700px] h-[450px] bg-gradient-to-b from-[#8B0000]/25 via-[#D4AF37]/10 to-transparent blur-[140px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#8B0000]/15 blur-[160px] rounded-full" />
        <div className="absolute top-[40%] right-[-10%] w-[500px] h-[500px] bg-[#D4AF37]/10 blur-[160px] rounded-full" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Navigation & Header */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-8 border-b border-[#D4AF37]/20">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8B0000] to-[#5a0000] border border-[#D4AF37]/40 flex items-center justify-center shadow-lg shadow-[#8B0000]/40">
              <svg className="w-7 h-7 text-[#D4AF37]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
                  LIVE RACE
                </span>
                <span className="text-xs text-amber-200/70 font-medium">25 OCT 2026</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
                TEAM 100 <span className="text-[#D4AF37]">SCOREBOARD</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                એક દુજે કે લિયે મેગા સેમિનાર • લીડરબોર્ડ અને એમ્બેસેડર રેસ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => fetchScoreboard(false)}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 flex items-center gap-2 transition hover:border-[#D4AF37]/40"
              title="Refresh Leaderboard"
            >
              <svg className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
              </svg>
              <span>તાજું કરો</span>
            </button>
            <div className="text-right hidden sm:block">
              <span className="text-[10px] text-slate-400 block">છેલ્લું અપડેટ</span>
              <span className="text-xs text-[#D4AF37] font-mono">
                {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>
        </header>

        {/* Global Stats Ribbon */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 my-8">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-white/10 backdrop-blur-md">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">કુલ નોંધાયેલા કપલ્સ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-[#D4AF37] font-mono">{data.totalCouples}</span>
                <span className="text-xs text-slate-400">કપલ્સ</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-white/10 backdrop-blur-md">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">ટીમ લક્ષ્યાંક (Goal)</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-white font-mono">{data.totalGoal}</span>
                <span className="text-xs text-slate-400">કપલ્સ</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-white/10 backdrop-blur-md">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">એક્ટિવ એમ્બેસેડર્સ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">{data.totalMembers}</span>
                <span className="text-xs text-slate-400">સભ્યો</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-white/10 backdrop-blur-md">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">કુલ પ્રગતિ</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black text-amber-300 font-mono">
                  {data.totalGoal > 0 ? Math.round((data.totalCouples / data.totalGoal) * 100) : 0}%
                </span>
                <span className="text-xs text-slate-400">સિદ્ધિ</span>
              </div>
            </div>
          </div>
        )}

        {/* Podium Stage for Top 3 */}
        {podium.length > 0 && (
          <section className="my-10">
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold text-[#D4AF37] bg-[#D4AF37]/10 border border-[#D4AF37]/30 tracking-widest uppercase">
                CHAMPIONSHIP PODIUM • ટોચના લીડર્સ
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto pt-8">
              {/* Rank 2 (Silver) */}
              {top2 ? (
                <div className="order-2 md:order-1 relative rounded-2xl bg-gradient-to-b from-slate-400/10 via-slate-800/40 to-slate-950/80 border border-slate-400/30 p-5 text-center flex flex-col items-center backdrop-blur-xl">
                  <div className="absolute -top-6 w-12 h-12 rounded-full bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950 font-black text-lg flex items-center justify-center shadow-lg shadow-slate-400/20 border-2 border-white">
                    2
                  </div>
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider mt-4">સિલ્વર મેડલિસ્ટ</span>
                  <h3 className="text-lg font-bold text-white mt-1">{top2.name}</h3>
                  <span className="text-xs text-slate-400 font-mono mt-0.5">{top2.maskedPhone}</span>
                  <div className="my-4 px-4 py-2 rounded-xl bg-white/5 border border-white/10 w-full">
                    <span className="text-2xl font-black text-white font-mono">{top2.registeredCount}</span>
                    <span className="text-xs text-slate-400 block">રજીસ્ટર્ડ કપલ્સ</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-white/10">
                    <div className="bg-slate-300 h-full rounded-full transition-all duration-700" style={{ width: `${top2.progressPercent}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 font-mono">{top2.progressPercent}% (લક્ષ્યાંક: {top2.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top2.referralCode, e)}
                      className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 transition"
                    >
                      લિંક કૉપિ
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top2, e)}
                      className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs transition"
                      title="WhatsApp પર શેર કરો"
                    >
                      WA
                    </button>
                  </div>
                </div>
              ) : <div className="order-2 md:order-1" />}

              {/* Rank 1 (Gold - Center) */}
              {top1 ? (
                <div className="order-1 md:order-2 relative rounded-3xl bg-gradient-to-b from-[#D4AF37]/20 via-[#4A0404]/60 to-[#120204] border-2 border-[#D4AF37] p-6 text-center flex flex-col items-center backdrop-blur-2xl shadow-2xl shadow-[#D4AF37]/20 transform md:-translate-y-4">
                  <div className="absolute -top-7 w-14 h-14 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-[#D4AF37] text-slate-950 font-black text-2xl flex items-center justify-center shadow-xl shadow-[#D4AF37]/50 border-2 border-white animate-bounce">
                    👑
                  </div>
                  <span className="text-xs font-extrabold text-[#D4AF37] uppercase tracking-widest mt-5">ગોલ્ડ ચેમ્પિયન • RANK 1</span>
                  <h3 className="text-xl font-black text-white mt-1">{top1.name}</h3>
                  <span className="text-xs text-amber-200/80 font-mono mt-0.5">{top1.maskedPhone}</span>
                  <div className="my-4 px-6 py-3 rounded-2xl bg-black/40 border border-[#D4AF37]/40 w-full shadow-inner">
                    <span className="text-3xl sm:text-4xl font-black text-[#D4AF37] font-mono">{top1.registeredCount}</span>
                    <span className="text-xs text-amber-200/90 block font-medium">કપલ્સ રજીસ્ટર્ડ</span>
                  </div>
                  <div className="w-full bg-black/60 rounded-full h-2.5 overflow-hidden border border-[#D4AF37]/30">
                    <div className="bg-gradient-to-r from-amber-400 to-[#D4AF37] h-full rounded-full transition-all duration-700" style={{ width: `${top1.progressPercent}%` }} />
                  </div>
                  <span className="text-xs text-amber-200 mt-1 font-mono font-bold">{top1.progressPercent}% (લક્ષ્યાંક: {top1.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top1.referralCode, e)}
                      className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-amber-400 text-black font-bold text-xs transition shadow-lg shadow-[#D4AF37]/30"
                    >
                      લિંક કૉપિ કરો
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top1, e)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs transition shadow-lg shadow-emerald-500/20"
                      title="WhatsApp પર શેર કરો"
                    >
                      WhatsApp શેર
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Rank 3 (Bronze) */}
              {top3 ? (
                <div className="order-3 relative rounded-2xl bg-gradient-to-b from-amber-700/10 via-amber-950/40 to-slate-950/80 border border-amber-600/30 p-5 text-center flex flex-col items-center backdrop-blur-xl">
                  <div className="absolute -top-6 w-12 h-12 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-amber-700/20 border-2 border-amber-300">
                    3
                  </div>
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider mt-4">બ્રોન્ઝ મેડલિસ્ટ</span>
                  <h3 className="text-lg font-bold text-white mt-1">{top3.name}</h3>
                  <span className="text-xs text-slate-400 font-mono mt-0.5">{top3.maskedPhone}</span>
                  <div className="my-4 px-4 py-2 rounded-xl bg-white/5 border border-white/10 w-full">
                    <span className="text-2xl font-black text-white font-mono">{top3.registeredCount}</span>
                    <span className="text-xs text-slate-400 block">રજીસ્ટર્ડ કપલ્સ</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-white/10">
                    <div className="bg-amber-600 h-full rounded-full transition-all duration-700" style={{ width: `${top3.progressPercent}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 font-mono">{top3.progressPercent}% (લક્ષ્યાંક: {top3.targetCount})</span>

                  <div className="flex gap-2 w-full mt-4">
                    <button
                      onClick={(e) => copyReferralLink(top3.referralCode, e)}
                      className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 transition"
                    >
                      લિંક કૉપિ
                    </button>
                    <button
                      onClick={(e) => shareOnWhatsApp(top3, e)}
                      className="px-3 py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 text-xs transition"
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
        <section className="mt-12 bg-white/[0.03] border border-white/10 rounded-3xl p-5 sm:p-8 backdrop-blur-2xl">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <span>સંપૂર્ણ લીડરબોર્ડ રેસ</span>
                <span className="text-xs font-normal text-slate-400">({filteredLeaderboard.length} સભ્યો)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">તમારું નામ અથવા રેફરલ કોડ શોધીને તમારી પ્રગતિ જુઓ</p>
            </div>

            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="નામ અથવા કોડ શોધો..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2.5 pl-10 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#D4AF37] transition"
              />
              <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center">
              <div className="w-10 h-10 border-3 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-slate-400 font-medium">લાઇવ સ્કોરબોર્ડ ડેટા તૈયાર થઈ રહ્યો છે...</p>
            </div>
          ) : filteredLeaderboard.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <p className="text-sm font-semibold">કોઈ એમ્બેસેડર મળ્યા નથી</p>
              <p className="text-xs text-slate-500 mt-1">કૃપા કરીને અન્ય નામ અથવા કોડ શોધો</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLeaderboard.map((item) => {
                const isSelected = selectedAmbassador?._id === item._id;
                const isTop1 = item.rank === 1;
                const isTop2 = item.rank === 2;
                const isTop3 = item.rank === 3;

                return (
                  <div
                    key={item._id}
                    onClick={() => setSelectedAmbassador(isSelected ? null : item)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isTop1
                        ? 'bg-gradient-to-r from-[#D4AF37]/15 via-black/40 to-black/20 border-[#D4AF37]/50 shadow-lg shadow-[#D4AF37]/10'
                        : isTop2
                        ? 'bg-gradient-to-r from-slate-400/10 via-black/40 to-black/20 border-slate-400/40'
                        : isTop3
                        ? 'bg-gradient-to-r from-amber-700/10 via-black/40 to-black/20 border-amber-600/40'
                        : 'bg-black/30 hover:bg-black/50 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Left: Rank + Info */}
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                            isTop1
                              ? 'bg-gradient-to-br from-amber-300 to-[#D4AF37] text-black shadow-md shadow-[#D4AF37]/40'
                              : isTop2
                              ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-black'
                              : isTop3
                              ? 'bg-gradient-to-br from-amber-600 to-amber-800 text-white'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          #{item.rank}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-white text-base">{item.name}</h4>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/10 text-amber-200 border border-white/10">
                              {item.referralCode}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 font-mono">{item.maskedPhone}</span>
                        </div>
                      </div>

                      {/* Right: Metrics + Actions */}
                      <div className="flex items-center justify-between sm:justify-end gap-6">
                        <div className="text-left sm:text-right">
                          <div className="flex items-baseline gap-1.5 sm:justify-end">
                            <span className="text-xl font-black text-white font-mono">{item.registeredCount}</span>
                            <span className="text-xs text-slate-400">/ {item.targetCount}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="w-24 bg-white/10 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isTop1 ? 'bg-[#D4AF37]' : isTop2 ? 'bg-slate-300' : isTop3 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${item.progressPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">{item.progressPercent}%</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => copyReferralLink(item.referralCode, e)}
                            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5"
                            title="લિંક કૉપિ કરો"
                          >
                            <svg className="w-3.5 h-3.5 text-[#D4AF37]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                            <span className="hidden sm:inline">લિંક</span>
                          </button>
                          <button
                            onClick={(e) => shareOnWhatsApp(item, e)}
                            className="p-2 sm:px-3 sm:py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition flex items-center gap-1.5"
                            title="WhatsApp પર શેર કરો"
                          >
                            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                            </svg>
                            <span className="hidden sm:inline">શેર</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Details: Tier Promo Codes & Breakdown */}
                    {isSelected && (
                      <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fadeIn">
                        <div>
                          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                            તમારા ટિકિટ પ્રોમો કોડ્સ (Tier Codes)
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {item.promoCodes && item.promoCodes.length > 0 ? (
                              item.promoCodes.map((p) => (
                                <button
                                  key={p.code}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(p.code);
                                    toast.success(`કોડ ${p.code} કૉપિ થયો!`);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-black/60 border border-[#D4AF37]/30 hover:border-[#D4AF37] text-xs flex items-center gap-2 transition"
                                >
                                  <span className="text-[#D4AF37] font-mono font-bold">{p.code}</span>
                                  <span className="text-[10px] text-slate-400">({p.tierName})</span>
                                </button>
                              ))
                            ) : (
                              <span className="text-xs text-slate-500">કોઈ કોડ ઉપલબ્ધ નથી</span>
                            )}
                          </div>
                        </div>

                        {item.tierBreakdown && Object.keys(item.tierBreakdown).length > 0 && (
                          <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                              ટિકિટ ઝોન મુજબ બ્રેકડાઉન
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(item.tierBreakdown).map(([tier, count]) => (
                                <div key={tier} className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
                                  <span className="text-slate-300">{tier}: </span>
                                  <span className="font-mono font-bold text-amber-300">{count}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="text-center mt-12 pt-8 border-t border-white/10 text-xs text-slate-500">
          <p>© 2026 Ek Duje Ke Liye • Mega Seminar Team 100 Championship</p>
          <p className="mt-1 text-slate-600">સત્તાવાર લાઈવ ટ્રેકિંગ • તમામ પ્રગતિ આપમેળે અપડેટ થાય છે</p>
        </footer>
      </div>
    </div>
  );
};
