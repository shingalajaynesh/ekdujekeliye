import type { BioLinkProfile } from '../../../types/bioLink';
import { InstagramIcon, WhatsappIcon, YoutubeIcon, GlobeIcon } from '../../../components/Icons';
import React from 'react';

export interface BioLinksPhonePreviewProps {
  activeTab: "editor" | "preview";
  profile: BioLinkProfile;
}

export function BioLinksPhonePreview({ activeTab, profile }: BioLinksPhonePreviewProps) {
  return (
    <>
        {/* Right Column: Interactive Live Mobile Phone Mockup Preview */}
        <div
          className={`${
            activeTab === 'preview' ? 'block' : 'hidden lg:block'
          } lg:col-span-5 xl:col-span-4 sticky top-6`}
        >
          <div className="bg-slate-900 p-4 rounded-[40px] shadow-2xl border-4 border-slate-800 max-w-sm mx-auto">
            {/* Phone Screen Speaker & Notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-3" />

            {/* Screen Inner Canvas */}
            <div className="bg-[#f5e1e4] rounded-[28px] p-4 text-[#362630] min-h-[580px] max-h-[640px] overflow-y-auto text-center space-y-3.5 shadow-inner">
              {/* Avatar */}
              <div className="w-16 h-16 rounded-full bg-white p-1 shadow-sm mx-auto mt-2 flex items-center justify-center overflow-hidden border border-black/5">
                <img
                  src={profile.avatarUrl || '/logo.png'}
                  alt="Avatar"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>

              {/* Title & Tagline */}
              <div>
                <h3 className="text-sm font-bold text-[#362630] leading-tight tracking-tight">
                  {profile.profileTitle || 'Ek Duje Ke Liye'}
                </h3>
              </div>

              {/* Bio */}
              <p className="text-[10px] text-[#362630] leading-relaxed px-2 line-clamp-3 whitespace-pre-line font-medium">
                {profile.profileBio}
              </p>

              {/* Socials */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                {profile.socialLinks?.instagram && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <InstagramIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.whatsapp && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <WhatsappIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.youtube && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <YoutubeIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.website && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <GlobeIcon className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              {/* Link items preview (Signature Linktree Rounded-Full Pill Buttons) */}
              <div className="space-y-2 pt-1">
                {profile.links
                  .filter((l) => l.isActive)
                  .map((link, idx, arr) => {
                    const prevLink = idx > 0 ? arr[idx - 1] : null;
                    const showHeader = link.group && (!prevLink || prevLink.group !== link.group);
                    return (
                      <React.Fragment key={link.id}>
                        {showHeader && (
                          <div className="text-[10px] font-bold text-[#362630] pt-1 pb-0.5 tracking-tight text-center">
                            {link.group}
                          </div>
                        )}
                        <div
                          className={`w-full min-h-[46px] bg-white rounded-full shadow-xs px-2 py-1.5 flex items-center justify-between text-center relative border transition-all ${
                            link.isHighlighted
                              ? 'border-rose-400 ring-1 ring-rose-300'
                              : 'border-black/5'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-full bg-[#f5e1e4] flex items-center justify-center overflow-hidden flex-shrink-0 border border-black/5">
                            {link.thumbnailUrl ? (
                              <img
                                src={link.thumbnailUrl}
                                alt=""
                                className="w-full h-full object-cover rounded-full"
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-[#362630]">
                                {link.title.charAt(0)}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 px-2 text-center">
                            <span className="text-[11px] font-semibold text-[#362630] line-clamp-1 leading-tight tracking-tight">
                              {link.title}
                            </span>
                          </div>
                          <div className="w-6 h-6 flex items-center justify-center text-[#362630]/60 flex-shrink-0">
                            <span className="text-xs">⋮</span>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
              </div>

              <div className="pt-3 text-[9px] font-semibold text-[#362630]/60">
                Ek Duje Ke Liye • by Manish Vaghasiya
              </div>
            </div>
          </div>
        </div>
    </>
  );
}
