// App.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import CalorieResultDisplay from './components/CalorieResultDisplay';
import NutritionAdvisor from './components/NutritionAdvisor';
import FoodImageAnalyzer from './components/FoodImageAnalyzer';
import ProfileManager from './components/ProfileManager';
import SettingsModal from './components/SettingsModal';
import { AdviceHistoryItem, FoodLogEntry, Profile } from './types';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { getLocalDateKey } from './services/calorieService';
import {
  createBackupPayload,
  getEffectiveApiKey,
  loadActiveProfileId,
  loadAdviceHistory,
  loadFoodLogs,
  loadProfiles,
  parseBackupPayload,
  saveActiveProfileId,
  saveAdviceHistory,
  saveFoodLogs,
  saveProfiles,
  summarizeDayLogs,
} from './services/storageService';
import {
  Leaf,
  LayoutDashboard,
  Camera,
  Sparkles,
  Users,
  Settings,
  KeyRound,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

type ActiveTab = 'dashboard' | 'food' | 'advisor' | 'profiles';

function AppContent() {
  const { language, translations, setLanguage } = useLanguage();

  const [profiles, setProfiles] = useState<Profile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() =>
    loadActiveProfileId(loadProfiles()),
  );
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>(() => loadFoodLogs());
  const [adviceHistory, setAdviceHistory] = useState<AdviceHistoryItem[]>(() =>
    loadAdviceHistory(),
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    loadProfiles().length > 0 ? 'dashboard' : 'profiles',
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKeyVersion, setApiKeyVersion] = useState(0);

  const apiKeyStatus = useMemo(() => {
    void apiKeyVersion;
    return getEffectiveApiKey();
  }, [apiKeyVersion]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    saveFoodLogs(foodLogs);
  }, [foodLogs]);

  useEffect(() => {
    saveAdviceHistory(adviceHistory);
  }, [adviceHistory]);

  const handleSaveProfile = useCallback((profile: Profile) => {
    setProfiles((prev) => {
      const idx = prev.findIndex((p) => p.id === profile.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = profile;
        return next;
      }
      return [...prev, profile];
    });
    setActiveProfileId(profile.id);
    setActiveTab('dashboard');
  }, []);

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      setProfiles((prev) => {
        const next = prev.filter((p) => p.id !== profileId);
        if (activeProfileId === profileId) {
          setActiveProfileId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeProfileId],
  );

  const handleAddFoodLog = useCallback((entry: Omit<FoodLogEntry, 'id' | 'createdAt'>) => {
    const newEntry: FoodLogEntry = {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setFoodLogs((prev) => [newEntry, ...prev]);
  }, []);

  const handleDeleteFoodLog = useCallback((id: string) => {
    setFoodLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleSaveAdvice = useCallback((record: AdviceHistoryItem) => {
    setAdviceHistory((prev) => [record, ...prev].slice(0, 20));
  }, []);

  const handleDeleteAdvice = useCallback((id: string) => {
    setAdviceHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload = createBackupPayload(profiles, activeProfileId, foodLogs, adviceHistory);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutripulse-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [profiles, activeProfileId, foodLogs, adviceHistory]);

  const handleImportBackup = useCallback((jsonText: string) => {
    const imported = parseBackupPayload(jsonText);
    setProfiles(imported.profiles);
    setActiveProfileId(imported.activeProfileId);
    setFoodLogs(imported.foodLogs);
    setAdviceHistory(imported.adviceHistory);
  }, []);

  const todaySummary = useMemo(() => {
    const today = getLocalDateKey();
    if (!activeProfile) {
      return {
        date: today,
        calories: 0,
        macros: { protein: 0, carbs: 0, fat: 0 },
        count: 0,
      };
    }
    return summarizeDayLogs(foodLogs, activeProfile.id, today);
  }, [activeProfile, foodLogs]);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: translations.navDashboard, icon: LayoutDashboard },
    { id: 'food', label: translations.navFoodLog, icon: Camera },
    { id: 'advisor', label: translations.navAdvisor, icon: Sparkles },
    { id: 'profiles', label: translations.navProfiles, icon: Users },
  ];

  const renderEmptyProfileCta = () => (
    <div className="bg-white rounded-3xl p-10 text-center shadow-xs border border-slate-100 max-w-xl mx-auto my-8">
      <div className="h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
        <Leaf className="h-8 w-8" />
      </div>
      <h2 className="text-2xl font-extrabold text-slate-900">{translations.noProfileSelected}</h2>
      <p className="text-sm text-slate-500 mt-2 leading-relaxed">
        {translations.noProfileHeroDesc}
      </p>
      <button
        type="button"
        onClick={() => setActiveTab('profiles')}
        className="mt-6 px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
      >
        {translations.createFirstProfile}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab(activeProfile ? 'dashboard' : 'profiles')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/20">
              <Leaf className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="block text-base font-extrabold text-slate-900 leading-none">
                {translations.appName}
              </span>
              <span className="hidden sm:block text-[11px] text-slate-400 font-medium mt-0.5">
                {translations.appTagline}
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-2xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Quick Profile Switcher */}
            {profiles.length > 1 && (
              <select
                value={activeProfileId || ''}
                onChange={(e) => setActiveProfileId(e.target.value)}
                aria-label={translations.navProfiles}
                className="hidden sm:block max-w-[130px] truncate px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold border border-transparent hover:border-slate-200 outline-none cursor-pointer"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            {/* API Key Status Button */}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                apiKeyStatus.source !== 'none'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {apiKeyStatus.source !== 'none'
                  ? translations.apiConfigured
                  : translations.apiNotConfigured}
              </span>
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition cursor-pointer"
              aria-label="Toggle language"
            >
              {translations.languageSwitch}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
              aria-label={translations.settingsTitle}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10 space-y-5">
        {/* Missing API Key Soft Banner (only shown on AI views when missing) */}
        {apiKeyStatus.source === 'none' && (activeTab === 'food' || activeTab === 'advisor') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-900 text-xs">
            <div className="flex items-start sm:items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>{translations.missingApiKeyBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition cursor-pointer self-start sm:self-auto shrink-0"
            >
              {translations.openApiSettings}
            </button>
          </div>
        )}

        {activeTab === 'dashboard' &&
          (activeProfile ? (
            <CalorieResultDisplay
              profile={activeProfile}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              foodLogs={foodLogs}
              onDeleteLog={handleDeleteFoodLog}
              onNavigateToLog={() => setActiveTab('food')}
              onNavigateToAdvisor={() => setActiveTab('advisor')}
            />
          ) : (
            renderEmptyProfileCta()
          ))}

        {activeTab === 'food' &&
          (activeProfile ? (
            <FoodImageAnalyzer
              activeProfileId={activeProfile.id}
              selectedDate={selectedDate}
              onAddFoodLog={handleAddFoodLog}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          ) : (
            renderEmptyProfileCta()
          ))}

        {activeTab === 'advisor' &&
          (activeProfile ? (
            <NutritionAdvisor
              profile={activeProfile}
              todaySummary={todaySummary}
              history={adviceHistory}
              onSaveAdvice={handleSaveAdvice}
              onDeleteAdvice={handleDeleteAdvice}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          ) : (
            renderEmptyProfileCta()
          ))}

        {activeTab === 'profiles' && (
          <ProfileManager
            profiles={profiles}
            activeProfile={activeProfile}
            onSelectProfile={(id) => {
              setActiveProfileId(id);
              setActiveTab('dashboard');
            }}
            onSaveProfile={handleSaveProfile}
            onDeleteProfile={handleDeleteProfile}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="hidden md:block border-t border-slate-200/60 py-5 text-center text-xs text-slate-400">
        <a
          href="https://ai.google.dev/gemini-api/docs/billing"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-emerald-600 transition"
        >
          {translations.apiBillingLink}
          <ExternalLink className="h-3 w-3" />
        </a>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                isActive ? 'text-emerald-600 bg-emerald-50/70' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Settings & Backup Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSettingsChanged={() => setApiKeyVersion((v) => v + 1)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

export default App;
