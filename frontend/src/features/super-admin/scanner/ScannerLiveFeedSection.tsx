import type { LiveFeedItem } from './ScannerManagementPage';

export interface ScannerLiveFeedSectionProps {
  liveFeed: LiveFeedItem[];
}

export function ScannerLiveFeedSection({ liveFeed }: ScannerLiveFeedSectionProps) {
  return (
    <>
      {/* 4. Real-Time Scan Live Feed (Recent 25 Admissions) */}
      <div className="bg-white border border-stone-200/90 rounded-3xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
            <h2 className="text-sm font-black uppercase tracking-wider text-stone-900">
              Cross-Gate Live Admission Ticker
            </h2>
          </div>
          <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
            Showing latest 25 scans
          </span>
        </div>

        {liveFeed.length === 0 ? (
          <p className="text-xs text-stone-400 italic py-4 text-center">No scans recorded yet for this session.</p>
        ) : (
          <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
            {liveFeed.map((item) => (
              <div key={item.scanId} className="py-2.5 flex items-center justify-between text-xs gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      item.result === 'ACCEPTED'
                        ? 'bg-emerald-500'
                        : item.result === 'DUPLICATE'
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                  />
                  <div className="truncate">
                    <span className="font-black text-stone-900 block truncate">
                      {item.coupleName}
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">
                      {item.inquiryId ? `${item.inquiryId} • ` : ''}{item.zoneName || 'General'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-right flex-shrink-0">
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded border border-stone-200">
                      {item.stationNumber ? `Station #${item.stationNumber} • ` : ''}{item.gate || 'Gate'}
                    </span>
                    <span className="text-[9px] text-stone-500 font-semibold mt-0.5">
                      Guard: {item.operatorName || 'Security Guard'}{item.operatorPhone ? ` (${item.operatorPhone})` : ''}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-stone-400">
                    {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
