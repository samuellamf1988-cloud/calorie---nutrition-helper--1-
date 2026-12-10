// components/ProfileManager.tsx
import React, { useState } from 'react';
import { NutritionGoal, Profile } from '../types';
import { useLanguage } from '../context/LanguageContext';
import ProfileForm from './ProfileForm';
import { Plus, Pencil, Trash2, Check, Flame, Target, User } from 'lucide-react';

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
      cls: 'bg-[#FBEAE2] text-[#B24C24] border-[#F0D2C2]',
    },
    [NutritionGoal.MAINTAIN]: {
      label: translations.goalMaintain,
      cls: 'bg-[#E6F1EA] text-[#1F5E47] border-[#CBE0D4]',
    },
    [NutritionGoal.GAIN_MUSCLE]: {
      label: translations.goalGainMuscle,
      cls: 'bg-[#FAF0E1] text-[#966517] border-[#ECD9B8]',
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="editorial-eyebrow text-[#8D897F] mb-1">MEMBER PROFILES</p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#17342A]">
            {translations.profileManagerTitle}
          </h2>
          <p className="text-sm text-[#6E6C64] mt-1">{translations.profileManagerSubtitle}</p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => {
              setEditingProfile(null);
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#17342A] text-[#F9F6EE] text-sm font-semibold hover:bg-[#234B3D] shadow-sm shadow-[#17342A]/20 transition cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            {translations.createNewProfile}
          </button>
        )}
      </div>

      {showForm && (
        <div className="bento-card rounded-[32px] p-6 sm:p-8">
          <h3 className="font-editorial text-2xl font-bold text-[#17342A] mb-6">
            {editingProfile ? translations.editProfileTitle : translations.addProfile}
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
      )}

      {!showForm && profiles.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {profiles.map((profile) => {
            const isActive = activeProfile?.id === profile.id;
            const badge = goalBadgeMap[profile.goal];
            return (
              <div
                key={profile.id}
                className={`bento-card bento-card-hover rounded-[28px] p-6 ${
                  isActive ? 'ring-2 ring-[#17342A] border-[#17342A]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`h-13 w-13 rounded-2xl flex items-center justify-center font-editorial font-bold text-xl ${
                        isActive
                          ? 'bg-[#17342A] text-[#F9F6EE]'
                          : 'bg-[#EFEAE0] text-[#17342A]'
                      }`}
                    >
                      {profile.name.slice(0, 1).toUpperCase() || <User className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-editorial text-xl font-bold text-[#17342A]">
                          {profile.name}
                        </h3>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#7A776E] mt-1 font-medium">
                        {profile.age} · {profile.height} cm · {profile.weight} kg · BMI {profile.bmi}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-[#EAE3D5]">
                  <div className="bg-[#F8F5EE] rounded-2xl p-3 text-center">
                    <p className="text-[10px] text-[#8D897F] font-bold uppercase tracking-wider">BMR</p>
                    <p className="font-editorial text-lg font-bold text-[#17342A] mt-0.5 flex items-center justify-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-[#D4663A]" />
                      {profile.bmr}
                    </p>
                  </div>
                  <div className="bg-[#F8F5EE] rounded-2xl p-3 text-center">
                    <p className="text-[10px] text-[#8D897F] font-bold uppercase tracking-wider">TDEE</p>
                    <p className="font-editorial text-lg font-bold text-[#17342A] mt-0.5">{profile.tdee}</p>
                  </div>
                  <div className="bg-[#E8F2EC] rounded-2xl p-3 text-center">
                    <p className="text-[10px] text-[#1F5E47] font-bold uppercase tracking-wider">
                      {translations.dailyTarget}
                    </p>
                    <p className="font-editorial text-lg font-bold text-[#17342A] mt-0.5 flex items-center justify-center gap-1">
                      <Target className="h-3.5 w-3.5 text-[#2E6B55]" />
                      {profile.dailyCalorieTarget}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mt-5">
                  <button
                    type="button"
                    onClick={() => onSelectProfile(profile.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#E6F1EA] text-[#1F5E47] border border-[#CBE0D4]'
                        : 'bg-[#17342A] text-[#F9F6EE] hover:bg-[#234B3D]'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    {isActive ? translations.currentActive : translations.selectProfile}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile(profile);
                      setShowForm(true);
                    }}
                    className="p-2.5 rounded-full border border-[#E2DACA] text-[#595B55] hover:bg-[#EFEAE0] hover:text-[#17342A] transition cursor-pointer"
                    aria-label={`${translations.edit} ${profile.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(profile)}
                    className="p-2.5 rounded-full border border-[#F0D6D3] text-[#B23D32] hover:bg-[#FBEAE8] transition cursor-pointer"
                    aria-label={`${translations.delete} ${profile.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
