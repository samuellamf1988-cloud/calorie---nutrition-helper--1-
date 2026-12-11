// constants.ts
import { ActivityLevel, MacroNutrients, MealType, NutritionGoal } from './types';
import type { Language } from './context/LanguageContext';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  [ActivityLevel.SEDENTARY]: 1.2,
  [ActivityLevel.LIGHTLY_ACTIVE]: 1.375,
  [ActivityLevel.MODERATELY_ACTIVE]: 1.55,
  [ActivityLevel.VERY_ACTIVE]: 1.725,
  [ActivityLevel.SUPER_ACTIVE]: 1.9,
};

// 目标热量调整值 (kcal)
export const GOAL_CALORIE_DELTA: Record<NutritionGoal, number> = {
  [NutritionGoal.LOSE_WEIGHT]: -500,
  [NutritionGoal.MAINTAIN]: 0,
  [NutritionGoal.GAIN_MUSCLE]: 300,
};

// 按不同目标分配的三大营养素热量比例 (蛋白质 / 碳水 / 脂肪)
export const GOAL_MACRO_RATIOS: Record<
  NutritionGoal,
  { protein: number; carbs: number; fat: number }
> = {
  [NutritionGoal.LOSE_WEIGHT]: { protein: 0.30, carbs: 0.40, fat: 0.30 },
  [NutritionGoal.MAINTAIN]: { protein: 0.25, carbs: 0.45, fat: 0.30 },
  [NutritionGoal.GAIN_MUSCLE]: { protein: 0.30, carbs: 0.50, fat: 0.20 },
};

export const AVAILABLE_GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash · Fast Multimodal' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro · Deep Reasoning' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash · Legacy Fallback' },
] as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const AI_LANGUAGE_INSTRUCTION: Record<Language, string> = {
  en: 'Respond in clear, natural English.',
  zh: '请使用自然、清晰、专业的简体中文回答。',
};

export interface QuickFoodPreset {
  id: string;
  nameZh: string;
  nameEn: string;
  portionZh: string;
  portionEn: string;
  calories: number;
  macros: MacroNutrients;
  defaultMeal: MealType;
}

// 常见食物快捷预设，方便无 API Key 或快速记录使用
export const QUICK_FOOD_PRESETS: QuickFoodPreset[] = [
  {
    id: 'boba-half-sugar',
    nameZh: '三分糖珍珠奶茶',
    nameEn: 'Half-Sugar Boba Tea',
    portionZh: '中杯 (500ml)',
    portionEn: 'Medium (500ml)',
    calories: 420,
    macros: { protein: 5, carbs: 64, fat: 15 },
    defaultMeal: MealType.SNACK,
  },
  {
    id: 'caesar-salad',
    nameZh: '凯撒鸡肉轻食沙拉',
    nameEn: 'Caesar Chicken Salad',
    portionZh: '含全份沙拉酱',
    portionEn: 'With full dressing',
    calories: 480,
    macros: { protein: 28, carbs: 24, fat: 30 },
    defaultMeal: MealType.LUNCH,
  },
  {
    id: 'fried-chicken-set',
    nameZh: '脆皮炸鸡配冰可乐',
    nameEn: 'Crispy Fried Chicken & Cola',
    portionZh: '3块 + 中杯可乐',
    portionEn: '3 pcs + med cola',
    calories: 760,
    macros: { protein: 32, carbs: 64, fat: 42 },
    defaultMeal: MealType.DINNER,
  },
  {
    id: 'boiled-eggs',
    nameZh: '水煮鸡蛋 (2个)',
    nameEn: 'Boiled Eggs (2 large)',
    portionZh: '约 100g',
    portionEn: '~100g',
    calories: 155,
    macros: { protein: 13, carbs: 1, fat: 11 },
    defaultMeal: MealType.BREAKFAST,
  },
  {
    id: 'oatmeal-milk',
    nameZh: '燕麦牛奶碗',
    nameEn: 'Oatmeal with Milk',
    portionZh: '燕麦50g + 牛奶250ml',
    portionEn: '50g oats + 250ml milk',
    calories: 340,
    macros: { protein: 15, carbs: 46, fat: 10 },
    defaultMeal: MealType.BREAKFAST,
  },
  {
    id: 'chicken-salad',
    nameZh: '香煎鸡胸肉沙拉',
    nameEn: 'Grilled Chicken Breast Salad',
    portionZh: '鸡胸150g + 时蔬',
    portionEn: '150g chicken + greens',
    calories: 320,
    macros: { protein: 40, carbs: 14, fat: 11 },
    defaultMeal: MealType.LUNCH,
  },
  {
    id: 'rice-bowl',
    nameZh: '杂粮米饭',
    nameEn: 'Mixed Grain Rice',
    portionZh: '1碗 (约180g)',
    portionEn: '1 bowl (~180g)',
    calories: 215,
    macros: { protein: 5, carbs: 46, fat: 1 },
    defaultMeal: MealType.LUNCH,
  },
  {
    id: 'salmon-quinoa',
    nameZh: '三文鱼藜麦饭',
    nameEn: 'Salmon & Quinoa Bowl',
    portionZh: '三文鱼150g + 藜麦120g',
    portionEn: '150g salmon + 120g quinoa',
    calories: 510,
    macros: { protein: 38, carbs: 34, fat: 24 },
    defaultMeal: MealType.DINNER,
  },
  {
    id: 'greek-yogurt',
    nameZh: '无糖希腊酸奶',
    nameEn: 'Plain Greek Yogurt',
    portionZh: '1杯 (150g)',
    portionEn: '1 cup (150g)',
    calories: 110,
    macros: { protein: 15, carbs: 6, fat: 3 },
    defaultMeal: MealType.SNACK,
  },
  {
    id: 'latte-unsweetened',
    nameZh: '无糖拿铁',
    nameEn: 'Unsweetened Latte',
    portionZh: '中杯 (350ml)',
    portionEn: 'Medium (350ml)',
    calories: 130,
    macros: { protein: 7, carbs: 10, fat: 7 },
    defaultMeal: MealType.SNACK,
  },
  {
    id: 'banana',
    nameZh: '香蕉',
    nameEn: 'Banana',
    portionZh: '1根中等大小',
    portionEn: '1 medium',
    calories: 105,
    macros: { protein: 1, carbs: 27, fat: 0 },
    defaultMeal: MealType.SNACK,
  },
];
