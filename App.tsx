// App.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import CalorieResultDisplay from './components/CalorieResultDisplay';
import NutritionAdvisor from './components/NutritionAdvisor';
import FoodImageAnalyzer from './components/FoodImageAnalyzer';
import ProfileManager from './components/ProfileManager';
import SettingsModal from './components/SettingsModal';
import {
  LiquidPillGroup,
  MorphMenuIcon,
  RippleButton,
} from './components/MotionPrimitives';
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
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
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
    <div className="relative min-h-screen w-full flex flex-col items-center sm:py-6 sm:px-4 overflow-x-hidden bg-white">
      {/* 极简纯净白色外围微光 (参考图风格：极淡暖杏微光烘托纯白 App 画面) */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-[420px] w-[520px] rounded-full bg-[#FFEEDB]/50 blur-[110px]" />
      </div>

      {/* 手机 App 竖屏画布：极净 Apple 浅灰白背景 (#F7F8FA) + 纯白玻璃卡片 */}
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-[840px] sm:rounded-[44px] iphone-shell bg-[#F7F8FA] flex flex-col relative">
        {/* iOS 风格极简纯白毛玻璃顶栏 */}
        <header className="sticky top-0 z-30 bg-white/88 backdrop-blur-2xl border-b border-[#ECEEF2] sm:rounded-t-[44px]">
          <div className="px-4 h-[60px] flex items-center justify-between gap-2">
            {/* Brand Mark */}
            <button
              type="button"
              onClick={() => setActiveTab(isGuest ? 'food' : 'dashboard')}
              className="flex items-center gap-2.5 cursor-pointer min-w-0 shrink group"
            >
              <div className="h-9 w-9 rounded-[12px] bg-gradient-to-br from-[#EE825A] to-[#D95B34] text-white flex items-center justify-center shadow-sm shadow-[#E06D44]/30 shrink-0 group-hover:scale-105 transition">
                <Leaf className="h-4 w-4" />
              </div>
              <div className="text-left min-w-0">
                <span className="block font-editorial text-[16px] font-bold text-[#2D231E] leading-none tracking-tight truncate">
                  {translations.appName}
                </span>
                <span className="block text-[10px] text-[#7D6E66] font-medium mt-0.5 truncate">
                  {isGuest ? translations.guestModeBadge : savedActiveProfile?.name || translations.appTagline}
                </span>
              </div>
            </button>

            {/* Right Compact Apple Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label={apiButtonLabel}
                title={apiButtonLabel}
                className={`inline-flex items-center justify-center p-2 rounded-full border transition cursor-pointer spring-press ${
                  apiKeyStatus.source !== 'none'
                    ? 'bg-white/75 text-[#E06D44] border-white/90'
                    : 'bg-[#FBF0E6]/90 text-[#C45125] border-[#F5D6C6]'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
                className="px-2.5 py-1.5 rounded-full bg-white/75 border border-white/90 text-[#2D231E] text-[11px] font-bold whitespace-nowrap shrink-0 transition cursor-pointer spring-press"
                aria-label={language === 'zh' ? 'Switch to English' : '切换到简体中文'}
              >
                {translations.languageSwitch}
              </button>

              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen((v) => !v)}
                className="p-2 rounded-full bg-white/75 border border-white/90 text-[#2D231E] shrink-0 transition cursor-pointer spring-press"
                aria-label={isMobileDrawerOpen ? translations.close : translations.settingsTitle}
                aria-expanded={isMobileDrawerOpen}
              >
                <MorphMenuIcon isOpen={isMobileDrawerOpen} className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Workspace (手机 App 单列流，底部留足悬浮 Tab Bar 空间) */}
        <main className="flex-1 w-full px-4 py-4 pb-24 space-y-4">
        {/* Soft Guest Mode Prompt on Dashboard / Advisor */}
        {isGuest && (activeTab === 'dashboard' || activeTab === 'advisor') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-[#FDF0EA] border border-[#F5D6C6] text-[#2D231E] text-xs animate-editorial-in">
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-[#E06D44] shrink-0" />
              <span className="font-semibold">{translations.guestModeBadge}</span>
            </div>
            <RippleButton
              type="button"
              onClick={() => setActiveTab('profiles')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E06D44] text-[#F9F6EE] font-semibold hover:bg-[#CC5C35] transition cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
            >
              {translations.guestProfilePromptBtn}
              <ArrowRight className="h-3.5 w-3.5" />
            </RippleButton>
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
              translate="no"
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

      {/* Apple Liquid Glass 底部悬浮 Tab Bar (Portal 到 body 彻底不受父容器 backdrop-filter 影响，始终稳稳吸底) */}
      {createPortal(
        <nav className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[404px] z-40">
          <LiquidPillGroup
            items={navItems}
            activeId={activeTab}
            onChange={setActiveTab}
            verticalMobile
            containerClassName="bg-white/92 backdrop-blur-2xl border border-[#E6E8EE] rounded-[28px] px-1.5 py-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.14),0_2px_3px_rgba(255,255,255,1)_inset] justify-around w-full"
            indicatorClassName="bg-gradient-to-br from-[#EE825A] to-[#D95B34] shadow-md shadow-[#E06D44]/30"
            buttonClassName="flex-1 px-1 py-1.5 text-[11px]"
            activeTextClassName="text-white"
            inactiveTextClassName="text-[#6D5F57]"
          />
        </nav>,
        document.body,
      )}
      </div>

      {/* Quick Menu Bottom Sheet Drawer (全端统一支持汉堡变叉抽屉，安全高度永不截断) */}
      {isMobileDrawerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#2D231E]/45 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsMobileDrawerOpen(false);
            }}
          >
            <div className="w-full max-w-[430px] max-h-[85vh] overflow-y-auto bg-[#FFFDF9]/96 backdrop-blur-2xl border-t border-white rounded-t-[30px] p-5 pb-8 shadow-2xl animate-bottom-sheet space-y-3">
              <div className="w-10 h-1 rounded-full bg-[#DFD2C3] mx-auto mb-2" />
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="editorial-eyebrow text-[#E06D44]">QUICK MENU</p>
                  <h3 className="font-editorial text-lg font-bold text-[#2D231E]">
                    {translations.settingsTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  className="p-2 rounded-full bg-[#F5ECE2] text-[#2D231E] cursor-pointer spring-press"
                  aria-label={translations.close}
                >
                  <MorphMenuIcon isOpen={true} className="w-4 h-4" />
                </button>
              </div>

              {profiles.length > 1 && (
                <div className="p-3 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#6D5F57]">{translations.navProfiles}</span>
                  <select
                    value={activeProfileId || ''}
                    onChange={(e) => setActiveProfileId(e.target.value)}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#E6E8EE] text-xs font-bold text-[#2D231E]"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <RippleButton
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  setIsSettingsOpen(true);
                }}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] text-sm font-semibold text-[#2D231E]"
                rippleColor="rgba(224, 109, 68, 0.2)"
              >
                <span className="inline-flex items-center gap-2.5">
                  <KeyRound className="h-4 w-4 text-[#E06D44]" />
                  {apiButtonLabel}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8D897F]" />
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => {
                  setLanguage(language === 'zh' ? 'en' : 'zh');
                  setIsMobileDrawerOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] text-sm font-semibold text-[#2D231E]"
                rippleColor="rgba(224, 109, 68, 0.2)"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="h-4 w-4 text-[#E06D44]" />
                  {language === 'zh' ? 'Switch to English' : '切换为简体中文'}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EFE5D8]">
                  {translations.languageSwitch}
                </span>
              </RippleButton>
            </div>
          </div>,
          document.body,
        )}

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
