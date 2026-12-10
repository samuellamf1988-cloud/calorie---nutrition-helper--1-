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
  ArrowRight,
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
    <div className="bento-card rounded-[32px] p-10 sm:p-14 text-center max-w-xl mx-auto my-10 animate-editorial-in">
      <div className="h-16 w-16 rounded-2xl bg-[#17342A] text-[#E9F3EC] flex items-center justify-center mx-auto mb-5 shadow-md shadow-[#17342A]/20">
        <Leaf className="h-7 w-7" />
      </div>
      <p className="editorial-eyebrow text-[#D4663A] mb-2">WELCOME TO NUTRIPULSE</p>
      <h2 className="font-editorial text-3xl font-bold text-[#17342A]">
        {translations.noProfileSelected}
      </h2>
      <p className="text-sm text-[#6E6C64] mt-3 leading-relaxed max-w-md mx-auto">
        {translations.noProfileHeroDesc}
      </p>
      <button
        type="button"
        onClick={() => setActiveTab('profiles')}
        className="mt-7 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#17342A] text-[#F9F6EE] font-semibold text-sm hover:bg-[#234B3D] shadow-md shadow-[#17342A]/20 transition cursor-pointer"
      >
        {translations.createFirstProfile}
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-30 bg-[#F6F3EC]/80 backdrop-blur-xl border-b border-[#E8E1D3]/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-3">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab(activeProfile ? 'dashboard' : 'profiles')}
            className="flex items-center gap-3 cursor-pointer shrink-0 group"
          >
            <div className="h-10 w-10 rounded-2xl bg-[#17342A] text-[#E9F3EC] flex items-center justify-center shadow-sm shadow-[#17342A]/20 group-hover:scale-105 transition">
              <Leaf className="h-5 w-5" />
            </div>
            <div className="text-left">
              <span className="block font-editorial text-lg font-bold text-[#17342A] leading-none tracking-tight">
                {translations.appName}
              </span>
              <span className="hidden sm:block text-[11px] text-[#7A776E] font-medium mt-1">
                {translations.appTagline}
              </span>
            </div>
          </button>

          {/* Desktop Floating Pill Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-[#EDE8DC]/85 border border-[#E2DACA] p-1.5 rounded-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-[#17342A] text-[#F9F6EE] shadow-sm'
                      : 'text-[#595B55] hover:text-[#17342A]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {profiles.length > 1 && (
              <select
                value={activeProfileId || ''}
                onChange={(e) => setActiveProfileId(e.target.value)}
                aria-label={translations.navProfiles}
                className="hidden sm:block max-w-[132px] truncate px-3.5 py-2 rounded-full bg-[#FDFBF7] text-[#17342A] text-xs font-semibold border border-[#E2DACA] hover:border-[#C9BEA8] outline-none cursor-pointer transition"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                apiKeyStatus.source !== 'none'
                  ? 'bg-[#E8F2EC] text-[#1D5441] border-[#CBE0D4] hover:bg-[#DCECE2]'
                  : 'bg-[#FBF0E6] text-[#B4532A] border-[#EED5C1] hover:bg-[#F7E5D5]'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {apiKeyStatus.source !== 'none'
                  ? translations.apiConfigured
                  : translations.apiNotConfigured}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
              className="px-3.5 py-2 rounded-full bg-[#FDFBF7] border border-[#E2DACA] hover:border-[#C9BEA8] text-[#17342A] text-xs font-bold transition cursor-pointer"
              aria-label="Toggle language"
            >
              {translations.languageSwitch}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="p-2.5 rounded-full bg-[#FDFBF7] border border-[#E2DACA] text-[#595B55] hover:text-[#17342A] hover:border-[#C9BEA8] transition cursor-pointer"
              aria-label={translations.settingsTitle}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 pb-28 md:pb-12 space-y-6">
        {apiKeyStatus.source === 'none' && (activeTab === 'food' || activeTab === 'advisor') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#FBF2E7] border border-[#EBD4BC] text-[#7A3E1E] text-xs animate-editorial-in">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#D4663A] shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-relaxed">{translations.missingApiKeyBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="px-4 py-1.5 rounded-full bg-[#D4663A] text-white font-semibold hover:bg-[#BC552C] transition cursor-pointer self-start sm:self-auto shrink-0"
            >
              {translations.openApiSettings}
            </button>
          </div>
        )}

        <div key={activeTab} className="animate-editorial-in">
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
        </div>
      </main>

      {/* Subtle Editorial Footer */}
      <footer className="hidden md:block border-t border-[#E8E1D3]/70 py-5 text-center text-xs text-[#8C887E]">
        <a
          href="https://ai.google.dev/gemini-api/docs/billing"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#17342A] transition"
        >
          {translations.apiBillingLink}
          <ExternalLink className="h-3 w-3" />
        </a>
      </footer>

      {/* Mobile Floating Dock Navigation */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-30 bg-[#17342A]/95 backdrop-blur-lg border border-white/10 rounded-full px-2 py-1.5 shadow-xl shadow-[#17342A]/25 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                isActive ? 'bg-[#F6F3EC] text-[#17342A]' : 'text-[#BDD0C5]'
              }`}
            >
              <Icon className="h-4 w-4" />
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
