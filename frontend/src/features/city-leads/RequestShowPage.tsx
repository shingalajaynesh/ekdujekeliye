'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { VipHeader } from '@/features/vip-entry/components/VipHeader';
import { VipFooter } from '@/features/vip-entry/components/VipFooter';
import { SharedCoupleFormFields } from '@/components/forms/SharedCoupleFormFields';
import { LuxurySelect, SelectOption } from '@/components/LuxurySelect';
import { cityLeadApi } from '@/services/cityLeadApi';
import {
  CITIES_BY_STATE,
  INDIAN_STATES,
  OTHER_CITY_SENTINEL
} from '@/constants/locations';
import {
  PublicActiveCityEvent,
  PublicCityLeadOptions,
  SubmitCityLeadResponse
} from '@/types/cityLeads';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  ExternalLinkIcon,
  MapPinIcon,
  RefreshCwIcon,
  SparklesIcon,
  WhatsappIcon
} from '@/components/Icons';

interface RequestShowPageProps {
  initialOptions?: PublicCityLeadOptions | null;
}

function normalizeCityLookupKey(value: string): string {
  const cleaned = String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return '';
  if (cleaned === 'amdavad' || cleaned === 'ahemdabad' || cleaned === 'ahmadabad') return 'ahmedabad';
  if (cleaned === 'baroda') return 'vadodara';
  if (cleaned === 'bangalore') return 'bengaluru';
  if (cleaned === 'bombay') return 'mumbai';
  return cleaned;
}

