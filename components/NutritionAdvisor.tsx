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
} from 'lucide-react';
import { MissingApiKeyError } from '../services/geminiService';
import { getAiClient } from '../services/aiClient';
import { renderSafeMarkdown } from '../services/markdownService';
import { ElasticSwitch, RippleButton, SpotlightCard } from './MotionPrimitives';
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
        <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#2D231E]">
          {translations.nutritionAdvisorTitle}
        </h2>
        <p className="text-sm text-[#6E6C64] mt-1">{translations.nutritionAdvisorSubtitle}</p>
      </div>

      <div className="flex flex-col gap-4">
        {/* Top: Request Card + History */}
        <div className="space-y-4">
          <SpotlightCard staggerIndex={0} className="bento-card rounded-[30px] p-6 space-y-5">
            {/* Profile Context Summary */}
            <div className="bento-forest rounded-2xl p-4 text-[#FFFDF9] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">
                {profile.name} · {translations.dailyTarget}{' '}
                <strong className="font-editorial text-sm text-[#FFD1A8]">
                  {profile.dailyCalorieTarget}
                </strong>{' '}
                kcal
              </span>
              <span className="text-[#EAD2C3] font-medium">
                P {profile.macroTargets.protein}g · C {profile.macroTargets.carbs}g · F{' '}
                {profile.macroTargets.fat}g
              </span>
            </div>

            {/* Context Toggle -> 弹性质量开关 */}
            <div
              onClick={() => setIncludeToday((v) => !v)}
              className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                includeToday
                  ? 'bg-[#FDF0EA]/80 border-[#F5D6C6] text-[#2D231E]'
                  : 'bg-[#F7F8FA] border-[#E8EAEE] text-[#7D6E66]'
              }`}
            >
              <span className="text-xs font-semibold leading-relaxed">
                {translations.includeTodayDataLabel
                  .replace('{consumed}', String(todaySummary.calories))
                  .replace('{target}', String(profile.dailyCalorieTarget))}
              </span>
              <div onClick={(e) => e.stopPropagation()}>
                <ElasticSwitch
                  checked={includeToday}
                  onChange={setIncludeToday}
                  ariaLabel={translations.includeTodayDataLabel
                    .replace('{consumed}', String(todaySummary.calories))
                    .replace('{target}', String(profile.dailyCalorieTarget))}
                />
              </div>
            </div>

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
                className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-[#FDFBF7] focus:border-[#E06D44] focus:ring-2 focus:ring-[#E06D44]/12 outline-none text-sm text-[#2D231E] transition"
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {translations.quickGoalChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(userGoal, chip, setUserGoal)}
                    className="px-3 py-1 rounded-full bg-[#EFEFF4] hover:bg-[#CC5C35] hover:text-[#F9F6EE] text-[11px] font-semibold text-[#4B504B] transition cursor-pointer"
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
                className="w-full px-4 py-3 rounded-2xl bg-[#F7F8FA] border border-[#E6E8EE] focus:bg-[#FDFBF7] focus:border-[#E06D44] focus:ring-2 focus:ring-[#E06D44]/12 outline-none text-sm text-[#2D231E] resize-y transition"
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {translations.quickPrefChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(dietaryPreferences, chip, setDietaryPreferences)}
                    className="px-3 py-1 rounded-full bg-[#EFEFF4] hover:bg-[#D4663A] hover:text-white text-[11px] font-semibold text-[#4B504B] transition cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            <RippleButton
              type="button"
              onClick={handleFetchAdvice}
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#E06D44] text-white font-semibold text-sm hover:bg-[#CC5C35] disabled:opacity-50 shadow-md shadow-[#E06D44]/25 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#FFD1A8]" />
              {isLoading ? translations.gettingAdvice : translations.getAdvice}
            </RippleButton>
          </SpotlightCard>

          {/* History Card */}
          <SpotlightCard staggerIndex={1} className="bento-card rounded-[28px] p-5">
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
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#F7F8FA] border border-[#E8EAEE] hover:border-[#C9BEA8] transition"
                  >
                    <button
                      type="button"
                      onClick={() => setAdvice(item.content)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-bold text-[#2D231E] truncate">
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
          </SpotlightCard>
        </div>

        {/* Bottom: Editorial Advice Column (等高骨架落位 + 追光) */}
        <SpotlightCard staggerIndex={2} className="bento-card rounded-[28px] p-5 min-h-[300px]">
          {isLoading ? (
            <div className="space-y-4" aria-busy="true" aria-label={translations.gettingAdvice}>
              <div className="flex items-center justify-between pb-4 border-b border-[#E8EAEE]">
                <div className="space-y-2">
                  <div className="h-3 w-28 rounded-md skeleton-shimmer" />
                  <div className="h-7 w-48 rounded-xl skeleton-shimmer" />
                </div>
                <div className="h-8 w-20 rounded-full skeleton-shimmer" />
              </div>
              <div className="h-4 w-full rounded-lg skeleton-shimmer" />
              <div className="h-4 w-11/12 rounded-lg skeleton-shimmer" />
              <div className="h-4 w-4/5 rounded-lg skeleton-shimmer" />
              <div className="h-24 w-full rounded-2xl skeleton-shimmer mt-2" />
              <div className="h-4 w-full rounded-lg skeleton-shimmer" />
              <div className="h-4 w-5/6 rounded-lg skeleton-shimmer" />
            </div>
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
              <div className="flex items-center justify-between gap-2 pb-4 mb-6 border-b border-[#E8EAEE]">
                <div>
                  <p className="editorial-eyebrow text-[#D4663A]">NUTRITION EDITORIAL</p>
                  <h3 className="font-editorial text-2xl font-bold text-[#2D231E] mt-0.5">
                    {translations.personalizedAdvice}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EFEFF4] hover:bg-[#E5E7EE] text-[#2D231E] text-xs font-bold transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#E06D44]" />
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
              <div className="h-16 w-16 rounded-2xl bg-[#EFEFF4] text-[#2D231E] flex items-center justify-center mb-4">
                <Sparkles className="h-7 w-7 text-[#D4663A]" />
              </div>
              <p className="font-editorial text-2xl font-bold text-[#2D231E]">
                {translations.nutritionAdvisorTitle}
              </p>
              <p className="text-xs text-[#7A776E] mt-2 max-w-sm leading-relaxed">
                {translations.nutritionAdvisorSubtitle}
              </p>
            </div>
          )}
        </SpotlightCard>
      </div>
    </div>
  );
};

export default NutritionAdvisor;
