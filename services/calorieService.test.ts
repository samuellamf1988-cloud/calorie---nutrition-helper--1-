// services/calorieService.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildCompleteProfile,
  calculateBMI,
  calculateBMR,
  calculateDailyCalorieTarget,
  calculateMacroTargets,
  calculateTDEE,
  getRecentDateKeys,
} from './calorieService';
import { ActivityLevel, Gender, NutritionGoal } from '../types';

describe('calorieService', () => {
  it('calculates Mifflin-St Jeor BMR accurately for male and female', () => {
    expect(calculateBMR(Gender.MALE, 70, 175, 30)).toBe(1649);
    expect(calculateBMR(Gender.FEMALE, 55, 165, 28)).toBe(1280);
  });

  it('calculates TDEE based on activity multiplier', () => {
    expect(calculateTDEE(1649, ActivityLevel.SEDENTARY)).toBe(1979);
    expect(calculateTDEE(1649, ActivityLevel.MODERATELY_ACTIVE)).toBe(2556);
  });

  it('calculates BMI and categorizes properly', () => {
    expect(calculateBMI(50, 175)).toEqual({ bmi: 16.3, category: 'underweight' });
    expect(calculateBMI(70, 175)).toEqual({ bmi: 22.9, category: 'normal' });
    expect(calculateBMI(82, 175)).toEqual({ bmi: 26.8, category: 'overweight' });
    expect(calculateBMI(100, 175)).toEqual({ bmi: 32.7, category: 'obese' });
  });

  it('enforces safe calorie minimums when losing weight', () => {
    expect(calculateDailyCalorieTarget(1500, NutritionGoal.LOSE_WEIGHT, Gender.FEMALE)).toBe(1200);
    expect(calculateDailyCalorieTarget(1800, NutritionGoal.LOSE_WEIGHT, Gender.MALE)).toBe(1500);
    expect(calculateDailyCalorieTarget(2400, NutritionGoal.GAIN_MUSCLE, Gender.MALE)).toBe(2700);
  });

  it('calculates macro targets according to nutrition goal', () => {
    const macros = calculateMacroTargets(2000, NutritionGoal.LOSE_WEIGHT);
    expect(macros).toEqual({ protein: 150, carbs: 200, fat: 67 });
  });

  it('upgrades legacy v1 profile objects cleanly with sensible defaults', () => {
    const upgraded = buildCompleteProfile({
      id: 'legacy_1',
      name: 'Sam',
      age: 30,
      gender: Gender.MALE,
      height: 175,
      weight: 70.46,
    });
    expect(upgraded.weight).toBe(70.5);
    expect(upgraded.activityLevel).toBe(ActivityLevel.LIGHTLY_ACTIVE);
    expect(upgraded.goal).toBe(NutritionGoal.MAINTAIN);
    expect(upgraded.bmr).toBeGreaterThan(1600);
    expect(upgraded.tdee).toBeGreaterThan(upgraded.bmr);
    expect(upgraded.macroTargets.protein).toBeGreaterThan(100);
  });

  it('returns ordered recent date keys', () => {
    const anchor = new Date(2026, 11, 10); // 2026-12-10
    const keys = getRecentDateKeys(3, anchor);
    expect(keys).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
  });
});
