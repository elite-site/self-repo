import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { StudentSession } from '@/shared/types';
import { directoryApi } from '@/features/directory/api';
import { authApi } from '@/features/auth/api';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { HomeHero } from './components/HomeHero';
import { HomeStudentStrip } from './components/HomeStudentStrip';
import { HomeSearchBand } from './components/HomeSearchBand';
import { HomeSpotlightSection } from './components/HomeSpotlightCard';
import { HomeEventsBand } from './components/HomeEventsBand';

interface HomePageProps {
  session: StudentSession | null;
  onLogout: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ session, onLogout }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const {
    data: randomData,
    isPending: studentsLoading,
    error: studentsQueryError,
    refetch: loadFeaturedStudents,
  } = useQuery({
    queryKey: ['public', 'home-random-students'],
    queryFn: () => directoryApi.getPublicRandomStudents(),
    staleTime: 60_000, // re-randomize roughly every minute so the homepage feels fresh
    gcTime: 5 * 60_000,
  });

  const spotlightStudents = Array.isArray(randomData?.spotlight)
    ? randomData.spotlight
        .filter((s): s is typeof s & { id: string; name: string } => Boolean(s.id && s.name))
        .map((s) => ({
          id: s.id,
          name: s.name,
          rollNo: s.rollNo,
          year: s.year ?? undefined,
          section: s.section ?? undefined,
          profile: s.profile
            ? {
                photoUrl: typeof (s.profile as { photoUrl?: string }).photoUrl
                  ? (s.profile as { photoUrl?: string }).photoUrl
                  : undefined,
                bio: (s.profile as any).bio ?? undefined,
              }
            : undefined,
        }))
    : [];

  const stripStudents = Array.isArray(randomData?.strip)
    ? randomData.strip
        .filter((s): s is typeof s & { id: string; name: string } => Boolean(s.id && s.name))
        .map((s) => ({
          id: s.id,
          name: s.name,
          rollNo: s.rollNo,
          year: s.year ?? undefined,
          section: s.section ?? undefined,
          profile: s.profile
            ? {
                photoUrl: typeof (s.profile as { photoUrl?: string }).photoUrl
                  ? (s.profile as { photoUrl?: string }).photoUrl
                  : undefined,
                bio: (s.profile as any).bio ?? undefined,
              }
            : undefined,
        }))
    : [];

  // Combined list for the hero's featuredStudents prop (strip + spotlight, deduped by id)
  const featuredStudents = [...stripStudents, ...spotlightStudents.filter((s) => !stripStudents.some((t) => t.id === s.id))];

  const studentTotal = spotlightStudents.length + stripStudents.length;
  const studentsError = studentsQueryError
    ? (studentsQueryError instanceof Error ? studentsQueryError.message : 'Unable to load spotlight students.')
    : null;

  useEffect(() => {
    document.title = 'ELITE Student Portal — Department of IT, SASI';
  }, []);

  if (session) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchQuery.trim();
    if (!clean) {
      navigate('/students');
      return;
    }
    navigate(`/students?search=${encodeURIComponent(clean)}`);
  };

  const handleSignIn = () => {
    window.location.href = authApi.getOAuthAuthorizeUrl();
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-surface-canvas text-ink">
      <Navbar session={session} onLogout={onLogout} />

      <main className="flex-1">
        {/* 1. Asymmetric 12-col editorial-kinetic showcase */}
        <HomeHero
          onSignIn={handleSignIn}
          studentTotal={studentTotal}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSearch={handleSearch}
          featuredStudents={featuredStudents}
        />

        {/* 2. Living proof: scrolling strip of 2 random student avatar chips */}
        <HomeStudentStrip students={stripStudents} loading={studentsLoading} />

        {/* 3. Spotlight cards — 3 students, scroll-reveal stagger */}
        <HomeSpotlightSection
          loading={studentsLoading}
          students={spotlightStudents}
          error={studentsError}
          onRetry={loadFeaturedStudents}
        />

        {/* 4. Search — slide-in-left/right reveal */}
        <HomeSearchBand
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSearch={handleSearch}
        />

        {/* 5. Events CTA — scale-pop reveal */}
        <HomeEventsBand />
      </main>

      <FooterReveal />
    </div>
  );
};

export default HomePage;
