// components/ProfileForm.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { ActivityLevel, Gender, NutritionGoal, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import NumberSpinnerInput from './NumberSpinnerInput';
import { buildProfile } from '../services/calorieService';
import { Flame, Activity, Target, Scale } from 'lucide-react';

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
    initialProfile?.activityLevel || ActivityLevel.LIGHTLY_ACTIVE,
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const completed = buildProfile({
      id: initialProfile?.id,
      createdAt: initialProfile?.createdAt,
      name: name.trim(),
      age,
      gender,
      height,
      weight,
      activityLevel,
      goal,
    });
    onSubmit(completed);
  };

  const goalOptions = [
    {
      value: NutritionGoal.LOSE_WEIGHT,
      label: translations.goalLoseWeight,
      desc: translations.goalLoseWeightDesc,
    },
    {
      value: NutritionGoal.MAINTAIN,
      label: translations.goalMaintain,
      desc: translations.goalMaintainDesc,
    },
    {
      value: NutritionGoal.GAIN_MUSCLE,
      label: translations.goalGainMuscle,
      desc: translations.goalGainMuscleDesc,
    },
  ];

  const activityOptions = [
    { value: ActivityLevel.SEDENTARY, label: translations.sedentary },
    { value: ActivityLevel.LIGHTLY_ACTIVE, label: translations.lightlyActive },
    { value: ActivityLevel.MODERATELY_ACTIVE, label: translations.moderatelyActive },
    { value: ActivityLevel.VERY_ACTIVE, label: translations.veryActive },
    { value: ActivityLevel.SUPER_ACTIVE, label: translations.superActive },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label htmlFor="profileName" className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
            {translations.profileName}
          </label>
          <input
            type="text"
            id="profileName"
            className="w-full px-4 py-3 bg-[#F7F8FA] border border-[#E6E8EE] rounded-2xl focus:bg-[#FDFBF7] focus:outline-none focus:border-[#E06D44] focus:ring-2 focus:ring-[#E06D44]/12 transition text-[#2D231E] font-medium"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={translations.enterProfileName}
            required
          />
        </div>

        {/* Gender Segmented Pill */}
        <div>
          <span className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
            {translations.gender}
          </span>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EFEFF4] border border-[#E6E8EE] rounded-2xl">
            <button
              type="button"
              onClick={() => setGender(Gender.MALE)}
              className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                gender === Gender.MALE
                  ? 'bg-[#E06D44] text-[#F9F6EE] shadow-xs'
                  : 'text-[#595B55] hover:text-[#2D231E]'
              }`}
            >
              {translations.male}
            </button>
            <button
              type="button"
              onClick={() => setGender(Gender.FEMALE)}
              className={`py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                gender === Gender.FEMALE
                  ? 'bg-[#E06D44] text-[#F9F6EE] shadow-xs'
                  : 'text-[#595B55] hover:text-[#2D231E]'
              }`}
            >
              {translations.female}
            </button>
          </div>
        </div>

        <NumberSpinnerInput
          id="age"
          label={translations.age}
          value={age}
          onChange={setAge}
          min={10}
          max={110}
        />

        <NumberSpinnerInput
          id="height"
          label={translations.height}
          value={height}
          onChange={setHeight}
          min={100}
          max={240}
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
      </div>

      {/* Activity Level */}
      <div>
        <label htmlFor="activityLevel" className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
          {translations.activityLevel}
        </label>
        <select
          id="activityLevel"
          value={activityLevel}
          onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
          className="w-full px-4 py-3 bg-[#F7F8FA] border border-[#E6E8EE] rounded-2xl focus:bg-[#FDFBF7] focus:outline-none focus:border-[#E06D44] focus:ring-2 focus:ring-[#E06D44]/12 text-sm font-medium text-[#2D231E] transition"
        >
          {activityOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Goal Cards */}
      <div>
        <span className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-2">
          {translations.goalLabel}
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {goalOptions.map((opt) => {
            const selected = goal === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setGoal(opt.value)}
                className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
                  selected
                    ? 'border-[#E06D44] bg-[#FDF0EA]/65 ring-2 ring-[#17342A]/12'
                    : 'border-[#E6E8EE] bg-[#F7F8FA]/70 hover:border-[#C9BEA8]'
                }`}
              >
                <p className={`font-editorial text-base font-bold ${selected ? 'text-[#2D231E]' : 'text-[#2D342E]'}`}>
                  {opt.label}
                </p>
                <p className="text-xs text-[#6E6C64] mt-1 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Deep Forest Editorial Live Preview Card */}
      <div className="bento-forest rounded-[26px] p-5 text-[#F9F6EE] relative overflow-hidden">
        <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[#E4A853]/18 blur-2xl" />
        <div className="relative flex items-center justify-between mb-3.5">
          <span className="editorial-eyebrow text-[#A8C9B8] flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-[#E9B963]" />
            {translations.livePreviewTitle}
          </span>
          <span className="text-xs font-semibold bg-white/12 px-3 py-1 rounded-full text-[#E8F4ED]">
            BMI {previewProfile.bmi} · {bmiLabelMap[previewProfile.bmiCategory]}
          </span>
        </div>

        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white/8 rounded-2xl p-3">
            <div className="flex items-center gap-1 text-[11px] text-[#AFCBBC]">
              <Scale className="h-3 w-3" />
              BMI
            </div>
            <p className="font-editorial text-xl font-bold mt-0.5">{previewProfile.bmi}</p>
          </div>
          <div className="bg-white/8 rounded-2xl p-3">
            <div className="flex items-center gap-1 text-[11px] text-[#AFCBBC]">
              <Flame className="h-3 w-3" />
              BMR
            </div>
            <p className="font-editorial text-xl font-bold mt-0.5">{previewProfile.bmr}</p>
          </div>
          <div className="bg-white/8 rounded-2xl p-3">
            <div className="flex items-center gap-1 text-[11px] text-[#AFCBBC]">
              <Activity className="h-3 w-3" />
              TDEE
            </div>
            <p className="font-editorial text-xl font-bold mt-0.5">{previewProfile.tdee}</p>
          </div>
          <div className="bg-[#E9B963]/20 border border-[#E9B963]/35 rounded-2xl p-3">
            <div className="flex items-center gap-1 text-[11px] text-[#F5D89E] font-semibold">
              <Target className="h-3 w-3" />
              {translations.dailyTarget}
            </div>
            <p className="font-editorial text-xl font-bold text-[#FBE4B4] mt-0.5">
              {previewProfile.dailyCalorieTarget}
            </p>
          </div>
        </div>

        <div className="relative mt-3.5 flex flex-wrap items-center gap-4 text-xs text-[#C7DFD1] pt-3 border-t border-white/12">
          <span>
            {translations.protein}: <strong className="text-white">{previewProfile.macroTargets.protein}g</strong>
          </span>
          <span>
            {translations.carbs}: <strong className="text-white">{previewProfile.macroTargets.carbs}g</strong>
          </span>
          <span>
            {translations.fat}: <strong className="text-white">{previewProfile.macroTargets.fat}g</strong>
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-1">
        {showCancel && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3.5 rounded-full border border-[#DCD3C2] text-[#4B504B] font-semibold text-sm hover:bg-[#EFEFF4] transition cursor-pointer"
          >
            {translations.cancel}
          </button>
        )}
        <button
          type="submit"
          className="flex-1 py-3.5 rounded-full bg-[#E06D44] text-[#F9F6EE] font-semibold text-sm hover:bg-[#CC5C35] shadow-md shadow-[#E06D44]/20 transition cursor-pointer"
        >
          {initialProfile ? translations.updateProfile : translations.addProfile}
        </button>
      </div>
    </form>
  );
};

export default ProfileForm;
