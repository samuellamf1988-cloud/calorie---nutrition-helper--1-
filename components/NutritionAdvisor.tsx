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
import { getNutritionAdvice, MissingApiKeyError } from '../services/geminiService';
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
  const [advice, setAdvice] = useState<string | null>(null);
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
      const generated = await getNutritionAdvice(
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
        <h2 className="text-2xl font-extrabold text-slate-900">
          {translations.nutritionAdvisorTitle}
        </h2>
        <p className="text-sm text-slate-500 mt-1">{translations.nutritionAdvisorSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Request Form */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 space-y-5">
          {/* Context Toggle */}
          <button
            type="button"
            onClick={() => setIncludeToday((v) => !v)}
            className={`w-full flex items-start gap-3 p-3.5 rounded-2xl border text-left transition cursor-pointer ${
              includeToday
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            {includeToday ? (
              <CheckSquare className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <Square className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
            )}
            <span className="text-xs font-medium leading-relaxed">
              {translations.includeTodayDataLabel
                .replace('{consumed}', String(todaySummary.calories))
                .replace('{target}', String(profile.dailyCalorieTarget))}
            </span>
          </button>

          {/* Goal Input + Quick Chips */}
          <div>
            <label htmlFor="advisorGoal" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {translations.yourGoal}
            </label>
            <input
              id="advisorGoal"
              type="text"
              value={userGoal}
              onChange={(e) => setUserGoal(e.target.value)}
              placeholder={translations.goalPlaceholder}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm transition"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {translations.quickGoalChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => appendChip(userGoal, chip, setUserGoal)}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition cursor-pointer"
                >
                  + {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Dietary Preferences + Quick Chips */}
          <div>
            <label htmlFor="advisorPref" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {translations.dietaryPreferences}
            </label>
            <textarea
              id="advisorPref"
              rows={3}
              value={dietaryPreferences}
              onChange={(e) => setDietaryPreferences(e.target.value)}
              placeholder={translations.dietaryPlaceholder}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm resize-y transition"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {translations.quickPrefChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => appendChip(dietaryPreferences, chip, setDietaryPreferences)}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 transition cursor-pointer"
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
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 disabled:opacity-50 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {isLoading ? translations.gettingAdvice : translations.getAdvice}
          </button>

          {/* Advice History */}
          {profileHistory.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2.5">
                <History className="h-3.5 w-3.5" />
                {translations.adviceHistoryTitle}
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {profileHistory.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/40 border border-slate-100 transition"
                  >
                    <button
                      type="button"
                      onClick={() => setAdvice(item.content)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-700 truncate">
                        {item.goal || translations.personalizedAdvice}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAdvice(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      aria-label={translations.deleteHistoryItem}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Advice Output */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 min-h-[380px]">
          {isLoading ? (
            <div className="h-72 flex items-center justify-center">
              <LoadingSpinner label={translations.gettingAdvice} />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3">
              <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
              <p className="text-sm font-medium text-rose-700">{error}</p>
              {isMissingKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {translations.openApiSettings}
                </button>
              )}
            </div>
          ) : advice ? (
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-emerald-600" />
                  {translations.personalizedAdvice}
                </h3>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-semibold transition cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? translations.copied : translations.copy}
                </button>
              </div>
              <div
                className="markdown-body"
                dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(advice) }}
              />
            </div>
          ) : (
            <div className="h-72 flex flex-col items-center justify-center text-center px-6">
              <div className="h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <Sparkles className="h-7 w-7" />
              </div>
              <p className="font-bold text-slate-700">{translations.nutritionAdvisorTitle}</p>
              <p className="text-sm text-slate-400 mt-1.5 max-w-md leading-relaxed">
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
