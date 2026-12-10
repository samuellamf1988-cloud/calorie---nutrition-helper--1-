// types.ts
export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

export enum ActivityLevel {
  SEDENTARY = 'SEDENTARY',
  LIGHTLY_ACTIVE = 'LIGHTLY_ACTIVE',
  MODERATELY_ACTIVE = 'MODERATELY_ACTIVE',
  VERY_ACTIVE = 'VERY_ACTIVE',
  SUPER_ACTIVE = 'SUPER_ACTIVE',
}

export enum NutritionGoal {
  LOSE_WEIGHT = 'LOSE_WEIGHT',
  MAINTAIN = 'MAINTAIN',
  GAIN_MUSCLE = 'GAIN_MUSCLE',
}

export enum MealType {
  BREAKFAST = 'BREAKFAST',
  LUNCH = 'LUNCH',
  DINNER = 'DINNER',
  SNACK = 'SNACK',
}

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export type TrafficLightLevel = 'green' | 'yellow' | 'red';

export type AiPersona = 'bestie' | 'coach' | 'gentle';

export interface MacroNutrients {
  protein: number; // 克 (g)
  carbs: number;   // 克 (g)
  fat: number;     // 克 (g)
}

export interface UserMetrics {
  age: number;
  gender: Gender;
  height: number; // 厘米 (cm)
  weight: number; // 千克 (kg)，支持小数
  activityLevel: ActivityLevel;
  goal: NutritionGoal;
}

export interface Profile extends UserMetrics {
  id: string;
  name: string;
  bmr: number;
  tdee: number;
  dailyCalorieTarget: number;
  bmi: number;
  bmiCategory: BmiCategory;
  macroTargets: MacroNutrients;
  createdAt?: string;
  updatedAt?: string;
}

export interface FoodImageAnalysisResult {
  isFood: boolean;
  foodName: string;
  portionDescription: string;
  estimatedCalories: number | null;
  macros: MacroNutrients;
  healthScore: number | null; // 1-10 分
  trafficLight: TrafficLightLevel;
  roastComment: string;
  personaComments: Record<AiPersona, string>;
  rescueTip: string;
  persona: AiPersona;
  evaluation: string;
  advice: string;
}

export interface AiQuotaInfo {
  remainingFreeCount: number | null;
  dailyLimit: number | null;
  isUnlimited: boolean;
}

export interface AiCallEnvelope<T> {
  data: T;
  quota: AiQuotaInfo;
}

export interface FoodLogEntry {
  id: string;
  profileId: string;
  date: string; // YYYY-MM-DD (本地日期)
  mealType: MealType;
  name: string;
  calories: number;
  macros: MacroNutrients;
  portionDescription?: string;
  healthScore?: number | null;
  source: 'ai' | 'manual' | 'preset';
  imageThumbnail?: string;
  createdAt: string;
}

export interface DailySummary {
  date: string;
  calories: number;
  macros: MacroNutrients;
  count: number;
}

export interface AdviceHistoryItem {
  id: string;
  profileId: string;
  createdAt: string;
  goal: string;
  preferences: string;
  includedTodaySummary: boolean;
  content: string;
}

export interface ApiSettings {
  apiKey: string;
  modelName: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  profiles: Profile[];
  activeProfileId: string | null;
  foodLogs: FoodLogEntry[];
  adviceHistory: AdviceHistoryItem[];
}
