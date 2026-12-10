import { useState } from 'react';
import { Check, Shield, UserCheck } from 'lucide-react';
import { updateUserProfile } from '../services/campusService';
import {
  ACADEMIC_YEARS,
  CAMPUS_DEPARTMENTS,
  formatTimestamp,
  validateProfileInput,
  type UserProfile,
} from '../types/campus';

interface ProfileViewProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
}

export function ProfileView({ profile, onProfileUpdated }: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [department, setDepartment] = useState(profile.department);
  const [campusId, setCampusId] = useState(profile.campusId);
  const [academicYear, setAcademicYear] = useState(profile.academicYear);
  const [designation, setDesignation] = useState(profile.designation);
  const [phone, setPhone] = useState(profile.phone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isStudent = profile.role === 'student';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const validationError = validateProfileInput({
      displayName,
      department,
      campusId,
      academicYear: isStudent ? academicYear : 'N/A',
      designation: !isStudent ? designation : 'Student',
      phone,
      role: profile.role,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const updated = await updateUserProfile(profile.uid, {
        displayName,
        department,
        campusId,
        academicYear: isStudent ? academicYear : 'N/A',
        designation: !isStudent ? designation : 'Student',
        phone,
      });
      onProfileUpdated(updated);
      setSavedNotice(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save profile changes.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-navy-900 text-white flex items-center justify-center text-lg font-bold shrink-0">
              {profile.displayName
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {profile.displayName}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {isStudent ? 'Student' : 'Faculty Coordinator'} ·{' '}
                {profile.department}
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Member since {formatTimestamp(profile.createdAt)}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Verified Email (Read-only)
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={profile.email}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 text-slate-500 border border-slate-200 rounded-lg cursor-not-allowed"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Assigned Portal Role
              </label>
              <div
                id="profile-role"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 text-slate-700 border border-slate-200 rounded-lg flex items-center gap-2"
              >
                <Shield className="w-4 h-4 text-navy-700" />
                <span>
                  {isStudent ? 'Student Portal' : 'Faculty Coordinator Portal'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>

            <div>
              <label
                htmlFor="profile-campus-id"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {isStudent ? 'Roll Number / Student ID' : 'Faculty Employee ID'}
              </label>
              <input
                id="profile-campus-id"
                type="text"
                required
                maxLength={40}
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-dept"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Academic Department
              </label>
              <select
                id="profile-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
              >
                {CAMPUS_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {isStudent ? (
              <div>
                <label
                  htmlFor="profile-year"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Academic Year
                </label>
                <select
                  id="profile-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy-700"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="profile-designation"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Coordinator Designation
                </label>
                <input
                  id="profile-designation"
                  type="text"
                  required
                  maxLength={80}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                />
              </div>
            )}
          </div>

          <div className="sm:w-1/2 sm:pr-2">
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Contact Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              maxLength={24}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>Your profile information has been updated.</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" />
              <span>{saving ? 'Saving Changes...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
