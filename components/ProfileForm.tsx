// components/ProfileForm.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { ActivityLevel, Gender, NutritionGoal, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import NumberSpinnerInput from './NumberSpinnerInput';
import { buildProfile } from '../services/calorieService';
import { Flame, TrendingDown, HeartPulse, Dumbbell, User } from 'lucide-react';

interface ProfileFormProps {
  initialProfile?: Profile | null;
  onSubmit: (profile: Profile) => void;
  onCancel?: () => void;
  showCancel?: boolean;
}

const ProfileForm: React.FC<ProfileFormProps> = ({
  initialProfile,
  onSubmit,
  onCancel,
  showCancel = true,
}) => {
  const { translations } = useLanguage();
  const [name, setName] = useState<string>(initialProfile?.name || '');
  const [age, setAge] = useState<number>(initialProfile?.age || 28);
  const [gender, setGender] = useState<Gender>(initialProfile?.gender || Gender.MALE);
  const [height, setHeight] = useState<number>(initialProfile?.height || 175);
  const [weight, setWeight] = useState<number>(initialProfile?.weight || 70);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile?.activityLevel || ActivityLevel.MODERATELY_ACTIVE,
  );
  const [goal, setGoal] = useState<NutritionGoal>(
    initialProfile?.goal || NutritionGoal.MAINTAIN,
  );

  useEffect(() => {
    if (initialProfile) {
      setName(initialProfile.name);
      setAge(initialProfile.age);
      setGender(initialProfile.gender);
      setHeight(initialProfile.height);
      setWeight(initialProfile.weight);
      setActivityLevel(initialProfile.activityLevel);
      setGoal(initialProfile.goal);
    } else {
      setName('');
      setAge(28);
      setGender(Gender.MALE);
      setHeight(175);
      setWeight(70);
      setActivityLevel(ActivityLevel.MODERATELY_ACTIVE);
      setGoal(NutritionGoal.MAINTAIN);
    }
  }, [initialProfile]);

  const previewProfile = useMemo(
    () =>
      buildProfile({
        id: initialProfile?.id,
        name: name || 'Preview',
        age,
        gender,
        height,
        weight,
        activityLevel,
        goal,
      }),
    [initialProfile?.id, name, age, gender, height, weight, activityLevel, goal],
  );

  const bmiLabelMap = {
    underweight: translations.bmiUnderweight,
    normal: translations.bmiNormal,
    overweight: translations.bmiOverweight,
    obese: translations.bmiObese,
  };

  const goalOptions = [
    {
      value: NutritionGoal.LOSE_WEIGHT,
      label: translations.goalLoseWeight,
      desc: translations.goalLoseWeightDesc,
      icon: TrendingDown,
      accent: 'emerald',
    },
    {
      value: NutritionGoal.MAINTAIN,
      label: translations.goalMaintain,
      desc: translations.goalMaintainDesc,
      icon: HeartPulse,
      accent: 'sky',
    },
    {
      value: NutritionGoal.GAIN_MUSCLE,
      label: translations.goalGainMuscle,
      desc: translations.goalGainMuscleDesc,
      icon: Dumbbell,
      accent: 'amber',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(
      buildProfile({
        id: initialProfile?.id,
        name: name.trim(),
        age,
        gender,
        height,
        weight,
        activityLevel,
        goal,
      }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label htmlFor="profileName" className="block text-slate-700 text-sm font-semibold mb-1.5">
            {translations.profileName}
          </label>
          <div className="relative">
            <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              id="profileName"
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-slate-900 font-medium transition"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={translations.enterProfileName}
              required
            />
          </div>
        </div>

        <div>
          <span className="block text-slate-700 text-sm font-semibold mb-1.5">
            {translations.gender}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: Gender.MALE, label: translations.male },
              { value: Gender.FEMALE, label: translations.female },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setGender(item.value)}
                className={`py-2.5 rounded-xl font-semibold text-sm border transition cursor-pointer ${
                  gender === item.value
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <NumberSpinnerInput
          id="age"
          label={translations.age}
          value={age}
          onChange={setAge}
          min={10}
          max={110}
          step={1}
        />

        <NumberSpinnerInput
          id="height"
          label={translations.height}
          value={height}
          onChange={setHeight}
          min={100}
          max={240}
          step={1}
          unit="cm"
        />

        <NumberSpinnerInput
          id="weight"
          label={translations.weight}
          value={weight}
          onChange={setWeight}
          min={25}
          max={250}
          step={0.5}
          unit="kg"
        />

        <div className="md:col-span-2">
          <label htmlFor="activityLevel" className="block text-slate-700 text-sm font-semibold mb-1.5">
            {translations.activityLevel}
          </label>
          <select
            id="activityLevel"
            value={activityLevel}
            onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none text-slate-800 text-sm font-medium transition"
          >
            <option value={ActivityLevel.SEDENTARY}>{translations.sedentary}</option>
            <option value={ActivityLevel.LIGHTLY_ACTIVE}>{translations.lightlyActive}</option>
            <option value={ActivityLevel.MODERATELY_ACTIVE}>{translations.moderatelyActive}</option>
            <option value={ActivityLevel.VERY_ACTIVE}>{translations.veryActive}</option>
            <option value={ActivityLevel.SUPER_ACTIVE}>{translations.superActive}</option>
          </select>
        </div>
      </div>

      {/* Goal Selector */}
      <div>
        <span className="block text-slate-700 text-sm font-semibold mb-2">
          {translations.goalLabel}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {goalOptions.map((opt) => {
            const Icon = opt.icon;
            const active = goal === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGoal(opt.value)}
                className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                  active
                    ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/15'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-emerald-600' : 'text-slate-400'}`}
                  />
                  <span className={`font-bold text-sm ${active ? 'text-emerald-900' : 'text-slate-800'}`}>
                    {opt.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Preview Panel */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-100 flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5" />
            {translations.livePreviewTitle}
          </span>
          <span className="text-xs font-medium bg-white/15 px-2.5 py-0.5 rounded-full">
            BMI {previewProfile.bmi} · {bmiLabelMap[previewProfile.bmiCategory]}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-emerald-100">{translations.bmrShort}</div>
            <div className="text-lg font-extrabold">{previewProfile.bmr}</div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-emerald-100">{translations.tdeeShort}</div>
            <div className="text-lg font-extrabold">{previewProfile.tdee}</div>
          </div>
          <div className="bg-white/20 rounded-xl p-2.5 ring-1 ring-white/30">
            <div className="text-[11px] text-emerald-50 font-semibold">{translations.dailyTarget}</div>
            <div className="text-lg font-extrabold">{previewProfile.dailyCalorieTarget}</div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-around text-xs text-emerald-50/90 pt-2 border-t border-white/15">
          <span>
            {translations.protein}: <strong>{previewProfile.macroTargets.protein}g</strong>
          </span>
          <span>
            {translations.carbs}: <strong>{previewProfile.macroTargets.carbs}g</strong>
          </span>
          <span>
            {translations.fat}: <strong>{previewProfile.macroTargets.fat}g</strong>
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-1">
        {showCancel && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition cursor-pointer"
          >
            {translations.cancel}
          </button>
        )}
        <button
          type="submit"
          className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 transition cursor-pointer"
        >
          {initialProfile ? translations.updateProfile : translations.addProfile}
        </button>
      </div>
    </form>
  );
};

export default ProfileForm;