export function RequestShowPage({ initialOptions = null }: RequestShowPageProps) {
  const [statesList, setStatesList] = useState<string[]>(
    initialOptions?.states?.length ? initialOptions.states : [...INDIAN_STATES]
  );
  const [citiesByState, setCitiesByState] = useState<Record<string, string[]>>(
    initialOptions?.citiesByState || CITIES_BY_STATE
  );
  const [activeEventsByCity, setActiveEventsByCity] = useState<Record<string, PublicActiveCityEvent[]>>(
    initialOptions?.activeEventsByCity || {}
  );

  // Location selection
  const [selectedState, setSelectedState] = useState<string>('Gujarat');
  const [selectedCityOption, setSelectedCityOption] = useState<string>('');
  const [customCity, setCustomCity] = useState<string>('');

  // Shared Couple Fields
  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);

  // Optional tracking & honeypot
  const [utmParams, setUtmParams] = useState({ utmSource: '', utmMedium: '', utmCampaign: '' });
  const [honeypotWebsite, setHoneypotWebsite] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [submittedResult, setSubmittedResult] = useState<SubmitCityLeadResponse | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      setUtmParams({
        utmSource: params.get('utm_source') || '',
        utmMedium: params.get('utm_medium') || '',
        utmCampaign: params.get('utm_campaign') || ''
      });
    }

    if (!initialOptions) {
      cityLeadApi
        .getOptions()
        .then((res) => {
          if (res.states?.length) setStatesList(res.states);
          if (res.citiesByState) setCitiesByState(res.citiesByState);
          if (res.activeEventsByCity) setActiveEventsByCity(res.activeEventsByCity);
        })
        .catch(() => {
          // Safe static fallback already initialized
        });
    }
  }, [initialOptions]);

  const availableCities = useMemo(
    () => citiesByState[selectedState] || [],
    [citiesByState, selectedState]
  );

  const requiresCustomCityInput =
    availableCities.length === 0 || selectedCityOption === OTHER_CITY_SENTINEL;

  const effectiveCityDisplay = useMemo(() => {
    if (requiresCustomCityInput) return customCity.trim();
    return selectedCityOption.trim();
  }, [requiresCustomCityInput, customCity, selectedCityOption]);

  const matchingLiveEvents = useMemo(() => {
    const cityKey = normalizeCityLookupKey(effectiveCityDisplay);
    if (!cityKey) return [];
    return activeEventsByCity[cityKey] || [];
  }, [activeEventsByCity, effectiveCityDisplay]);

  const stateSelectOptions: SelectOption[] = useMemo(
    () =>
      statesList.map((st) => ({
        value: st,
        label: st
      })),
    [statesList]
  );

  const citySelectOptions: SelectOption[] = useMemo(() => {
    const items: SelectOption[] = availableCities.map((cityName) => {
      const hasLiveEvent = Boolean(activeEventsByCity[normalizeCityLookupKey(cityName)]?.length);
      return {
        value: cityName,
        label: cityName,
        badge: hasLiveEvent ? 'Live Show' : undefined
      };
    });
    items.push({
      value: OTHER_CITY_SENTINEL,
      label: 'Other City (મારું શહેર ટાઈપ કરો)'
    });
    return items;
  }, [availableCities, activeEventsByCity]);

  const handleStateChange = (nextState: string) => {
    setSelectedState(nextState);
    const nextCities = citiesByState[nextState] || [];
    setSelectedCityOption(nextCities.length === 0 ? OTHER_CITY_SENTINEL : '');
    setCustomCity('');
    setErrorMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedState) {
      setErrorMessage('કૃપા કરીને તમારું રાજ્ય (State) પસંદ કરો.');
      return;
    }

    if (!effectiveCityDisplay || effectiveCityDisplay.length < 2) {
      setErrorMessage('કૃપા કરીને તમારું શહેર (City Name) પસંદ કરો અથવા ટાઈપ કરો.');
      return;
    }

    if (!husbandName.trim() || !wifeName.trim() || !surname.trim()) {
      setErrorMessage('કૃપા કરીને પતિ, પત્ની અને અટકની સંપૂર્ણ વિગત ભરો.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
      setErrorMessage('કૃપા કરીને માન્ય 10-આંકડાનો વોટ્સએપ મોબાઇલ નંબર દાખલ કરો.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await cityLeadApi.submitLead({
        husbandName: husbandName.trim(),
        wifeName: wifeName.trim(),
        surname: surname.trim(),
        phoneNumber,
        state: selectedState,
        city: requiresCustomCityInput ? OTHER_CITY_SENTINEL : effectiveCityDisplay,
        customCity: requiresCustomCityInput ? effectiveCityDisplay : undefined,
        whatsappOptIn,
        source: 'public_request_show',
        utmSource: utmParams.utmSource,
        utmMedium: utmParams.utmMedium,
        utmCampaign: utmParams.utmCampaign,
        website: honeypotWebsite
      });

      setSubmittedResult(response);
      toast.success('તમારી વિગતો સફળતાપૂર્વક સેવ થઈ ગઈ છે!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(
        msg || 'વિગતો સેવ કરવામાં મુશ્કેલી આવી છે. કૃપા કરીને થોડીવાર પછી ફરી પ્રયાસ કરો.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedResult(null);
    setHusbandName('');
    setWifeName('');
    setSurname('');
    setPhoneNumber('');
    setErrorMessage('');
  };

  const sharePageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/request-show`
      : 'https://www.ekdujekeliye.in/request-show';

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(sharePageUrl);
      setCopiedShareLink(true);
      toast.success('લિંક કોપી થઈ ગઈ છે!');
      setTimeout(() => setCopiedShareLink(false), 2500);
    } catch {
      toast.error('લિંક કોપી કરી શકાઈ નથી.');
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF9F6] text-stone-900 font-sans flex flex-col justify-between selection:bg-rose-500/20 selection:text-rose-900 relative overflow-x-clip">
      {/* Subtle Warm Luxury Ambient Glows */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-70"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 65% 55% at 25% 10%, rgba(254, 205, 211, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 55% 45% at 85% 35%, rgba(254, 243, 199, 0.45) 0%, transparent 70%),
            radial-gradient(ellipse 60% 50% at 10% 85%, rgba(254, 215, 170, 0.35) 0%, transparent 70%)
          `,
          willChange: 'transform',
          transform: 'translateZ(0)'
        }}
      />

      <VipHeader />

      <main className="flex-grow max-w-3xl mx-auto px-4 sm:px-6 py-8 md:py-12 w-full z-10">
        {submittedResult ? (
          <div className="bg-white rounded-3xl border border-rose-200 shadow-lg p-6 sm:p-10 text-center space-y-6 animate-in fade-in duration-300">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircleIcon className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-extrabold uppercase tracking-wider">
                <MapPinIcon className="w-3.5 h-3.5" />
                <span>
                  {submittedResult.lead.city}, {submittedResult.lead.state}
                </span>
              </span>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                {submittedResult.lead.isRepeat
                  ? 'તમારી વિગતો અપડેટ થઈ ગઈ છે!'
                  : 'આભાર! તમારું નામ પ્રાયોરિટી લિસ્ટમાં જોડાઈ ગયું છે'}
              </h1>

              <p className="text-sm sm:text-base text-stone-600 font-medium max-w-xl mx-auto leading-relaxed">
                <strong className="text-stone-900">
                  {submittedResult.lead.husbandName} &amp; {submittedResult.lead.wifeName}{' '}
                  {submittedResult.lead.surname}
                </strong>
                , જ્યારે પણ{' '}
                <strong className="text-rose-700">
                  {submittedResult.lead.city} ({submittedResult.lead.state})
                </strong>{' '}
                માં આગામી &apos;એક દૂજે કે લિયે&apos; શો ખુલશે, ત્યારે તમને સૌથી પહેલા જાણ કરવામાં આવશે.
              </p>
            </div>

            {submittedResult.matchedLiveEvents?.length > 0 && (
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 sm:p-5 text-left space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-sm">
                  <SparklesIcon className="w-4 h-4 shrink-0" />
                  <span>સારા સમાચાર! તમારા શહેરમાં હાલમાં શો ખુલ્લો છે:</span>
                </div>
                <div className="space-y-2">
                  {submittedResult.matchedLiveEvents.map((ev) => {
                    const href =
                      ev.registrationMode === 'external' && ev.externalRegistrationUrl
                        ? ev.externalRegistrationUrl
                        : `/event/${ev.slug}`;
                    const isExternal = href.startsWith('http');
                    return (
                      <a
                        key={ev.id}
                        href={href}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        className="flex items-center justify-between gap-3 bg-white border border-emerald-200 hover:border-emerald-400 rounded-xl p-3 transition-all"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 truncate">{ev.name}</p>
                          <p className="text-xs text-stone-600">
                            {ev.date} • {ev.venue || ev.city}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold shrink-0">
                          <span>બુક કરો</span>
                          <ChevronRightIcon className="w-3.5 h-3.5" />
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Invite friends in same city */}
            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <p className="text-xs sm:text-sm font-bold text-stone-800">
                તમારા શહેરમાં જલ્દી શો આયોજિત થાય તે માટે અન્ય પરિચિત યુગલોને પણ આ લિંક શેર કરો:
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `નમસ્તે! આપણે બધા સાથે મળીને આપણા શહેર ${submittedResult.lead.city} માં શ્રી મનીષ વઘાસિયાના લોકપ્રિય કપલ સેમિનાર 'એક દૂજે કે લિયે' માટે નામ નોંધાવીએ:\n${sharePageUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <WhatsappIcon className="w-4 h-4" />
                  <span>Share on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {copiedShareLink ? <CheckIcon className="w-4 h-4 text-emerald-600" /> : <CopyIcon className="w-4 h-4" />}
                  <span>{copiedShareLink ? 'Link Copied' : 'Copy Form Link'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                બીજા યુગલની વિગતો ઉમેરો (Add Another)
              </button>
              <Link
                href="/links"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Official Events &amp; Links</span>
                <ExternalLinkIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Intro Card */}
            <div className="text-center space-y-2.5 px-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-100/80 border border-rose-200 text-[#881337] text-[11px] font-extrabold uppercase tracking-widest">
                <MapPinIcon className="w-3.5 h-3.5" />
                <span>Upcoming Show Priority Waitlist</span>
              </span>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight leading-tight">
                તમારા શહેરમાં આગામી શો માટે નામ નોંધાવો
              </h1>

              <p className="text-sm sm:text-base text-stone-600 font-medium max-w-2xl mx-auto leading-relaxed">
                તમે જે શહેર અને રાજ્યમાં રહો છો તે પસંદ કરો. જ્યારે પણ તમારા શહેરમાં Mr. Manish Vaghasiya નો{' '}
                <strong className="text-rose-800">Ek Duje Ke Liye</strong> કપલ સેમિનાર આયોજિત થશે, ત્યારે તમને વોટ્સએપ દ્વારા પ્રાથમિક જાણ કરવામાં આવશે.
              </p>
            </div>

            {/* Lead Registration Form Card */}
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-3xl border border-rose-200/80 shadow-lg p-5 sm:p-8 space-y-6"
            >
              {/* Off-screen honeypot input */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="lead-company-website">Website</label>
                <input
                  id="lead-company-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypotWebsite}
                  onChange={(e) => setHoneypotWebsite(e.target.value)}
                />
              </div>

              {/* Section 1: State & City */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-stone-900">
                      ૧. શહેર અને રાજ્ય પસંદ કરો (Location)
                    </h2>
                    <p className="text-xs text-stone-500 font-medium">
                      તમે જે શહેરમાં શો જોવા માંગો છો તે પસંદ કરો
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                    Step 1 of 2
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <LuxurySelect
                      label="રાજ્ય (State) *"
                      value={selectedState}
                      onChange={handleStateChange}
                      options={stateSelectOptions}
                      placeholder="રાજ્ય પસંદ કરો..."
                      searchable
                      variant="outline"
                    />
                  </div>

                  <div>
                    {availableCities.length > 0 ? (
                      <LuxurySelect
                        label="શહેર (City) *"
                        value={selectedCityOption}
                        onChange={(val) => {
                          setSelectedCityOption(val);
                          if (val !== OTHER_CITY_SENTINEL) setCustomCity('');
                          setErrorMessage('');
                        }}
                        options={citySelectOptions}
                        placeholder="તમારું શહેર પસંદ કરો..."
                        searchable
                        variant="outline"
                      />
                    ) : (
                      <div>
                        <label
                          htmlFor="city-lead-custom-city"
                          className="block text-[11px] font-extrabold text-stone-600 uppercase tracking-wider mb-1.5"
                        >
                          શહેરનું નામ (City Name) *
                        </label>
                        <input
                          id="city-lead-custom-city"
                          type="text"
                          required
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          placeholder="દા.ત. અમરેલી / દુબઈ / લંડન"
                          className="w-full min-h-[46px] px-3.5 py-2.5 bg-white border border-stone-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium text-stone-900 outline-none transition-all"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {availableCities.length > 0 && selectedCityOption === OTHER_CITY_SENTINEL && (
                  <div className="animate-in fade-in duration-150">
                    <label
                      htmlFor="city-lead-other-city"
                      className="block text-xs font-bold text-stone-700 mb-1.5"
                    >
                      તમારા શહેરનું નામ લખો (Enter Your City Name) *
                    </label>
                    <input
                      id="city-lead-other-city"
                      type="text"
                      required
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      placeholder="દા.ત. કડી / ગોંડલ / ધોરાજી / ઉમરેઠ"
                      className="w-full min-h-[46px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl text-base md:text-sm font-medium text-stone-900 outline-none transition-all"
                    />
                  </div>
                )}

                {/* Live Upcoming Show Helper Banner when matching city already has open bookings */}
                {matchingLiveEvents.length > 0 && (
                  <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <SparklesIcon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-emerald-950 font-semibold">
                        <span className="font-extrabold">સારા સમાચાર!</span>{' '}
                        <strong>{effectiveCityDisplay}</strong> શહેર માટે હાલમાં આગામી શોનું બુકિંગ ખુલ્લું છે. તમે સીધા પાસ બુક કરી શકો છો અથવા નીચે ભવિષ્યના શો માટે નામ નોંધાવી શકો છો:
                      </div>
                    </div>
                    <div className="space-y-2">
                      {matchingLiveEvents.map((ev) => {
                        const href =
                          ev.registrationMode === 'external' && ev.externalRegistrationUrl
                            ? ev.externalRegistrationUrl
                            : `/event/${ev.slug}`;
                        const isExternal = href.startsWith('http');
                        return (
                          <a
                            key={ev.id}
                            href={href}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noopener noreferrer' : undefined}
                            className="flex items-center justify-between gap-3 bg-white border border-emerald-200 hover:border-emerald-400 rounded-xl px-3.5 py-2.5 transition-all"
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-extrabold text-stone-900 truncate">
                                {ev.name}
                              </p>
                              <p className="text-[11px] text-stone-600 flex items-center gap-1 mt-0.5">
                                <CalendarIcon className="w-3 h-3 text-emerald-700 shrink-0" />
                                <span className="truncate">
                                  {ev.date} • {ev.venue || ev.city}
                                </span>
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shrink-0">
                              <span>Book Now</span>
                              <ChevronRightIcon className="w-3 h-3" />
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: Global Shared Couple Form */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-stone-900">
                      ૨. યુગલની વિગતો (Couple Registration Details)
                    </h2>
                    <p className="text-xs text-stone-500 font-medium">
                      આગામી શોની સૌથી પહેલી અપડેટ માટે સાચો વોટ્સએપ નંબર લખો
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                    Step 2 of 2
                  </span>
                </div>

                <SharedCoupleFormFields
                  husbandName={husbandName}
                  setHusbandName={setHusbandName}
                  wifeName={wifeName}
                  setWifeName={setWifeName}
                  surname={surname}
                  setSurname={setSurname}
                  phoneNumber={phoneNumber}
                  setPhoneNumber={setPhoneNumber}
                  showPhotoField={false}
                  whatsappOptIn={whatsappOptIn}
                  setWhatsappOptIn={setWhatsappOptIn}
                  whatsappOptInText="જ્યારે મારા શહેર / રાજ્યમાં આગામી 'એક દૂજે કે લિયે' શો જાહેર થાય ત્યારે મને વોટ્સએપ પર જાણ કરો (WhatsApp Priority Alert Opt-In)."
                  idPrefix="city-lead"
                />
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold"
                >
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#BE123C] to-[#881337] hover:from-[#9F1239] hover:to-[#6D0E2B] disabled:opacity-60 text-white font-extrabold text-sm sm:text-base shadow-md hover:shadow-lg active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <RefreshCwIcon className="w-5 h-5 animate-spin" />
                    <span>નોંધણી થઈ રહી છે...</span>
                  </>
                ) : (
                  <>
                    <span>મારા શહેર માટે નામ નોંધાવો (Notify Me)</span>
                    <ChevronRightIcon className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </main>

      <VipFooter />
    </div>
  );
}
