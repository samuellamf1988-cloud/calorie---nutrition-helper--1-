// services/storageService.test.ts
import { describe, expect, it } from 'vitest';
import {
  createBackupPayload,
  parseBackupPayload,
  summarizeDayLogs,
} from './storageService';
import { buildProfile } from './calorieService';
import { ActivityLevel, FoodLogEntry, Gender, MealType, NutritionGoal } from '../types';

describe('storageService', () => {
  it('summarizes daily food logs accurately by profile and date', () => {
    const logs: FoodLogEntry[] = [
      {
        id: '1',
        profileId: 'p1',
        date: '2026-12-10',
        mealType: MealType.BREAKFAST,
        name: 'Eggs',
        calories: 155,
        macros: { protein: 13, carbs: 1, fat: 11 },
        source: 'manual',
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      {
        id: '2',
        profileId: 'p1',
        date: '2026-12-10',
        mealType: MealType.LUNCH,
        name: 'Chicken Salad',
        calories: 320,
        macros: { protein: 40, carbs: 14, fat: 11 },
        source: 'ai',
        createdAt: '2026-12-10T12:30:00.000Z',
      },
      {
        id: '3',
        profileId: 'p2',
        date: '2026-12-10',
        mealType: MealType.LUNCH,
        name: 'Other user meal',
        calories: 999,
        macros: { protein: 50, carbs: 100, fat: 40 },
        source: 'manual',
        createdAt: '2026-12-10T13:00:00.000Z',
      },
    ];

    const summary = summarizeDayLogs(logs, 'p1', '2026-12-10');
    expect(summary).toEqual({
      date: '2026-12-10',
      calories: 475,
      macros: { protein: 53, carbs: 15, fat: 22 },
      count: 2,
    });
  });

  it('round-trips backup payload and validates invalid input', () => {
    const profile = buildProfile({
      id: 'p1',
      name: 'Sam',
      age: 32,
      gender: Gender.MALE,
      height: 176,
      weight: 72,
      activityLevel: ActivityLevel.MODERATELY_ACTIVE,
      goal: NutritionGoal.LOSE_WEIGHT,
    });

    const payload = createBackupPayload([profile], 'p1', [], []);
    const restored = parseBackupPayload(JSON.stringify(payload));
    expect(restored.version).toBe(2);
    expect(restored.profiles).toHaveLength(1);
    expect(restored.profiles[0].dailyCalorieTarget).toBe(profile.dailyCalorieTarget);
    expect(restored.activeProfileId).toBe('p1');

    expect(() => parseBackupPayload('{"foo":"bar"}')).toThrow('INVALID_BACKUP_FORMAT');
  });
});
