import { ExternalLinkIcon, RefreshCwIcon, PlusIcon } from '../../../components/Icons';

export interface Team100HeaderProps {
  fetchMembers: (isSilent?: boolean) => Promise<void>;
  refreshing: boolean;
  handleOpenCreateModal: () => void;
}

export function Team100Header({ fetchMembers, refreshing, handleOpenCreateModal }: Team100HeaderProps) {
  return (
    <>
      {/* Top Header Card - Clean Brand Design System */}
      <div className="bg-white border border-slate-200/90 shadow-xs rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 bg-rose-50 border border-rose-200 rounded-full text-[10px] font-black uppercase tracking-wider text-rose-800">
              TEAM 100 Champions
            </span>
            <span className="text-xs text-slate-400 font-medium">| એમ્બેસેડર રેસ ડેશબોર્ડ</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 border border-emerald-300 text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Leaderboard
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
            TEAM 100 — Ambassador Race &amp; Scoreboard
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed font-medium">
            Campaign ambassador management for 25 Oct Mega Seminar. Supports isolated single-tier referral links, editable cash seat quotas (Option C), and automated sequence allocation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <a
            href="/team100/scoreboard"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer min-h-[42px]"
            title="Open public live scoreboard"
          >
            <ExternalLinkIcon className="w-4 h-4 text-slate-500" />
            <span>Public Scoreboard</span>
          </a>

          <button
            onClick={() => fetchMembers(true)}
            disabled={refreshing}
            className="px-3 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[42px]"
            title="Refresh race statistics"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-rose-600' : 'text-slate-500'}`} />
            <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer min-h-[42px]"
          >
            <PlusIcon className="w-4 h-4 stroke-[3]" />
            <span>+ Add Team 100 Member</span>
          </button>
        </div>
      </div>
    </>
  );
}
