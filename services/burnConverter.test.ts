// services/burnConverter.test.ts
import { describe, expect, it } from 'vitest';
import {
  convertCaloriesToEquivalents,
  getDemoAnalysisResult,
  getFallbackPersonaComments,
  inferTrafficLight,
} from './burnConverter';

describe('burnConverter', () => {
  it('converts calories using 150 kcal/bowl rice and 9 kcal/min jog', () => {
    const res = convertCaloriesToEquivalents(450);
    expect(res.riceBowls).toBe(3.0);
    expect(res.jogMinutes).toBe(50);
    expect(res.jumpRopeMinutes).toBe(38);
  });

  it('infers traffic light using single-meal calories + macro ratios', () => {
    // <= 300 kcal -> green
    expect(inferTrafficLight(240, { protein: 20, carbs: 20, fat: 8 }, 8)).toBe('green');
    // high protein low fat <= 500 -> green
    expect(inferTrafficLight(420, { protein: 38, carbs: 40, fat: 10 }, 8)).toBe('green');
    // 300~600 balanced -> yellow
    expect(inferTrafficLight(460, { protein: 20, carbs: 55, fat: 16 }, 7)).toBe('yellow');
    // > 600 -> red
    expect(inferTrafficLight(650, { protein: 25, carbs: 70, fat: 28 }, 6)).toBe('red');
    // high fat ratio > 45% & > 350 kcal -> red
    expect(inferTrafficLight(420, { protein: 8, carbs: 25, fat: 32 }, 5)).toBe('red');
  });

  it('provides fallback persona comments mentioning the food name', () => {
    const zh = getFallbackPersonaComments('炸鸡汉堡', 680, 'red', 'zh');
    expect(zh.bestie).toContain('炸鸡汉堡');
    expect(zh.coach).toContain('680');
    expect(zh.gentle.length).toBeGreaterThan(5);
  });

  it('returns all 3 persona comments in demo result for instant switching', () => {
    const demo = getDemoAnalysisResult('bestie', 'zh');
    expect(demo.personaComments.bestie).not.toBe(demo.personaComments.coach);
    expect(demo.personaComments.gentle).toBeTruthy();
  });
});
