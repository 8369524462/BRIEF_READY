import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Loader2, LogIn } from 'lucide-react';
import { PROJECT_TYPES, SUPPORTED_LANGUAGES } from '../data/templates';
import type { UserProfile } from '../types';

interface SettingsProfileViewProps {
  mode: 'settings' | 'profile';
  user: User | null;
  profile: UserProfile | null;
  onSignIn: () => void;
  onSaveProfile: (
    updates: Partial<
      Pick<UserProfile, 'displayName' | 'roleTitle' | 'defaultLanguage' | 'defaultProjectType'>
    >
  ) => Promise<void>;
}

export const SettingsProfileView: React.FC<SettingsProfileViewProps> = ({
  mode,
  user,
  profile,
  onSignIn,
  onSaveProfile,
}) => {
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [roleTitle, setRoleTitle] = useState(profile?.roleTitle || 'Product Lead');
  const [defaultLanguage, setDefaultLanguage] = useState(
    profile?.defaultLanguage || 'English'
  );
  const [defaultProjectType, setDefaultProjectType] = useState(
    profile?.defaultProjectType || 'Website'
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setRoleTitle(profile?.roleTitle || 'Product Lead');
    setDefaultLanguage(profile?.defaultLanguage || 'English');
    setDefaultProjectType(profile?.defaultProjectType || 'Website');
  }, [profile, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || user.displayName || 'User',
        roleTitle: roleTitle.trim() || 'Team Member',
        defaultLanguage,
        defaultProjectType,
      });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1C1917]">
          {mode === 'settings' ? 'Workspace Settings' : 'Account Profile'}
        </h1>
        <p className="text-sm text-[#78716C] mt-1">
          {mode === 'settings'
            ? 'Configure default analysis language and project templates for new briefs.'
            : 'Manage your BriefReady display identity for team collaboration.'}
        </p>
      </div>

      {!user ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#1C1917]">
            Sign in to save your profile and workspace defaults
          </p>
          <p className="text-xs text-[#78716C]">
            Your preferences sync automatically across all your saved project briefs.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In with Google
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-5"
        >
          {mode === 'profile' ? (
            <>
              <div className="flex items-center gap-4 pb-4 border-b border-[#E6E0D6]">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-[#E6E0D6]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#EAE3D8] border border-[#DDD5C9] flex items-center justify-center font-semibold text-[#44403C]">
                    {(displayName || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">{user.email}</p>
                  <p className="text-xs text-[#78716C]">Verified Google Account</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-medium text-[#57534E] mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-role"
                    className="block text-xs font-medium text-[#57534E] mb-1.5"
                  >
                    Role / Title
                  </label>
                  <input
                    id="profile-role"
                    type="text"
                    maxLength={100}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="e.g., Freelance Developer, Team Lead"
                    className="w-full px-3 py-2 text-sm bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="default-language"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Default Brief Language
                </label>
                <select
                  id="default-language"
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDD5C9] rounded-lg bg-[#FDFCFA] focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="default-project-type"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Default Project Template
                </label>
                <select
                  id="default-project-type"
                  value={defaultProjectType}
                  onChange={(e) => setDefaultProjectType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#DDD5C9] rounded-lg bg-[#FDFCFA] focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                >
                  {PROJECT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#E6E0D6]">
            {savedBanner ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check className="w-4 h-4" />
                Saved to your account
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
