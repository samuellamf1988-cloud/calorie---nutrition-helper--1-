// App.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import CalorieResultDisplay from './components/CalorieResultDisplay';
import NutritionAdvisor from './components/NutritionAdvisor';
import FoodImageAnalyzer from './components/FoodImageAnalyzer';
import ProfileManager from './components/ProfileManager';
import SettingsModal from './components/SettingsModal';
import {
  ActivityLevel,
  AdviceHistoryItem,
  FoodLogEntry,
  Gender,
  NutritionGoal,
  Profile,
} from './types';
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

const GUEST_PROFILE_ID = 'guest';

const createGuestProfile = (language: 'zh' | 'en'): Profile => ({
  id: GUEST_PROFILE_ID,
  name: language === 'zh' ? '游客体验' : 'Guest',
  age: 26,
  gender: Gender.FEMALE,
  height: 165,
  weight: 58,
  activityLevel: ActivityLevel.LIGHTLY_ACTIVE,
  goal: NutritionGoal.MAINTAIN,
  bmr: 1320,
  tdee: 1800,
  dailyCalorieTarget: 1800,
  bmi: 21.3,
  bmiCategory: 'normal',
  macroTargets: {
    protein: 112,
    carbs: 202,
    fat: 60,
  },
});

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
  // 商业化冷启动：无档案时默认直达「拍食测刺客」，拆掉第一道门槛！
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    loadProfiles().length > 0 ? 'dashboard' : 'food',
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [apiKeyVersion, setApiKeyVersion] = useState(0);

  const apiKeyStatus = useMemo(() => {
    void apiKeyVersion;
    return getEffectiveApiKey();
  }, [apiKeyVersion]);

  const savedActiveProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  const isGuest = !savedActiveProfile;
  const effectiveProfile = useMemo(
    () => savedActiveProfile ?? createGuestProfile(language),
    [savedActiveProfile, language],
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
    // 如果用户之前以游客身份记过餐食，新建档案时无缝继承到该档案下
    setFoodLogs((prev) =>
      prev.map((log) =>
        log.profileId === GUEST_PROFILE_ID ? { ...log, profileId: profile.id } : log,
      ),
    );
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
    return summarizeDayLogs(foodLogs, effectiveProfile.id, today);
  }, [effectiveProfile.id, foodLogs]);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'food', label: translations.navFoodLog, icon: Camera },
    { id: 'dashboard', label: translations.navDashboard, icon: LayoutDashboard },
    { id: 'advisor', label: translations.navAdvisor, icon: Sparkles },
    { id: 'profiles', label: translations.navProfiles, icon: Users },
  ];

  const apiButtonLabel =
    apiKeyStatus.source !== 'none'
      ? translations.apiConfigured
      : translations.apiNotConfigured;

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      {/* Editorial Top Header (390px safe & EN nowrap safe) */}
      <header className="sticky top-0 z-30 bg-[#F6F3EC]/85 backdrop-blur-xl border-b border-[#E8E1D3]/80">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-[68px] sm:h-[72px] flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab(isGuest ? 'food' : 'dashboard')}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer min-w-0 shrink group"
          >
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-2xl bg-[#17342A] text-[#E9F3EC] flex items-center justify-center shadow-sm shadow-[#17342A]/20 shrink-0 group-hover:scale-105 transition">
              <Leaf className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="text-left min-w-0">
              <span className="block font-editorial text-base sm:text-lg font-bold text-[#17342A] leading-none tracking-tight truncate">
                {translations.appName}
              </span>
              <span className="hidden lg:block text-[11px] text-[#7A776E] font-medium mt-1 truncate">
                {translations.appTagline}
              </span>
            </div>
          </button>

          {/* Desktop Floating Pill Navigation */}
          <nav className="hidden md:flex items-center gap-1 bg-[#EDE8DC]/85 border border-[#E2DACA] p-1 rounded-full shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 lg:px-4 py-2 rounded-full text-xs lg:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    isActive
                      ? 'bg-[#17342A] text-[#F9F6EE] shadow-sm'
                      : 'text-[#595B55] hover:text-[#17342A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 lg:h-4 lg:w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls (compact on 390px so gear icon never clips) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {profiles.length > 1 && (
              <select
                value={activeProfileId || ''}
                onChange={(e) => setActiveProfileId(e.target.value)}
                aria-label={translations.navProfiles}
                className="hidden sm:block max-w-[116px] truncate px-3 py-2 rounded-full bg-[#FDFBF7] text-[#17342A] text-xs font-semibold border border-[#E2DACA] hover:border-[#C9BEA8] outline-none cursor-pointer transition"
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
              aria-label={apiButtonLabel}
              title={apiButtonLabel}
              className={`inline-flex items-center justify-center gap-1.5 p-2 sm:px-3.5 sm:py-2 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition cursor-pointer ${
                apiKeyStatus.source !== 'none'
                  ? 'bg-[#E8F2EC] text-[#1D5441] border-[#CBE0D4] hover:bg-[#DCECE2]'
                  : 'bg-[#FBF0E6] text-[#B4532A] border-[#EED5C1] hover:bg-[#F7E5D5]'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{apiButtonLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
              className="px-2.5 sm:px-3.5 py-2 rounded-full bg-[#FDFBF7] border border-[#E2DACA] hover:border-[#C9BEA8] text-[#17342A] text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer"
              aria-label={language === 'zh' ? 'Switch to English' : '切换到简体中文'}
            >
              {translations.languageSwitch}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 sm:p-2.5 rounded-full bg-[#FDFBF7] border border-[#E2DACA] text-[#595B55] hover:text-[#17342A] hover:border-[#C9BEA8] shrink-0 transition cursor-pointer"
              aria-label={translations.settingsTitle}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-7 pb-28 md:pb-12 space-y-5">
        {/* Soft Guest Mode Prompt on Dashboard / Advisor */}
        {isGuest && (activeTab === 'dashboard' || activeTab === 'advisor') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#E8F2EC] border border-[#CBE0D4] text-[#17342A] text-xs animate-editorial-in">
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-[#2E6B55] shrink-0" />
              <span className="font-semibold">{translations.guestModeBadge}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profiles')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#17342A] text-[#F9F6EE] font-semibold hover:bg-[#234B3D] transition cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
            >
              {translations.guestProfilePromptBtn}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Missing API Key Soft Banner (only on Advisor or Food when missing) */}
        {apiKeyStatus.source === 'none' && (activeTab === 'food' || activeTab === 'advisor') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#FBF2E7] border border-[#EBD4BC] text-[#7A3E1E] text-xs animate-editorial-in">
            <div className="flex items-start sm:items-center gap-2.5">
              <AlertCircle className="h-4 w-4 text-[#D4663A] shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-relaxed">{translations.missingApiKeyBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="px-4 py-1.5 rounded-full bg-[#D4663A] text-white font-semibold hover:bg-[#BC552C] transition cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
            >
              {translations.openApiSettings}
            </button>
          </div>
        )}

        <div key={activeTab} className="animate-editorial-in">
          {activeTab === 'food' && (
            <FoodImageAnalyzer
              activeProfileId={effectiveProfile.id}
              isGuest={isGuest}
              selectedDate={selectedDate}
              onAddFoodLog={handleAddFoodLog}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onNavigateToProfiles={() => setActiveTab('profiles')}
            />
          )}

          {activeTab === 'dashboard' && (
            <CalorieResultDisplay
              profile={effectiveProfile}
              selectedDate={selectedDate}
              onChangeDate={setSelectedDate}
              foodLogs={foodLogs}
              onDeleteLog={handleDeleteFoodLog}
              onNavigateToLog={() => setActiveTab('food')}
              onNavigateToAdvisor={() => setActiveTab('advisor')}
            />
          )}

          {activeTab === 'advisor' && (
            <NutritionAdvisor
              profile={effectiveProfile}
              todaySummary={todaySummary}
              history={adviceHistory}
              onSaveAdvice={handleSaveAdvice}
              onDeleteAdvice={handleDeleteAdvice}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          )}

          {activeTab === 'profiles' && (
            <ProfileManager
              profiles={profiles}
              activeProfile={savedActiveProfile}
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
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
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
