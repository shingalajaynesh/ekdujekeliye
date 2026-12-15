import React from 'react';
import type { BioLinkProfile } from '../../../types/bioLink';
import { UploadIcon, InstagramIcon, WhatsappIcon, YoutubeIcon, GlobeIcon } from '../../../components/Icons';
import { OFFICIAL_HELPLINE } from '../../../constants/helpline';

export interface BioLinksProfileCardProps {
  profile: BioLinkProfile;
  updateProfileDraft: (next: BioLinkProfile) => void;
  uploadingImageTarget: string | null;
  handleUploadImageFile: (e: React.ChangeEvent<HTMLInputElement, Element>, targetKey: string, onUploaded: (url: string) => void) => void;
  setProfile: React.Dispatch<React.SetStateAction<BioLinkProfile | null>>;
}

export function BioLinksProfileCard({ profile, updateProfileDraft, uploadingImageTarget, handleUploadImageFile, setProfile }: BioLinksProfileCardProps) {
  return (
    <>
          {/* Profile Details Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              <span>Bio Page Header &amp; Social Links</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Profile Title
                </label>
                <input
                  type="text"
                  value={profile.profileTitle}
                  onChange={(e) => updateProfileDraft({ ...profile, profileTitle: e.target.value })}
                  placeholder="Ek Duje Ke Liye"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tagline / Host Name
                </label>
                <input
                  type="text"
                  value={profile.profileTagline}
                  onChange={(e) => updateProfileDraft({ ...profile, profileTagline: e.target.value })}
                  placeholder="by MANISH VAGHASIYA"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            {/* Profile Avatar Upload & Settings */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-12 h-12 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center p-1">
                <img
                  src={profile.avatarUrl || '/logo.png'}
                  alt="Profile Avatar"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer">
                    <UploadIcon className="w-3.5 h-3.5" />
                    <span>{uploadingImageTarget === 'avatar' ? 'Uploading...' : 'Upload Avatar Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImageFile(e, 'avatar', (url) =>
                          updateProfileDraft({ ...profile, avatarUrl: url })
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(profile.autoIncludeLiveEvents)}
                      onChange={(e) =>
                        updateProfileDraft({ ...profile, autoIncludeLiveEvents: e.target.checked })
                      }
                      className="w-3.5 h-3.5 text-rose-600 rounded"
                    />
                    <span>Auto-include live events on sync</span>
                  </label>
                </div>
                <input
                  type="text"
                  value={profile.avatarUrl || ''}
                  onChange={(e) => updateProfileDraft({ ...profile, avatarUrl: e.target.value })}
                  placeholder="/logo.png or uploaded avatar URL"
                  className="w-full px-2.5 py-1 text-[11px] font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Bio Description (Gujarati / Hindi / English)
              </label>
              <textarea
                value={profile.profileBio}
                onChange={(e) => updateProfileDraft({ ...profile, profileBio: e.target.value })}
                rows={2}
                placeholder="એક દૂજે કે લિયે • પતિ-પત્ની વચ્ચે પ્રેમ, વિશ્વાસ અને મધુર સંવાદ કેળવવા માટેનો વિશિષ્ટ સેમિનાર."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 resize-none"
              />
            </div>

            {/* Social Links Row */}
            <div className="pt-2 border-t border-slate-100">
              <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Social Accounts
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                    <InstagramIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, instagram: e.target.value }
                      })
                    }
                    placeholder="https://instagram.com/ekdujekeliye01"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                    <WhatsappIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.whatsapp || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, whatsapp: e.target.value }
                      })
                    }
                    placeholder={OFFICIAL_HELPLINE.wa}
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                    <YoutubeIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.youtube || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, youtube: e.target.value }
                      })
                    }
                    placeholder="https://youtube.com/@manishvaghasiya"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <GlobeIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.website || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, website: e.target.value }
                      })
                    }
                    placeholder="https://www.ekdujekeliye.in"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          </div>
    </>
  );
}
