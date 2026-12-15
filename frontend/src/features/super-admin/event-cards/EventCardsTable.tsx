import type { EventCardData } from '../../../types/eventCard';
import { ImageIcon, PlusIcon, StarIcon, PencilIcon, CheckIcon, CopyIcon, ExternalLinkIcon, Trash2Icon } from '../../../components/Icons';

export interface EventCardsTableProps {
  cards: EventCardData[];
  loading: boolean;
  handleOpenCreateModal: () => void;
  handleOpenEditModal: (card: EventCardData) => void;
  handleSetDefault: (card: EventCardData) => Promise<void>;
  handleToggleActive: (card: EventCardData) => Promise<void>;
  handleDeleteCard: (card: EventCardData) => Promise<void>;
  handleCopyLink: (slug: string) => void;
  copiedSlug: string | null;
}

export function EventCardsTable({ cards, loading, handleOpenCreateModal, handleOpenEditModal, handleSetDefault, handleToggleActive, handleDeleteCard, handleCopyLink, copiedSlug }: EventCardsTableProps) {
  return (
    <>
      {/* Cards Table List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Active Event Cards & Frames</h2>
            <p className="text-xs text-slate-500 font-medium">Click on links to test live cards or copy URL to share</p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            {cards.length} Cards Configured
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-500">Loading cards and analytics...</p>
          </div>
        ) : cards.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center mx-auto">
              <ImageIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">No event cards created yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Create your first dynamic event card with custom slug, title, date, venue, and frame cutout for couples to personalize.
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create First Card</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Responsive Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {cards.map((card) => {
                const views = Number(card.viewsCount || 0);
                const downloads = Number(card.downloadsCount || 0);
                const conv = views > 0 ? ((downloads / views) * 100).toFixed(1) + '%' : '0.0%';
                return (
                  <div key={`mobile-${card._id || card.slug}`} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-20 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden shrink-0">
                        <img
                          src={card.frameImageUrl || '/frame_template.png'}
                          alt={card.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/frame_template.png';
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {card.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                              <StarIcon className="w-3 h-3 text-amber-700" />
                              <span>Default</span>
                            </span>
                          )}
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${card.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                            {card.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 leading-tight">{card.title}</p>
                        <p className="text-[11px] text-slate-500 font-medium">{card.city} &bull; {card.eventDate || 'Date TBD'}</p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="font-mono font-bold text-[11px] bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                            /event-card/{card.slug}
                          </span>
                          <a href={`/event-card/${card.slug}`} target="_blank" rel="noopener noreferrer" className="text-purple-700 text-[11px] font-bold hover:underline">
                            Open
                          </a>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg">
                      <span>Visits: <strong className="text-slate-900">{views}</strong></span>
                      <span>Downloads: <strong className="text-emerald-800">{downloads}</strong></span>
                      <span>Conv: <strong className="text-amber-800">{conv}</strong></span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <PencilIcon className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {!card.isDefault && card.isActive && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(card)}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                        >
                          Make Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleActive(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        {card.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer ml-auto"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Frame & Event</th>
                  <th className="py-3 px-4">Slug / Link</th>
                  <th className="py-3 px-4">Venue & City</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Visits</th>
                  <th className="py-3 px-4 text-center">Downloads</th>
                  <th className="py-3 px-4 text-center">Shares</th>
                  <th className="py-3 px-4 text-center">Conv. %</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cards.map((card) => {
                  const views = Number(card.viewsCount || 0);
                  const downloads = Number(card.downloadsCount || 0);
                  const shares = Number(card.sharesCount || 0);
                  const conv = views > 0 ? ((downloads / views) * 100).toFixed(1) + '%' : '0.0%';

                  return (
                    <tr key={card._id || card.slug} className="hover:bg-slate-50/70 transition-colors">
                      {/* Frame Thumbnail & Title */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-16 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden relative shrink-0 shadow-2xs">
                            {/* Frame overlay */}
                            <img
                              src={card.frameImageUrl || '/frame_template.png'}
                              alt={card.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/frame_template.png';
                              }}
                            />
                          </div>
                          <div className="space-y-0.5">
                            <span className="inline-block text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.2 rounded-full">
                              {card.badgeText || card.city}
                            </span>
                            <p className="text-xs font-bold text-slate-900 leading-tight">{card.title}</p>
                            <p className="text-[10px] text-slate-500 font-medium">{card.eventDate || 'Date TBD'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Slug & Link */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                              /event-card/{card.slug}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(card.slug)}
                              title="Copy Live Link"
                              className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                            >
                              {copiedSlug === card.slug ? (
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <CopyIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={`/event-card/${card.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Live Card Page"
                              className="p-1 text-slate-400 hover:text-purple-700 hover:bg-purple-100 rounded transition-colors"
                            >
                              <ExternalLinkIcon className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Venue & City */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <p className="text-xs font-semibold text-slate-800">{card.city}</p>
                        <p className="text-[10px] text-slate-500 truncate" title={card.venue}>{card.venue || 'No venue set'}</p>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          {card.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                              <StarIcon className="w-3 h-3 text-amber-700" />
                              <span>Default Card</span>
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              card.isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${card.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span>{card.isActive ? 'Active' : 'Paused'}</span>
                          </span>
                        </div>
                      </td>

                      {/* Metrics: Visits */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800 font-mono">
                        {views.toLocaleString()}
                      </td>

                      {/* Metrics: Downloads */}
                      <td className="py-3.5 px-4 text-center font-bold text-emerald-800 font-mono">
                        {downloads.toLocaleString()}
                      </td>

                      {/* Metrics: Shares */}
                      <td className="py-3.5 px-4 text-center font-bold text-purple-800 font-mono">
                        {shares.toLocaleString()}
                      </td>

                      {/* Metrics: Conversion */}
                      <td className="py-3.5 px-4 text-center font-extrabold text-amber-800 font-mono">
                        {conv}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {!card.isDefault && card.isActive && (
                            <button
                              type="button"
                              onClick={() => handleSetDefault(card)}
                              className="px-2 py-1 text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer"
                              title="Set this card as default landing card for /event-card"
                            >
                              Make Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleActive(card)}
                            className="px-2 py-1 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            {card.isActive ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(card)}
                            className="px-2.5 py-1 text-[10px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                            title="Edit Card Details"
                          >
                            <PencilIcon className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(card)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Card"
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </>
  );
}
