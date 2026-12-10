import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { GraduationCap } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FacultyPortal } from './components/FacultyPortal';
import { StudentPortal } from './components/StudentPortal';
import { auth } from './firebase';
import { fetchUserProfile } from './services/campusService';
import type { UserProfile } from './types/campus';

function CampusAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const fetched = await fetchUserProfile(user.uid);
        setProfile(fetched);
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-11 h-11 rounded-xl bg-navy-900 text-white flex items-center justify-center mb-4">
          <GraduationCap className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-700">
          Loading Campus Event Management System...
        </p>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <AuthGate
        firebaseUser={firebaseUser}
        onProfileCreated={(created) => setProfile(created)}
      />
    );
  }

  if (profile.role === 'faculty') {
    return (
      <FacultyPortal
        profile={profile}
        onProfileUpdated={(updated) => setProfile(updated)}
      />
    );
  }

  return (
    <StudentPortal
      profile={profile}
      onProfileUpdated={(updated) => setProfile(updated)}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CampusAppContent />
    </ErrorBoundary>
  );
}
