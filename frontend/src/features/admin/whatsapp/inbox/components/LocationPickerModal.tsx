import React, { useEffect, useState } from 'react';
import { Program } from '@/types/event';
import { MapPinIcon, XIcon, CompassIcon, SendIcon } from '@/components/Icons';
import { parseLocationFromText } from '../utils/locationParser';
import toast from 'react-hot-toast';

interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendLocation: (payload: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
  }) => Promise<void>;
  activeEvent?: Program | null;
  sending?: boolean;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  onClose,
  onSendLocation,
  activeEvent,
  sending = false
}) => {
  const [mapsInput, setMapsInput] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (activeEvent) {
      setName(activeEvent.name || 'Ek Duje Ke Liye Venue');
      setAddress(activeEvent.venue || '');
      const eventCoords = parseLocationFromText((activeEvent as any).mapUrl || (activeEvent as any).googleMapsUrl || '');
      if (eventCoords) {
        setLatitude(String(eventCoords.latitude));
        setLongitude(String(eventCoords.longitude));
      }
    }
  }, [isOpen, activeEvent]);

  if (!isOpen) return null;

  const handleMapsUrlChange = (val: string) => {
    setMapsInput(val);
    const parsed = parseLocationFromText(val);
    if (parsed) {
      setLatitude(String(parsed.latitude));
      setLongitude(String(parsed.longitude));
    }
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        if (!name.trim()) setName('Shared Location');
        setLocatingGps(false);
        toast.success('GPS coordinates captured!');
      },
      err => {
        setLocatingGps(false);
        toast.error(err.message || 'Location permission denied.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      toast.error('Please enter valid latitude & longitude or paste a Google Maps pin URL.');
      return;
    }
    await onSendLocation({
      latitude: lat,
      longitude: lng,
      name: name.trim() || undefined,
      address: address.trim() || undefined
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl overflow-hidden animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-[#F5F2EB] border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <MapPinIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-stone-900">Share WhatsApp Location Pin</h3>
              <p className="text-[11px] text-stone-500">Sends interactive map pin directly on WhatsApp</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-500 hover:bg-stone-200/70 cursor-pointer"
            aria-label="Close location modal"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleUseCurrentGps}
              disabled={locatingGps}
              className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 min-h-[40px]"
            >
              <CompassIcon className="w-3.5 h-3.5" />
              <span>{locatingGps ? 'Capturing GPS...' : 'Use Current GPS'}</span>
            </button>

            {activeEvent?.venue && (
              <button
                type="button"
                onClick={() => {
                  setName(activeEvent.name || 'Event Venue');
                  setAddress(activeEvent.venue || '');
                }}
                className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 text-xs font-bold cursor-pointer min-h-[40px]"
              >
                Prefill Event Venue Name
              </button>
            )}
          </div>

          <div>
            <label className="text-[11px] font-bold text-stone-700 block mb-1">
              Paste Google Maps Link or &ldquo;lat, lng&rdquo;
            </label>
            <input
              type="text"
              value={mapsInput}
              onChange={e => handleMapsUrlChange(e.target.value)}
              placeholder="https://maps.google.com/?q=21.1702,72.8311 or 21.1702, 72.8311"
              className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-base sm:text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#881337]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-stone-700 block mb-1">Latitude *</label>
              <input
                type="text"
                inputMode="decimal"
                value={latitude}
                onChange={e => setLatitude(e.target.value)}
                placeholder="21.1702"
                required
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#881337]"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-stone-700 block mb-1">Longitude *</label>
              <input
                type="text"
                inputMode="decimal"
                value={longitude}
                onChange={e => setLongitude(e.target.value)}
                placeholder="72.8311"
                required
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-xs font-mono focus:outline-none focus:ring-1 focus:ring-[#881337]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-stone-700 block mb-1">Place Title</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Sardar Patel Smruti Bhavan"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#881337]"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-stone-700 block mb-1">Street / City Address</label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Full venue address (optional)"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-base sm:text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#881337]"
            />
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2.5 rounded-xl bg-[#881337] hover:bg-[#70102d] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[44px]"
            >
              <SendIcon className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send Location Pin'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
