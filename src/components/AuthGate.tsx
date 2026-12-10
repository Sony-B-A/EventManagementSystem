import { useEffect, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  GraduationCap,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  checkFacultyAllowlist,
  createUserProfile,
} from '../services/campusService';
import {
  ACADEMIC_YEARS,
  CAMPUS_DEPARTMENTS,
  HERO_CAMPUS_IMAGE,
  validateProfileInput,
  type UserProfile,
  type UserRole,
} from '../types/campus';

interface AuthGateProps {
  firebaseUser: User | null;
  onProfileCreated: (profile: UserProfile) => void;
}

export function AuthGate({ firebaseUser, onProfileCreated }: AuthGateProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroError, setHeroError] = useState(false);

  // Registration form fields (used when authenticated user has no Firestore profile yet)
  const [displayName, setDisplayName] = useState(
    firebaseUser?.displayName ?? ''
  );
  const [department, setDepartment] = useState(CAMPUS_DEPARTMENTS[0]);
  const [campusId, setCampusId] = useState('');
  const [academicYear, setAcademicYear] = useState(ACADEMIC_YEARS[0]);
  const [designation, setDesignation] = useState('Faculty Coordinator');
  const [phone, setPhone] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [facultyEligible, setFacultyEligible] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  useEffect(() => {
    let active = true;
    const email = firebaseUser?.email;
    if (!email) {
      setFacultyEligible(false);
      return;
    }

    setCheckingEligibility(true);
    void checkFacultyAllowlist(email).then((res) => {
      if (!active) return;
      setFacultyEligible(res.eligible);
      if (res.eligible) {
        if (res.department && CAMPUS_DEPARTMENTS.includes(res.department)) {
          setDepartment(res.department);
        }
        if (res.designation) {
          setDesignation(res.designation);
        }
      } else {
        setSelectedRole('student');
      }
      setCheckingEligibility(false);
    });

    return () => {
      active = false;
    };
  }, [firebaseUser?.email]);

  async function handleGoogleSignIn() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in window was closed before completing.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCompleteRegistration(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setRegError(null);

    const validationError = validateProfileInput({
      displayName,
      department,
      campusId,
      academicYear: selectedRole === 'student' ? academicYear : 'N/A',
      designation: selectedRole === 'faculty' ? designation : 'Student',
      phone,
      role: selectedRole,
    });

    if (validationError) {
      setRegError(validationError);
      return;
    }

    setRegSubmitting(true);
    try {
      const profile = await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        displayName,
        role: selectedRole,
        department,
        campusId,
        academicYear: selectedRole === 'student' ? academicYear : 'N/A',
        designation: selectedRole === 'faculty' ? designation : 'Student',
        phone,
      });
      onProfileCreated(profile);
    } catch (err) {
      setRegError(
        err instanceof Error
          ? err.message
          : 'Could not complete registration. Please try again.'
      );
    } finally {
      setRegSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <GraduationCap className="w-6 h-6 text-white" />
            <span className="text-lg font-bold tracking-tight">
              Campus Event Management System
            </span>
          </div>
          <span className="hidden sm:inline text-xs text-slate-300 whitespace-nowrap shrink-0">
            Official College Events &amp; Registration Portal
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Institutional Overview */}
        <section className="lg:col-span-7 flex flex-col justify-between bg-navy-900 text-white rounded-2xl overflow-hidden border border-navy-800">
          <div className="p-8 lg:p-10">
            <p className="text-xs font-medium text-slate-300 tracking-wide mb-3">
              Centralized College Event Platform
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight mb-4 max-w-xl [text-wrap:balance]">
              One official portal for campus events, announcements, and student registrations.
            </h1>
            <p className="text-sm lg:text-base text-slate-300 leading-relaxed max-w-2xl mb-8">
              Replace scattered spreadsheets, forms, and chat threads with a unified system connecting students and faculty coordinators across competitions, cultural fests, and annual celebrations.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-navy-800/70 border border-navy-700/80 rounded-xl p-4">
                <div className="flex items-center gap-2 font-semibold text-white mb-1.5">
                  <BookOpen className="w-4 h-4 text-slate-200" />
                  <span>Student Portal</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Filter upcoming events by category and format, reserve seats in one click, and track registration status.
                </p>
              </div>
              <div className="bg-navy-800/70 border border-navy-700/80 rounded-xl p-4">
                <div className="flex items-center gap-2 font-semibold text-white mb-1.5">
                  <Building2 className="w-4 h-4 text-slate-200" />
                  <span>Faculty Coordinator Portal</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Create and publish events, manage seat capacity, inspect participant rosters, and post official notices.
                </p>
              </div>
            </div>
          </div>

          <div className="relative h-56 lg:h-64 bg-navy-950 overflow-hidden">
            {!heroError ? (
              <img
                src={HERO_CAMPUS_IMAGE}
                alt="University campus quadrangle at golden hour"
                referrerPolicy="no-referrer"
                onError={() => setHeroError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-navy-950 via-navy-900 to-navy-700 flex items-center justify-center">
                <GraduationCap className="w-12 h-12 text-white/40" />
              </div>
            )}
            <div
              className="absolute inset-0 bg-gradient-to-t from-navy-950/75 via-transparent to-navy-900/40"
              aria-hidden="true"
            />
          </div>
        </section>

        {/* Right Auth / Registration Card */}
        <section className="lg:col-span-5 flex flex-col justify-center">
          <div className="bg-white border border-slate-200 rounded-2xl p-8">
            {!firebaseUser ? (
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">
                  Sign in or register
                </h2>
                <p className="text-sm text-slate-600 mb-6">
                  Select your campus role and authenticate with your verified Google account.
                </p>

                <div className="mb-6">
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    Select Portal Role
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSelectedRole('student')}
                      className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                        selectedRole === 'student'
                          ? 'bg-navy-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Student
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRole('faculty')}
                      className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                        selectedRole === 'faculty'
                          ? 'bg-navy-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Faculty Coordinator
                    </button>
                  </div>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-3 px-4 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
                >
                  <span>
                    {authLoading
                      ? 'Connecting account...'
                      : `Continue with Google as ${selectedRole === 'student' ? 'Student' : 'Faculty Coordinator'}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="mt-6 pt-6 border-t border-slate-100 space-y-2.5 text-xs text-slate-500">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" />
                    <span>
                      First-time users complete a one-step campus registration to set their role and academic department.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-navy-700 shrink-0 mt-0.5" />
                    <span>
                      Returning users are automatically routed to their authorized Student or Faculty Coordinator portal.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCompleteRegistration} className="space-y-4">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      Complete Campus Registration
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Signed in as {firebaseUser.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOut(auth)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Switch Account
                  </button>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Account Role
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSelectedRole('student')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                        selectedRole === 'student'
                          ? 'bg-navy-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Student
                    </button>
                    <button
                      type="button"
                      disabled={!facultyEligible || checkingEligibility}
                      onClick={() => {
                        if (facultyEligible) setSelectedRole('faculty');
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                        selectedRole === 'faculty'
                          ? 'bg-navy-900 text-white'
                          : facultyEligible
                            ? 'text-slate-600 hover:text-slate-900'
                            : 'text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      Faculty Coordinator
                    </button>
                  </div>
                  {!checkingEligibility && !facultyEligible && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Faculty Coordinator accounts require institutional allowlist verification. Standard accounts register as Student.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700 focus:border-navy-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-campus-id"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      {selectedRole === 'student'
                        ? 'Roll Number / Student ID'
                        : 'Faculty Employee ID'}
                    </label>
                    <input
                      id="reg-campus-id"
                      type="text"
                      required
                      maxLength={40}
                      value={campusId}
                      onChange={(e) => setCampusId(e.target.value)}
                      placeholder={
                        selectedRole === 'student' ? 'CS2026-042' : 'FAC-108'
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      maxLength={24}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-department"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Department
                  </label>
                  <select
                    id="reg-department"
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

                {selectedRole === 'student' ? (
                  <div>
                    <label
                      htmlFor="reg-year"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Academic Year
                    </label>
                    <select
                      id="reg-year"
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
                      htmlFor="reg-designation"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Coordinator Designation
                    </label>
                    <input
                      id="reg-designation"
                      type="text"
                      required
                      maxLength={80}
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="Assistant Professor / Cultural Coordinator"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-700"
                    />
                  </div>
                )}

                {regError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                  >
                    {regError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={regSubmitting}
                  className="w-full py-3 px-4 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-semibold text-sm rounded-xl transition-colors"
                >
                  {regSubmitting
                    ? 'Creating Campus Account...'
                    : 'Complete Registration & Enter Portal'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
