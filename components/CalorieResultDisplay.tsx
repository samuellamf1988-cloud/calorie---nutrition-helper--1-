// components/CalorieResultDisplay.tsx
import React, { useMemo } from 'react';
import { DailySummary, FoodLogEntry, MealType, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { getLocalDateString, getRecentDates, summarizeDayLogs } from '../services/storageService';
import {
  Flame,
  Activity,
  Scale,
  Camera,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Sun,
  Moon,
  Cookie,
  Sparkles,
  TrendingUp,
  ArrowUpRight,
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
  const { translations, language } = useLanguage();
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
  const rawPct = Math.round((daySummary.calories / Math.max(1, profile.dailyCalorieTarget)) * 100);
  const progressRatio = Math.min(1, daySummary.calories / Math.max(1, profile.dailyCalorieTarget));

  // SVG 精致能量环参数
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const shiftDate = (delta: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    onChangeDate(getLocalDateString(dt));
  };

  // 优雅的杂志日期眉标
  const formattedEditorialDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-US', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });
  }, [selectedDate, language]);

  const bmiMeta = useMemo(() => {
    const map = {
      underweight: { label: translations.bmiUnderweight, cls: 'bg-[#E6F1F6] text-[#285E78]' },
      normal: { label: translations.bmiNormal, cls: 'bg-[#E5F2EA] text-[#1F5E47]' },
      overweight: { label: translations.bmiOverweight, cls: 'bg-[#FAF0E1] text-[#A26318]' },
      obese: { label: translations.bmiObese, cls: 'bg-[#FBEAE8] text-[#B23D32]' },
    };
    return map[profile.bmiCategory] ?? map.normal;
  }, [profile.bmiCategory, translations]);

  // BMI 刻度条指针百分比 (映射到 15 ~ 35 区间)
  const bmiPointerPct = Math.max(4, Math.min(96, ((profile.bmi - 15) / 20) * 100));

  const macroBars = [
    {
      key: 'protein',
      label: translations.protein,
      current: daySummary.macros.protein,
      target: profile.macroTargets.protein,
      dotCls: 'bg-[#2E6B55]',
      barCls: 'bg-gradient-to-r from-[#2E6B55] to-[#4E967B]',
      trackCls: 'bg-[#E6EFE9]',
      textCls: 'text-[#1F5441]',
    },
    {
      key: 'carbs',
      label: translations.carbs,
      current: daySummary.macros.carbs,
      target: profile.macroTargets.carbs,
      dotCls: 'bg-[#D4663A]',
      barCls: 'bg-gradient-to-r from-[#D4663A] to-[#EA8E63]',
      trackCls: 'bg-[#F7EAE2]',
      textCls: 'text-[#B24C24]',
    },
    {
      key: 'fat',
      label: translations.fat,
      current: daySummary.macros.fat,
      target: profile.macroTargets.fat,
      dotCls: 'bg-[#C58A2B]',
      barCls: 'bg-gradient-to-r from-[#C58A2B] to-[#E2AD52]',
      trackCls: 'bg-[#F5EEDC]',
      textCls: 'text-[#966517]',
    },
  ];

  const mealGroups = [
    { type: MealType.BREAKFAST, label: translations.mealBreakfast, icon: Sunrise, badge: 'bg-[#FAF0DF] text-[#B8731E]' },
    { type: MealType.LUNCH, label: translations.mealLunch, icon: Sun, badge: 'bg-[#FBEAE2] text-[#C85A2F]' },
    { type: MealType.DINNER, label: translations.mealDinner, icon: Moon, badge: 'bg-[#E8ECEF] text-[#354E63]' },
    { type: MealType.SNACK, label: translations.mealSnack, icon: Cookie, badge: 'bg-[#E6F1EA] text-[#26604B]' },
  ];

  const maxWeeklyCal = Math.max(
    profile.dailyCalorieTarget * 1.18,
    ...weeklyStats.map((s) => s.calories),
    1000,
  );

  return (
    <div className="space-y-6">
      {/* Editorial Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div>
          <p className="editorial-eyebrow text-[#8D897F] mb-1.5">{formattedEditorialDate}</p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#17342A] tracking-tight">
            {translations.dashboardGreeting.replace('{name}', profile.name)}
          </h2>
        </div>

        {/* Refined Date Picker Pill */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center bg-[#FDFBF7] border border-[#E2DACA] rounded-full p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              className="p-2 rounded-full text-[#6E6C64] hover:bg-[#EFEAE0] hover:text-[#17342A] transition cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              className="px-2.5 py-1 text-xs font-bold text-[#17342A] bg-transparent outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => shiftDate(1)}
              disabled={selectedDate >= todayStr}
              className="p-2 rounded-full text-[#6E6C64] hover:bg-[#EFEAE0] hover:text-[#17342A] disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {selectedDate !== todayStr && (
            <button
              type="button"
              onClick={() => onChangeDate(todayStr)}
              className="px-3.5 py-2 rounded-full bg-[#17342A] text-[#F9F6EE] text-xs font-semibold hover:bg-[#234B3D] transition cursor-pointer"
            >
              {translations.today}
            </button>
          )}
        </div>
      </div>

      {/* Top Bento Grid: Forest Hero Ring (5 cols) + Macros & Body Metrics (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Forest Hero Calorie Ring Card */}
        <div className="lg:col-span-5 bento-forest rounded-[30px] p-6 sm:p-7 text-[#F9F6EE] relative overflow-hidden flex flex-col justify-between">
          {/* Subtle Ambient Glow inside Forest Card */}
          <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#E4A853]/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#7FD1A7]/15 blur-3xl" />

          <div className="relative flex items-center justify-between">
            <div>
              <p className="editorial-eyebrow text-[#A8C9B8]">DAILY ENERGY</p>
              <h3 className="font-editorial text-xl font-semibold text-[#F9F6EE] mt-0.5">
                {translations.calorieBudget}
              </h3>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                isOver
                  ? 'bg-[#D4663A]/25 text-[#FFD3C2] border-[#E88A65]/40'
                  : 'bg-white/10 text-[#C8E9D5] border-white/15'
              }`}
            >
              {rawPct}%
            </span>
          </div>

          {/* Center SVG Energy Ring */}
          <div className="relative flex items-center justify-center my-5">
            <div className="relative h-52 w-52 flex items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180">
                <defs>
                  <linearGradient id="editorialRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={isOver ? '#F2946B' : '#9AE2B6'} />
                    <stop offset="100%" stopColor={isOver ? '#E05A47' : '#E9B963'} />
                  </linearGradient>
                </defs>
                {/* Decorative Subtle Dashed Outer Track */}
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius + 10}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                  strokeDasharray="2 6"
                />
                {/* Base Ring */}
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.11)"
                  strokeWidth="13"
                />
                {/* Progress Arc */}
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#editorialRingGrad)"
                  strokeWidth="13"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-[#B5D1C2]">
                  {isOver ? translations.overBudget : translations.remaining}
                </span>
                <span
                  className={`font-editorial text-4xl sm:text-5xl font-bold tracking-tight mt-0.5 ${
                    isOver ? 'text-[#FFB89C]' : 'text-[#F9F6EE]'
                  }`}
                >
                  {Math.abs(remainingCalories)}
                </span>
                <span className="text-xs font-medium text-[#A2C2B1] mt-0.5">kcal</span>
              </div>
            </div>
          </div>

          {/* Bottom 2-stat Glass Strip */}
          <div className="relative grid grid-cols-2 gap-3 pt-4 border-t border-white/12">
            <div className="bg-white/8 rounded-2xl px-4 py-3 backdrop-blur-xs">
              <p className="text-[11px] text-[#AFCBBC] font-medium">{translations.consumed}</p>
              <p className="font-editorial text-xl font-bold text-[#F9F6EE] mt-0.5">
                {daySummary.calories}{' '}
                <span className="font-sans text-xs font-normal text-[#9DBCA9]">kcal</span>
              </p>
            </div>
            <div className="bg-white/8 rounded-2xl px-4 py-3 backdrop-blur-xs">
              <p className="text-[11px] text-[#AFCBBC] font-medium">{translations.dailyTarget}</p>
              <p className="font-editorial text-xl font-bold text-[#E9C37B] mt-0.5">
                {profile.dailyCalorieTarget}{' '}
                <span className="font-sans text-xs font-normal text-[#CBB88A]">kcal</span>
              </p>
            </div>
          </div>
        </div>

        {/* Right 7 Cols: Macros Bento + 3 Body Metric Bento Cards */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Macros Card */}
          <div className="bento-card bento-card-hover rounded-[30px] p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="editorial-eyebrow text-[#8D897F]">MACRONUTRIENTS</p>
                <h3 className="font-editorial text-xl font-bold text-[#17342A] mt-0.5">
                  {translations.macroProgressTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={onNavigateToAdvisor}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17342A] bg-[#EFEAE0] hover:bg-[#E4DCCD] px-3.5 py-2 rounded-full transition cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D4663A]" />
                {translations.navAdvisor}
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
              </button>
            </div>

            <div className="space-y-4">
              {macroBars.map((macro) => {
                const pct = Math.min(100, Math.round((macro.current / Math.max(1, macro.target)) * 100));
                return (
                  <div key={macro.key}>
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#2A312C]">
                        <span className={`h-2.5 w-2.5 rounded-full ${macro.dotCls}`} />
                        {macro.label}
                      </span>
                      <span className="text-xs font-medium text-[#7A776E]">
                        <strong className={`font-editorial text-base font-bold ${macro.textCls}`}>
                          {macro.current}g
                        </strong>{' '}
                        / {macro.target}g · {pct}%
                      </span>
                    </div>
                    <div className={`h-3 w-full rounded-full overflow-hidden p-0.5 ${macro.trackCls}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${macro.barCls}`}
                        style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Body Metric Bento Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
            {/* BMI with Editorial Scale Bar */}
            <div className="bento-card bento-card-hover rounded-[26px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="editorial-eyebrow text-[#8D897F]">{translations.bmiShort}</span>
                <span className="h-8 w-8 rounded-full bg-[#EFEAE0] text-[#17342A] flex items-center justify-center">
                  <Scale className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-editorial text-3xl font-bold text-[#17342A]">
                  {profile.bmi}
                </span>
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${bmiMeta.cls}`}>
                  {bmiMeta.label}
                </span>
              </div>
              {/* 4-segment BMI Ruler */}
              <div className="mt-3 relative pt-1">
                <div className="h-1.5 rounded-full overflow-hidden flex gap-0.5">
                  <div className="w-[18%] bg-[#8CBBD4]" />
                  <div className="w-[32%] bg-[#4E967B]" />
                  <div className="w-[25%] bg-[#E0A751]" />
                  <div className="w-[25%] bg-[#D96B59]" />
                </div>
                <div
                  className="absolute top-0 h-3.5 w-3.5 -ml-1.5 rounded-full bg-[#17342A] border-2 border-[#FDFBF7] shadow-xs transition-all duration-500"
                  style={{ left: `${bmiPointerPct}%` }}
                />
              </div>
            </div>

            {/* BMR */}
            <div className="bento-card bento-card-hover rounded-[26px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="editorial-eyebrow text-[#8D897F]">{translations.bmrShort}</span>
                <span className="h-8 w-8 rounded-full bg-[#FBF0E6] text-[#D4663A] flex items-center justify-center">
                  <Flame className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2">
                <p className="font-editorial text-3xl font-bold text-[#17342A]">{profile.bmr}</p>
                <p className="text-[11px] text-[#8D897F] mt-1 font-medium">kcal / day</p>
              </div>
            </div>

            {/* TDEE */}
            <div className="bento-card bento-card-hover rounded-[26px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="editorial-eyebrow text-[#8D897F]">{translations.tdeeShort}</span>
                <span className="h-8 w-8 rounded-full bg-[#E6F1EA] text-[#2E6B55] flex items-center justify-center">
                  <Activity className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2">
                <p className="font-editorial text-3xl font-bold text-[#17342A]">{profile.tdee}</p>
                <p className="text-[11px] text-[#8D897F] mt-1 font-medium">kcal / day</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bento Row: 7-Day Rhythm (5 cols) + Food Journal (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 7-Day Calorie Trend */}
        <div className="lg:col-span-5 bento-card rounded-[30px] p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <p className="editorial-eyebrow text-[#8D897F] flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[#2E6B55]" />
                WEEKLY RHYTHM
              </p>
              <h3 className="font-editorial text-xl font-bold text-[#17342A] mt-0.5">
                {translations.weeklyTrendTitle}
              </h3>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EFEAE0] text-[#5D5B53]">
              {translations.weeklyTargetLine} {profile.dailyCalorieTarget}
            </span>
          </div>

          <div className="relative h-52 flex items-end justify-between gap-2.5 pt-6">
            {/* Target Dashed Reference Line */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-[#D4663A]/65 pointer-events-none z-10"
              style={{
                bottom: `${Math.min(88, Math.max(14, (profile.dailyCalorieTarget / maxWeeklyCal) * 76 + 12))}%`,
              }}
            />

            {weeklyStats.map((day) => {
              const barPct = Math.max(6, Math.min(100, (day.calories / maxWeeklyCal) * 100));
              const isSelected = day.date === selectedDate;
              const isExceed = day.calories > profile.dailyCalorieTarget;
              const shortLabel = day.date.slice(5);
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => onChangeDate(day.date)}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                  title={`${day.date}: ${day.calories} kcal`}
                >
                  <span className="text-[10px] font-bold text-[#8D897F] group-hover:text-[#17342A] transition h-3.5">
                    {day.calories > 0 ? day.calories : ''}
                  </span>
                  <div
                    className={`w-full max-w-[34px] h-32 rounded-full flex items-end overflow-hidden p-1 transition ${
                      isSelected ? 'bg-[#E6DFD1] ring-2 ring-[#17342A]/20' : 'bg-[#F0EBE1]'
                    }`}
                  >
                    <div
                      className={`w-full rounded-full transition-all duration-500 ${
                        day.calories === 0
                          ? 'bg-[#DFD8C8]'
                          : isExceed
                            ? 'bg-gradient-to-t from-[#D4663A] to-[#EA8E63]'
                            : isSelected
                              ? 'bg-[#17342A]'
                              : 'bg-[#4E8B73] group-hover:bg-[#2E6B55]'
                      }`}
                      style={{ height: `${day.calories === 0 ? 8 : barPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      isSelected ? 'text-[#17342A]' : 'text-[#8D897F]'
                    }`}
                  >
                    {shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Food Journal Card */}
        <div className="lg:col-span-7 bento-card rounded-[30px] p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="editorial-eyebrow text-[#8D897F]">FOOD JOURNAL</p>
              <h3 className="font-editorial text-xl font-bold text-[#17342A] mt-0.5">
                {translations.todayMealsTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onNavigateToLog}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#17342A] text-[#F9F6EE] text-xs font-semibold hover:bg-[#234B3D] shadow-sm shadow-[#17342A]/15 transition cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              {translations.goLogFood}
            </button>
          </div>

          {dayLogs.length === 0 ? (
            <div className="py-12 px-5 text-center rounded-[24px] border border-dashed border-[#DDD4C4] bg-[#F7F3EA]/70">
              <p className="font-editorial text-lg font-semibold text-[#17342A]">
                {translations.noMealsLogged}
              </p>
              <p className="text-xs text-[#7A776E] mt-1.5 max-w-xs mx-auto leading-relaxed">
                {translations.noMealsLoggedHint}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {mealGroups.map((group) => {
                const items = dayLogs.filter((l) => l.mealType === group.type);
                if (items.length === 0) return null;
                const mealTotal = items.reduce((s, item) => s + item.calories, 0);
                const Icon = group.icon;
                return (
                  <div key={group.type} className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={`p-1.5 rounded-full ${group.badge}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-bold text-[#17342A]">{group.label}</span>
                      </div>
                      <span className="text-xs font-bold text-[#7A776E]">{mealTotal} kcal</span>
                    </div>

                    <div className="space-y-2">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8F5EE] border border-[#EAE3D5] hover:border-[#D7CEBC] transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {item.imageThumbnail && (
                              <img
                                src={item.imageThumbnail}
                                alt={item.name}
                                className="h-12 w-12 rounded-xl object-cover shrink-0 border border-[#E2DACA]"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#1D241F] truncate">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A776E] mt-1">
                                {item.portionDescription && (
                                  <span className="truncate max-w-[140px]">
                                    {item.portionDescription} ·
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded-md bg-[#E6EFE9] text-[#1F5441] font-semibold">
                                  P {item.macros.protein}g
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#F7EAE2] text-[#B24C24] font-semibold">
                                  C {item.macros.carbs}g
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md bg-[#F5EEDC] text-[#966517] font-semibold">
                                  F {item.macros.fat}g
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-editorial text-lg font-bold text-[#17342A]">
                              {item.calories}{' '}
                              <span className="font-sans text-[11px] font-medium text-[#8D897F]">
                                kcal
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteLog(item.id)}
                              className="p-1.5 rounded-full text-[#9B968B] hover:text-[#B23D32] hover:bg-[#FBEAE8] transition cursor-pointer"
                              aria-label={`${translations.delete} ${item.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CalorieResultDisplay;
