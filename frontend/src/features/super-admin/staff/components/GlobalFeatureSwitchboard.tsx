'use client';

import React, { useState, useMemo } from 'react';
import { FeatureCatalogItem, staffUsersApi } from '../../../../services/admin/staffUsersApi';
import { getFeatureIcon } from './featureIcons';
import { SearchIcon, SparklesIcon, Trash2Icon, ShieldCheckIcon } from '../../../../components/Icons';
import toast from 'react-hot-toast';

interface GlobalFeatureSwitchboardProps {
  featureCatalog: FeatureCatalogItem[];
  globalFeatureFlags: Record<string, boolean>;
  roleFeatureTemplates: Record<string, Record<string, boolean>>;
  customFeatureDefinitions: FeatureCatalogItem[];
  onUpdated: () => Promise<void> | void;
}

const CATEGORIES = [
  'Core Desk',
  'Operations',
  'Audience & Growth',
  'WhatsApp',
  'Finance & Admin',
  'Granular Actions'
];

export const GlobalFeatureSwitchboard: React.FC<GlobalFeatureSwitchboardProps> = ({
  featureCatalog,
  globalFeatureFlags,
  roleFeatureTemplates,
  customFeatureDefinitions,
  onUpdated
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Add Custom Feature Flag form state
  const [customKey, setCustomKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customCategory, setCustomCategory] = useState('Operations');
  const [customKind, setCustomKind] = useState<'module' | 'action'>('module');
  const [customDesc, setCustomDesc] = useState('');
  const [customStaffDefault, setCustomStaffDefault] = useState(false);
  const [customAdminDefault, setCustomAdminDefault] = useState(true);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    featureCatalog.forEach((f) => set.add(f.category || 'Operations'));
    return ['ALL', ...Array.from(set)];
  }, [featureCatalog]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return featureCatalog.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [featureCatalog, selectedCategory, search]);

  const handleToggleGlobalFlag = async (key: string) => {
    const current = globalFeatureFlags[key] !== false;
    const nextValue = !current;
    setBusyKey(`global:${key}`);
    const tid = toast.loading(`${nextValue ? 'Enabling' : 'Disabling'} "${key}" globally in production...`);
    try {
      await staffUsersApi.updateFeatureConfig({
        globalFeatureFlags: { ...globalFeatureFlags, [key]: nextValue }
      });
      toast.success(
        `"${key}" turned ${nextValue ? 'ON' : 'OFF'} globally across production.`,
        { id: tid }
      );
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update global switchboard', { id: tid });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleRoleTemplate = async (
    roleKey: 'STAFF' | 'EVENT_ADMIN',
    featureKey: string,
    defaultVal: boolean
  ) => {
    const currentRoleMap = roleFeatureTemplates[roleKey] || {};
    const current =
      typeof currentRoleMap[featureKey] === 'boolean' ? currentRoleMap[featureKey] : defaultVal;
    const nextVal = !current;

    setBusyKey(`tpl:${roleKey}:${featureKey}`);
    try {
      await staffUsersApi.updateFeatureConfig({
        roleFeatureTemplates: {
          ...roleFeatureTemplates,
          [roleKey]: {
            ...currentRoleMap,
            [featureKey]: nextVal
          }
        }
      });
      toast.success(`${roleKey === 'STAFF' ? 'Karna' : 'Vidura'} template default updated.`);
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update role template');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateCustomFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedKey = customKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!normalizedKey || normalizedKey.length < 2) {
      toast.error('Please enter a valid feature key (e.g. photo_booth_export).');
      return;
    }
    if (!customLabel.trim()) {
      toast.error('Please enter a display label for the feature.');
      return;
    }
    if (featureCatalog.some((f) => f.key === normalizedKey)) {
      toast.error(`Feature key "${normalizedKey}" already exists in the catalog.`);
      return;
    }

    setCreatingCustom(true);
    const tid = toast.loading('Registering dynamic feature flag in production...');
    try {
      const nextCustomList: FeatureCatalogItem[] = [
        ...customFeatureDefinitions,
        {
          key: normalizedKey,
          label: customLabel.trim(),
          category: customCategory,
          kind: customKind,
          icon: customKind === 'action' ? 'CheckCircleIcon' : 'SparklesIcon',
          description: customDesc.trim(),
          defaultByRole: {
            STAFF: customStaffDefault,
            EVENT_ADMIN: customAdminDefault,
            SUPER_ADMIN: true
          },
          isCustom: true
        }
      ];

      await staffUsersApi.updateFeatureConfig({
        customFeatureDefinitions: nextCustomList,
        globalFeatureFlags: { ...globalFeatureFlags, [normalizedKey]: true }
      });

      toast.success(`Custom feature "${customLabel.trim()}" is now live in the Switchboard!`, {
        id: tid
      });
      setCustomKey('');
      setCustomLabel('');
      setCustomDesc('');
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add custom feature', { id: tid });
    } finally {
      setCreatingCustom(false);
    }
  };

  const handleRemoveCustomFeature = async (key: string) => {
    setBusyKey(`del:${key}`);
    const tid = toast.loading(`Removing custom feature "${key}"...`);
    try {
      const nextCustomList = customFeatureDefinitions.filter((f) => f.key !== key);
      await staffUsersApi.updateFeatureConfig({
        customFeatureDefinitions: nextCustomList
      });
      toast.success(`Removed custom feature "${key}".`, { id: tid });
      await onUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove custom feature', { id: tid });
    } finally {
      setBusyKey(null);
    }
  };

  const enabledCount = featureCatalog.filter((f) => globalFeatureFlags[f.key] !== false).length;

  return (
    <div className="space-y-6">
      {/* Header Explanation Banner */}
      <div className="bg-gradient-to-r from-purple-900 to-indigo-900 rounded-2xl p-5 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/15 text-purple-100 text-[11px] font-bold uppercase tracking-wider">
              <ShieldCheckIcon className="w-3.5 h-3.5" />
              Live Production Feature Kill-Switch &amp; Role Templates
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              Dynamic Platform Feature Switchboard ({enabledCount}/{featureCatalog.length} Active)
            </h3>
            <p className="text-xs sm:text-sm text-purple-100/90 max-w-3xl">
              Stored in MongoDB settings and evaluated on every API request &amp; portal route in real time. Turn any module
              (including Book Orders, Finance, WhatsApp Broadcasts, or CSV Exports) ON/OFF across production with zero code deploy.
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-purple-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All Features' : cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search module or action key..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      {/* Global Switchboard Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filteredCatalog.map((item) => {
          const isGlobalOn = globalFeatureFlags[item.key] !== false;
          const staffDefault =
            typeof roleFeatureTemplates?.STAFF?.[item.key] === 'boolean'
              ? roleFeatureTemplates.STAFF[item.key]
              : Boolean(item.defaultByRole?.STAFF);
          const adminDefault =
            typeof roleFeatureTemplates?.EVENT_ADMIN?.[item.key] === 'boolean'
              ? roleFeatureTemplates.EVENT_ADMIN[item.key]
              : Boolean(item.defaultByRole?.EVENT_ADMIN);

          const IconComponent = getFeatureIcon(item.icon);

          return (
            <div
              key={item.key}
              className={`rounded-2xl border p-4 transition-all bg-white flex flex-col justify-between gap-3 ${
                isGlobalOn ? 'border-slate-200' : 'border-rose-300 bg-rose-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      isGlobalOn ? 'bg-purple-50 text-purple-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h4 className="text-sm font-bold text-slate-900">{item.label}</h4>
                      {item.isCustom && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                          CUSTOM
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{item.key}</p>
                    {item.description && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.isCustom && (
                    <button
                      type="button"
                      disabled={busyKey === `del:${item.key}`}
                      onClick={() => handleRemoveCustomFeature(item.key)}
                      title="Delete custom feature"
                      className="min-h-[36px] p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyKey === `global:${item.key}`}
                    onClick={() => handleToggleGlobalFlag(item.key)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      isGlobalOn
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                    }`}
                  >
                    {busyKey === `global:${item.key}` ? '...' : isGlobalOn ? 'Global ON' : 'Global OFF'}
                  </button>
                </div>
              </div>

              {/* Default Template Toggles for New Accounts */}
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-500">Default on New Account:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `tpl:STAFF:${item.key}`}
                    onClick={() => handleToggleRoleTemplate('STAFF', item.key, Boolean(item.defaultByRole?.STAFF))}
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                      staffDefault
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    Karna: {staffDefault ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `tpl:EVENT_ADMIN:${item.key}`}
                    onClick={() =>
                      handleToggleRoleTemplate('EVENT_ADMIN', item.key, Boolean(item.defaultByRole?.EVENT_ADMIN))
                    }
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                      adminDefault
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : 'bg-slate-50 text-slate-500 border-slate-200'
                    }`}
                  >
                    Vidura: {adminDefault ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Custom Dynamic Flag in Production */}
      <form
        onSubmit={handleCreateCustomFeature}
        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-purple-50 text-purple-700">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Register New Dynamic Plug &amp; Play Feature Flag
            </h4>
            <p className="text-xs text-slate-500">
              Add a custom module or micro-permission key in production without editing code. Immediately appears on every team member&apos;s switchboard.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Feature Key (slug)</label>
            <input
              type="text"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              placeholder="e.g. backstage_wristbands"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Display Label</label>
            <input
              type="text"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="e.g. Backstage Wristbands"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kind</label>
            <select
              value={customKind}
              onChange={(e) => setCustomKind(e.target.value === 'action' ? 'action' : 'module')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="module">Portal Module</option>
              <option value="action">Granular Action</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={customDesc}
            onChange={(e) => setCustomDesc(e.target.value)}
            placeholder="Optional description of what this toggle unlocks..."
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={customStaffDefault}
                onChange={(e) => setCustomStaffDefault(e.target.checked)}
                className="rounded text-purple-700"
              />
              Karna Default ON
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={customAdminDefault}
                onChange={(e) => setCustomAdminDefault(e.target.checked)}
                className="rounded text-purple-700"
              />
              Vidura Default ON
            </label>
            <button
              type="submit"
              disabled={creatingCustom}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold disabled:opacity-50"
            >
              {creatingCustom ? 'Adding...' : '+ Add Feature Flag'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
