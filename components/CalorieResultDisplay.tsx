// components/CalorieResultDisplay.tsx
import React, { useMemo } from 'react';
import { DailySummary, FoodLogEntry, MealType, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { getLocalDateString, getRecentDates, summarizeDayLogs } from '../services/storageService';
import {
  Flame,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Camera,
  Sparkles,
  Utensils,
  TrendingUp,
  Award,
} from 'lucide-react';

interface CalorieResultDisplayProps {
  profile: Profile;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  foodLogs: FoodLogEntry[];
  onDeleteLog: (logId: string) => void;
  onNavigateToLog: () => void;
  onNavigateToAdvisor: () => void;
}

const CalorieResultDisplay: React.FC<CalorieResultDisplayProps> = ({
  profile,
  selectedDate,
  onChangeDate,
  foodLogs,
  onDeleteLog,
  onNavigateToLog,
  onNavigateToAdvisor,
}) => {
  const { translations } = useLanguage();
  const todayStr = getLocalDateString();

  const dayLogs = useMemo(
    () =>
      foodLogs
        .filter((l) => l.profileId === profile.id && l.date === selectedDate)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [foodLogs, profile.id, selectedDate],
  );

  const daySummary: DailySummary = useMemo(
    () => summarizeDayLogs(foodLogs, profile.id, selectedDate),
    [foodLogs, profile.id, selectedDate],
  );

  const weeklyStats = useMemo(() => {
    const dates = getRecentDates(7, selectedDate);
    return dates.map((d) => summarizeDayLogs(foodLogs, profile.id, d));
  }, [foodLogs, profile.id, selectedDate]);

  const remainingCalories = profile.dailyCalorieTarget - daySummary.calories;
  const isOver = remainingCalories < 0;
  const progressRatio = Math.min(1, daySummary.calories / Math.max(1, profile.dailyCalorieTarget));

  // SVG 环形进度参数
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const shiftDate = (deltaDays: number) => {
    const d = new Date(`${selectedDate}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    onChangeDate(getLocalDateString(d));
  };

  const bmiLabelMap = {
    underweight: { text: translations.bmiUnderweight, cls: 'bg-sky-100 text-sky-700' },
    normal: { text: translations.bmiNormal, cls: 'bg-emerald-100 text-emerald-700' },
    overweight: { text: translations.bmiOverweight, cls: 'bg-amber-100 text-amber-700' },
    obese: { text: translations.bmiObese, cls: 'bg-rose-100 text-rose-700' },
  };
  const bmiInfo = bmiLabelMap[profile.bmiCategory];

  const mealMeta: Record<MealType, { label: string; dot: string }> = {
    [MealType.BREAKFAST]: { label: translations.mealBreakfast, dot: 'bg-amber-400' },
    [MealType.LUNCH]: { label: translations.mealLunch, dot: 'bg-emerald-500' },
    [MealType.DINNER]: { label: translations.mealDinner, dot: 'bg-sky-500' },
    [MealType.SNACK]: { label: translations.mealSnack, dot: 'bg-violet-500' },
  };

  const macroBars = [
    {
      key: 'protein',
      label: translations.protein,
      current: daySummary.macros.protein,
      target: profile.macroTargets.protein,
      barColor: 'bg-emerald-500',
      trackColor: 'bg-emerald-100',
      textColor: 'text-emerald-700',
    },
    {
      key: 'carbs',
      label: translations.carbs,
      current: daySummary.macros.carbs,
      target: profile.macroTargets.carbs,
      barColor: 'bg-sky-500',
      trackColor: 'bg-sky-100',
      textColor: 'text-sky-700',
    },
    {
      key: 'fat',
      label: translations.fat,
      current: daySummary.macros.fat,
      target: profile.macroTargets.fat,
      barColor: 'bg-amber-500',
      trackColor: 'bg-amber-100',
      textColor: 'text-amber-700',
    },
  ];

  // 近7天柱状图最大值
  const maxWeeklyCal = Math.max(
    profile.dailyCalorieTarget * 1.15,
    ...weeklyStats.map((s) => s.calories),
    1500,
  );
  const targetLinePercent = Math.min(95, (profile.dailyCalorieTarget / maxWeeklyCal) * 100);

  return (
    <div className="space-y-6">
      {/* Greeting & Date Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            {translations.dashboardGreeting.replace('{name}', profile.name)}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {translations.dailyTarget}:{' '}
            <span className="font-semibold text-emerald-700">
              {profile.dailyCalorieTarget} kcal
            </span>{' '}
            · BMR {profile.bmr} · TDEE {profile.tdee}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-2xl border border-slate-200/80 shadow-xs self-start sm:self-auto">
          <button
            onClick={() => shiftDate(-1)}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1.5 px-2 text-sm font-semibold text-slate-700">
            <Calendar className="h-4 w-4 text-emerald-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer text-sm font-semibold"
              aria-label={translations.selectDate}
            />
          </div>
          <button
            onClick={() => shiftDate(1)}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {selectedDate !== todayStr && (
            <button
              onClick={() => onChangeDate(todayStr)}
              className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition cursor-pointer"
            >
              {translations.today}
            </button>
          )}
        </div>
      </div>

      {/* Top Grid: Calorie Ring + Macros + Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calorie Budget Ring Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Flame className="h-5 w-5 text-emerald-600" />
              {translations.calorieBudget}
            </h3>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${bmiInfo.cls}`}>
              BMI {profile.bmi} · {bmiInfo.text}
            </span>
          </div>

          <div className="flex items-center justify-center my-2">
            <div className="relative flex items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="14"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={isOver ? '#f43f5e' : '#10b981'}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs font-medium text-slate-400">
                  {isOver ? translations.overBudget : translations.remaining}
                </span>
                <span
                  className={`text-3xl font-extrabold tracking-tight ${
                    isOver ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {Math.abs(remainingCalories)}
                </span>
                <span className="text-xs font-medium text-slate-400">kcal</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100">
            <div className="bg-slate-50 rounded-2xl p-3 text-center">
              <div className="text-xs text-slate-500">{translations.consumed}</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                {daySummary.calories} <span className="text-xs font-medium text-slate-400">kcal</span>
              </div>
            </div>
            <div className="bg-emerald-50/70 rounded-2xl p-3 text-center">
              <div className="text-xs text-emerald-700">{translations.dailyTarget}</div>
              <div className="text-lg font-extrabold text-emerald-800 mt-0.5">
                {profile.dailyCalorieTarget}{' '}
                <span className="text-xs font-medium text-emerald-600/80">kcal</span>
              </div>
            </div>
          </div>
        </div>

        {/* Macros + Quick Actions + 7-Day Trend */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Macro Progress Card */}
          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800">{translations.macroProgressTitle}</h3>
              <div className="flex gap-2">
                <button
                  onClick={onNavigateToLog}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white px-3 py-1.5 rounded-xl hover:bg-emerald-700 transition cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {translations.goLogFood}
                </button>
                <button
                  onClick={onNavigateToAdvisor}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl hover:bg-slate-200/80 transition cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  {translations.navAdvisor}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {macroBars.map((m) => {
                const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.key}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-semibold text-slate-700">{m.label}</span>
                      <span className="text-xs font-medium text-slate-500">
                        <strong className={`text-sm ${m.textColor}`}>{Math.round(m.current)}g</strong> /{' '}
                        {m.target}g ({pct}%)
                      </span>
                    </div>
                    <div className={`h-2.5 w-full rounded-full overflow-hidden ${m.trackColor}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${m.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7-Day Trend Bar Chart */}
          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex-1">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                {translations.weeklyTrendTitle}
              </h3>
              <span className="text-xs text-slate-400">
                {translations.weeklyTargetLine}: {profile.dailyCalorieTarget} kcal
              </span>
            </div>

            <div className="relative h-36 flex items-end justify-between gap-2 pt-4">
              {/* Target Dashed Line */}
              <div
                className="absolute left-0 right-0 border-t border-dashed border-emerald-400/80 pointer-events-none z-10"
                style={{ bottom: `${targetLinePercent}%` }}
              />

              {weeklyStats.map((day) => {
                const heightPct = Math.max(
                  4,
                  Math.min(100, Math.round((day.calories / maxWeeklyCal) * 100)),
                );
                const isSelected = day.date === selectedDate;
                const overDay = day.calories > profile.dailyCalorieTarget;
                const shortLabel = day.date.slice(5); // MM-DD
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onChangeDate(day.date)}
                    className="flex-1 flex flex-col items-center gap-1.5 group cursor-pointer h-full justify-end"
                    title={`${day.date}: ${day.calories} kcal`}
                  >
                    <span className="text-[10px] font-semibold text-slate-400 group-hover:text-slate-700 transition">
                      {day.calories > 0 ? day.calories : ''}
                    </span>
                    <div className="w-full max-w-[34px] h-24 bg-slate-100/80 rounded-xl flex items-end overflow-hidden p-0.5">
                      <div
                        className={`w-full rounded-lg transition-all duration-500 ${
                          day.calories === 0
                            ? 'bg-slate-200'
                            : overDay
                              ? 'bg-rose-400'
                              : isSelected
                                ? 'bg-emerald-600'
                                : 'bg-emerald-400/80 group-hover:bg-emerald-500'
                        }`}
                        style={{ height: `${day.calories === 0 ? 6 : heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected ? 'text-emerald-700 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Food Diary List */}
      <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-slate-900 flex items-center gap-2 text-lg">
            <Utensils className="h-5 w-5 text-emerald-600" />
            {translations.todayMealsTitle}
            <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
              {dayLogs.length}
            </span>
          </h3>
          <button
            onClick={onNavigateToLog}
            className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
          >
            + {translations.goLogFood}
          </button>
        </div>

        {dayLogs.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl bg-slate-50/70 border border-dashed border-slate-200">
            <Utensils className="h-9 w-9 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">{translations.noMealsLogged}</p>
            <p className="text-sm text-slate-400 mt-1 mb-4">{translations.noMealsLoggedHint}</p>
            <button
              onClick={onNavigateToLog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              {translations.goLogFood}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayLogs.map((entry) => {
              const meal = mealMeta[entry.mealType];
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50/80 hover:bg-slate-50 border border-slate-100 transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${meal.dot}`} />
                      <span className="text-xs font-semibold text-slate-500">{meal.label}</span>
                      <span className="font-bold text-slate-900 truncate">{entry.name}</span>
                      {entry.source === 'ai' && (
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-md">
                          AI
                        </span>
                      )}
                      {entry.healthScore && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md">
                          <Award className="h-3 w-3" />
                          {entry.healthScore}/10
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                      {entry.portionDescription && <span>{entry.portionDescription}</span>}
                      <span>
                        {translations.protein} {entry.macros.protein}g
                      </span>
                      <span>
                        {translations.carbs} {entry.macros.carbs}g
                      </span>
                      <span>
                        {translations.fat} {entry.macros.fat}g
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-base font-extrabold text-slate-900">
                        {Math.round(entry.calories)}
                      </span>
                      <span className="text-xs text-slate-400 ml-1">kcal</span>
                    </div>
                    <button
                      onClick={() => onDeleteLog(entry.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      aria-label={`${translations.delete} ${entry.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CalorieResultDisplay;
