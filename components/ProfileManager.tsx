// components/ProfileManager.tsx
import React, { useState } from 'react';
import { NutritionGoal, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import ProfileForm from './ProfileForm';
import { Plus, Pencil, Trash2, Check, Flame, UserCheck } from 'lucide-react';

interface ProfileManagerProps {
  profiles: Profile[];
  activeProfile: Profile | null;
  onSelectProfile: (profileId: string) => void;
  onSaveProfile: (profile: Profile) => void;
  onDeleteProfile: (profileId: string) => void;
}

const ProfileManager: React.FC<ProfileManagerProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
}) => {
  const { translations } = useLanguage();
  const [showForm, setShowForm] = useState<boolean>(profiles.length === 0);
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);

  const goalBadgeMap: Record<NutritionGoal, { label: string; cls: string }> = {
    [NutritionGoal.LOSE_WEIGHT]: {
      label: translations.goalLoseWeight,
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    [NutritionGoal.MAINTAIN]: {
      label: translations.goalMaintain,
      cls: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    [NutritionGoal.GAIN_MUSCLE]: {
      label: translations.goalGainMuscle,
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
    },
  };

  const handleFormSubmit = (profile: Profile) => {
    onSaveProfile(profile);
    setShowForm(false);
    setEditingProfile(null);
  };

  const handleDelete = (profile: Profile) => {
    const confirmed = window.confirm(
      translations.confirmDeleteProfile.replace('{profileName}', profile.name),
    );
    if (confirmed) {
      onDeleteProfile(profile.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">{translations.profileManagerTitle}</h2>
          <p className="text-sm text-slate-500 mt-1">{translations.profileManagerSubtitle}</p>
        </div>
        {!showForm && (
          <button
            onClick={() => {
              setEditingProfile(null);
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            {translations.createNewProfile}
          </button>
        )}
      </div>

      {showForm ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-900 mb-5">
            {editingProfile ? translations.updateProfile : translations.addProfile}
          </h3>
          <ProfileForm
            initialProfile={editingProfile}
            onSubmit={handleFormSubmit}
            onCancel={() => {
              setShowForm(false);
              setEditingProfile(null);
            }}
            showCancel={profiles.length > 0}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map((profile) => {
            const isActive = activeProfile?.id === profile.id;
            const badge = goalBadgeMap[profile.goal];
            return (
              <div
                key={profile.id}
                className={`rounded-3xl p-5 bg-white border transition shadow-xs ${
                  isActive
                    ? 'border-emerald-400 ring-2 ring-emerald-500/15'
                    : 'border-slate-100 hover:border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-11 w-11 rounded-2xl flex items-center justify-center font-extrabold text-base shrink-0 ${
                        isActive
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {profile.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 truncate">{profile.name}</h3>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {profile.age} · {profile.height}cm · {profile.weight}kg · BMI {profile.bmi}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setEditingProfile(profile);
                        setShowForm(true);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                      aria-label={`${translations.edit} ${profile.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(profile)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      aria-label={`${translations.delete} ${profile.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-3 gap-2 my-4 text-center">
                  <div className="bg-slate-50 rounded-xl py-2 px-1">
                    <div className="text-[11px] text-slate-400">{translations.bmrShort}</div>
                    <div className="font-bold text-slate-800 text-sm">{profile.bmr}</div>
                  </div>
                  <div className="bg-slate-50 rounded-xl py-2 px-1">
                    <div className="text-[11px] text-slate-400">{translations.tdeeShort}</div>
                    <div className="font-bold text-slate-800 text-sm">{profile.tdee}</div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl py-2 px-1">
                    <div className="text-[11px] text-emerald-600 font-medium">{translations.dailyTarget}</div>
                    <div className="font-extrabold text-emerald-700 text-sm flex items-center justify-center gap-0.5">
                      <Flame className="h-3.5 w-3.5" />
                      {profile.dailyCalorieTarget}
                    </div>
                  </div>
                </div>

                {/* Macros & Select button */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2.5 text-xs text-slate-500">
                    <span>P {profile.macroTargets.protein}g</span>
                    <span>C {profile.macroTargets.carbs}g</span>
                    <span>F {profile.macroTargets.fat}g</span>
                  </div>
                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                      <UserCheck className="h-3.5 w-3.5" />
                      {translations.currentActive}
                    </span>
                  ) : (
                    <button
                      onClick={() => onSelectProfile(profile.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-emerald-600 hover:text-white px-3 py-1.5 rounded-xl transition cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {translations.selectProfile}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProfileManager;
