// components/NutritionAdvisor.tsx
import React, { useState, useCallback } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  History,
  Trash2,
  AlertCircle,
  KeyRound,
  CheckSquare,
  Square,
} from 'lucide-react';
import { MissingApiKeyError } from '../services/geminiService';
import { getAiClient } from '../services/aiClient';
import { renderSafeMarkdown } from '../services/markdownService';
import LoadingSpinner from './LoadingSpinner';
import { useLanguage } from '../context/LanguageContext';
import { AdviceHistoryItem, DailySummary, Profile } from '../types';

interface NutritionAdvisorProps {
  profile: Profile;
  todaySummary: DailySummary;
  history: AdviceHistoryItem[];
  onSaveAdvice: (item: AdviceHistoryItem) => void;
  onDeleteAdvice: (id: string) => void;
  onOpenSettings: () => void;
}

const NutritionAdvisor: React.FC<NutritionAdvisorProps> = ({
  profile,
  todaySummary,
  history,
  onSaveAdvice,
  onDeleteAdvice,
  onOpenSettings,
}) => {
  const { translations, language } = useLanguage();
  const [userGoal, setUserGoal] = useState<string>('');
  const [dietaryPreferences, setDietaryPreferences] = useState<string>('');
  const [includeToday, setIncludeToday] = useState<boolean>(true);
  const [advice, setAdvice] = useState<string | null>(
    history.find((h) => h.profileId === profile.id)?.content ?? null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isMissingKey, setIsMissingKey] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const profileHistory = history.filter((item) => item.profileId === profile.id);

  const appendChip = (current: string, chip: string, setter: (v: string) => void) => {
    if (current.includes(chip)) return;
    const sep = current.trim() ? (language === 'zh' ? '、' : ', ') : '';
    setter(`${current.trim()}${sep}${chip}`);
  };

  const handleFetchAdvice = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setIsMissingKey(false);
    setAdvice(null);
    try {
      const { data: generated } = await getAiClient().getNutritionAdvice(
        profile,
        userGoal,
        dietaryPreferences,
        language,
        includeToday ? todaySummary : null,
      );
      setAdvice(generated);
      onSaveAdvice({
        id: `adv_${Date.now()}`,
        profileId: profile.id,
        createdAt: new Date().toISOString(),
        goal: userGoal.trim(),
        preferences: dietaryPreferences.trim(),
        includedTodaySummary: includeToday && todaySummary.count > 0,
        content: generated,
      });
    } catch (err) {
      if (err instanceof MissingApiKeyError) {
        setIsMissingKey(true);
      }
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, [profile, userGoal, dietaryPreferences, language, includeToday, todaySummary, onSaveAdvice]);

  const handleCopy = async () => {
    if (!advice) return;
    try {
      await navigator.clipboard.writeText(advice);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="editorial-eyebrow text-[#8D897F] mb-1">PERSONAL DIETITIAN</p>
        <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#17342A]">
          {translations.nutritionAdvisorTitle}
        </h2>
        <p className="text-sm text-[#6E6C64] mt-1">{translations.nutritionAdvisorSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Request Card + History */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bento-card rounded-[30px] p-6 space-y-5">
            {/* Profile Context Summary */}
            <div className="bento-forest rounded-2xl p-4 text-[#F9F6EE] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">
                {profile.name} · {translations.dailyTarget}{' '}
                <strong className="font-editorial text-sm text-[#E9C37B]">
                  {profile.dailyCalorieTarget}
                </strong>{' '}
                kcal
              </span>
              <span className="text-[#BBD5C6] font-medium">
                P {profile.macroTargets.protein}g · C {profile.macroTargets.carbs}g · F{' '}
                {profile.macroTargets.fat}g
              </span>
            </div>

            {/* Context Toggle */}
            <button
              type="button"
              onClick={() => setIncludeToday((v) => !v)}
              className={`w-full flex items-start gap-3 p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                includeToday
                  ? 'bg-[#E8F2EC]/75 border-[#C8DED0] text-[#17342A]'
                  : 'bg-[#F8F5EE] border-[#E2DACA] text-[#6E6C64]'
              }`}
            >
              {includeToday ? (
                <CheckSquare className="h-5 w-5 text-[#1F5E47] shrink-0 mt-0.5" />
              ) : (
                <Square className="h-5 w-5 text-[#9B968B] shrink-0 mt-0.5" />
              )}
              <span className="text-xs font-semibold leading-relaxed">
                {translations.includeTodayDataLabel
                  .replace('{consumed}', String(todaySummary.calories))
                  .replace('{target}', String(profile.dailyCalorieTarget))}
              </span>
            </button>

            {/* Goal Input + Chips */}
            <div>
              <label htmlFor="advisorGoal" className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
                {translations.yourGoal}
              </label>
              <input
                id="advisorGoal"
                type="text"
                value={userGoal}
                onChange={(e) => setUserGoal(e.target.value)}
                placeholder={translations.goalPlaceholder}
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#E2DACA] focus:bg-[#FDFBF7] focus:border-[#17342A] focus:ring-2 focus:ring-[#17342A]/12 outline-none text-sm text-[#17342A] transition"
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {translations.quickGoalChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(userGoal, chip, setUserGoal)}
                    className="px-3 py-1 rounded-full bg-[#EFEAE0] hover:bg-[#17342A] hover:text-[#F9F6EE] text-[11px] font-semibold text-[#4B504B] transition cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Preferences Input + Chips */}
            <div>
              <label htmlFor="advisorPref" className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
                {translations.dietaryPreferences}
              </label>
              <textarea
                id="advisorPref"
                rows={3}
                value={dietaryPreferences}
                onChange={(e) => setDietaryPreferences(e.target.value)}
                placeholder={translations.dietaryPlaceholder}
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F5EE] border border-[#E2DACA] focus:bg-[#FDFBF7] focus:border-[#17342A] focus:ring-2 focus:ring-[#17342A]/12 outline-none text-sm text-[#17342A] resize-y transition"
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {translations.quickPrefChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(dietaryPreferences, chip, setDietaryPreferences)}
                    className="px-3 py-1 rounded-full bg-[#EFEAE0] hover:bg-[#D4663A] hover:text-white text-[11px] font-semibold text-[#4B504B] transition cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleFetchAdvice}
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#17342A] text-[#F9F6EE] font-semibold text-sm hover:bg-[#234B3D] disabled:opacity-50 shadow-md shadow-[#17342A]/20 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#E9B963]" />
              {isLoading ? translations.gettingAdvice : translations.getAdvice}
            </button>
          </div>

          {/* History Card */}
          <div className="bento-card rounded-[28px] p-5">
            <div className="flex items-center gap-2 mb-3.5">
              <History className="h-4 w-4 text-[#8D897F]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#595B55]">
                {translations.adviceHistoryTitle}
              </h3>
            </div>
            {profileHistory.length === 0 ? (
              <p className="text-xs text-[#9B968B] py-4 text-center">{translations.noAdviceHistory}</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {profileHistory.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5] hover:border-[#C9BEA8] transition"
                  >
                    <button
                      type="button"
                      onClick={() => setAdvice(item.content)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-[#17342A] truncate">
                        {item.goal || translations.personalizedAdvice}
                      </p>
                      <p className="text-[11px] text-[#8D897F] mt-0.5">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAdvice(item.id)}
                      className="p-1.5 rounded-full text-[#9B968B] hover:text-[#B23D32] hover:bg-[#FBEAE8] transition cursor-pointer"
                      aria-label={translations.deleteHistoryItem}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Editorial Advice Column */}
        <div className="lg:col-span-7 bento-card rounded-[32px] p-6 sm:p-8 min-h-[420px]">
          {isLoading ? (
            <LoadingSpinner label={translations.gettingAdvice} />
          ) : error ? (
            <div className="rounded-2xl bg-[#FBEAE8] border border-[#F0CFCB] p-5 space-y-3">
              <div className="flex items-start gap-2.5 text-[#9E3228]">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <p className="text-sm font-semibold">{error}</p>
              </div>
              {isMissingKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B23D32] text-white text-xs font-semibold hover:bg-[#963128] transition cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {translations.openApiSettings}
                </button>
              )}
            </div>
          ) : advice ? (
            <div>
              <div className="flex items-center justify-between gap-2 pb-4 mb-6 border-b border-[#EAE3D5]">
                <div>
                  <p className="editorial-eyebrow text-[#D4663A]">NUTRITION EDITORIAL</p>
                  <h3 className="font-editorial text-2xl font-bold text-[#17342A] mt-0.5">
                    {translations.personalizedAdvice}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EFEAE0] hover:bg-[#E4DCCD] text-[#17342A] text-xs font-bold transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#2E6B55]" />
                      {translations.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      {translations.copy}
                    </>
                  )}
                </button>
              </div>
              <div
                className="markdown-body"
                dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(advice) }}
              />
            </div>
          ) : (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <div className="h-16 w-16 rounded-2xl bg-[#EFEAE0] text-[#17342A] flex items-center justify-center mb-4">
                <Sparkles className="h-7 w-7 text-[#D4663A]" />
              </div>
              <p className="font-editorial text-2xl font-bold text-[#17342A]">
                {translations.nutritionAdvisorTitle}
              </p>
              <p className="text-xs text-[#7A776E] mt-2 max-w-sm leading-relaxed">
                {translations.nutritionAdvisorSubtitle}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NutritionAdvisor;
