// services/calorieService.ts
import {
  ActivityLevel,
  BmiCategory,
  Gender,
  MacroNutrients,
  NutritionGoal,
  Profile,
} from '../types';
import {
  ACTIVITY_MULTIPLIERS,
  GOAL_CALORIE_DELTA,
  GOAL_MACRO_RATIOS,
} from '../constants';

/**
 * 使用 Mifflin-St Jeor 公式计算基础代谢率 (BMR)
 */
export const calculateBMR = (
  gender: Gender,
  weight: number,
  height: number,
  age: number,
): number => {
  const base = 10 * weight + 6.25 * height - 5 * age;
  return Math.round(gender === Gender.MALE ? base + 5 : base - 161);
};

/**
 * 计算每日总能量消耗 (TDEE)
 */
export const calculateTDEE = (bmr: number, activityLevel: ActivityLevel): number => {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.375;
  return Math.round(bmr * multiplier);
};

/**
 * 计算身体质量指数 (BMI) 与健康分类
 */
export const calculateBMI = (
  weight: number,
  height: number,
): { bmi: number; category: BmiCategory } => {
  const heightM = height / 100;
  if (heightM <= 0) {
    return { bmi: 0, category: 'normal' };
  }
  const bmi = Number((weight / (heightM * heightM)).toFixed(1));
  let category: BmiCategory = 'normal';
  if (bmi < 18.5) category = 'underweight';
  else if (bmi < 25) category = 'normal';
  else if (bmi < 30) category = 'overweight';
  else category = 'obese';
  return { bmi, category };
};

/**
 * 根据 TDEE 与目标计算每日推荐摄入热量，并保留健康最低安全下限
 */
export const calculateDailyCalorieTarget = (
  tdee: number,
  goal: NutritionGoal,
  gender: Gender,
): number => {
  const delta = GOAL_CALORIE_DELTA[goal] ?? 0;
  const minSafeCalories = gender === Gender.MALE ? 1500 : 1200;
  return Math.max(minSafeCalories, Math.round(tdee + delta));
};

/**
 * 计算每日三大营养素推荐克数 (蛋白 4 kcal/g, 碳水 4 kcal/g, 脂肪 9 kcal/g)
 */
export const calculateMacroTargets = (
  dailyCalories: number,
  goal: NutritionGoal,
): MacroNutrients => {
  const ratios = GOAL_MACRO_RATIOS[goal] ?? GOAL_MACRO_RATIOS[NutritionGoal.MAINTAIN];
  return {
    protein: Math.round((dailyCalories * ratios.protein) / 4),
    carbs: Math.round((dailyCalories * ratios.carbs) / 4),
    fat: Math.round((dailyCalories * ratios.fat) / 9),
  };
};

/**
 * 生成完整档案对象，同时兼容迁移 v1 历史档案（自动补齐缺失字段）
 */
export const buildCompleteProfile = (
  raw: Partial<Profile> & {
    name: string;
    age: number;
    gender: Gender;
    height: number;
    weight: number;
  },
): Profile => {
  const activityLevel = raw.activityLevel ?? ActivityLevel.LIGHTLY_ACTIVE;
  const goal = raw.goal ?? NutritionGoal.MAINTAIN;
  const weight = Number(Number(raw.weight).toFixed(1));
  const bmr = calculateBMR(raw.gender, weight, raw.height, raw.age);
  const tdee = calculateTDEE(bmr, activityLevel);
  const dailyCalorieTarget = calculateDailyCalorieTarget(tdee, goal, raw.gender);
  const { bmi, category } = calculateBMI(weight, raw.height);
  const macroTargets = calculateMacroTargets(dailyCalorieTarget, goal);
  const now = new Date().toISOString();

  return {
    id: raw.id || `profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: raw.name.trim(),
    age: Math.round(raw.age),
    gender: raw.gender,
    height: Math.round(raw.height),
    weight,
    activityLevel,
    goal,
    bmr,
    tdee,
    dailyCalorieTarget,
    bmi,
    bmiCategory: category,
    macroTargets,
    createdAt: raw.createdAt || now,
    updatedAt: now,
  };
};

export const buildProfile = buildCompleteProfile;

/**
 * 获取本地日期 YYYY-MM-DD（避免 UTC 跨天偏差）
 */
export const getLocalDateKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * 获取最近 N 天的日期 key 数组（按时间升序）
 */
export const getRecentDateKeys = (days: number = 7, anchor: Date = new Date()): string[] => {
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - i);
    result.push(getLocalDateKey(d));
  }
  return result;
};
