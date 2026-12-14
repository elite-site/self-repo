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
    data: featuredData,
    isPending: studentsLoading,
    error: studentsQueryError,
    refetch: loadFeaturedStudents,
  } = useQuery({
    queryKey: ['public', 'home-students'],
    queryFn: () => directoryApi.getPublicStudents({ limit: 6 }),
    staleTime: 5 * 60_000,
  });

  const rawStudents = Array.isArray(featuredData?.students)
    ? featuredData.students
        .filter((s): s is typeof s & { id: string; name: string } => Boolean(s.id && s.name))
    : [];

  // Compute a completeness score (0-1) for each student:
  //   - has photo (0.3)
  //   - has bio (0.3)
  //   - has skills (0.4)
  // Sort by completeness first, then shuffle within buckets for randomness
  const scored = rawStudents.map((s) => {
    const profile = s.profile || {};
    const hasPhoto = Boolean(profile.photoUrl);
    const bioExists = Boolean((profile as any).bio);
    const skillCount = (profile.skills || []).length;
    const completeness = Math.min(
      0.3 * (hasPhoto ? 1 : 0) +
        0.3 * (bioExists ? 1 : 0) +
        0.4 * Math.min(1, skillCount / Math.max(1, skillCount)),
      1,
    );
    return { student: s, score: completeness };
  });

  // Sort descending by completeness score
  scored.sort((a, b) => b.score - a.score);

  // Shuffle within same-score buckets so high-completeness students still rise
  // but there's randomness among similarly-scored students
  const shuffled: typeof scored = [];
  let i = scored.length - 1;
  while (i >= 0) {
    const currentScore = scored[i].score;
    const bucket: typeof scored = [];
    while (i >= 0 && scored[i].score === currentScore) {
      bucket.push(scored[i]);
      i--;
    }
    // Fisher-Yates shuffle this bucket
    for (let j = bucket.length - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      ;[bucket[j], bucket[k]] = [bucket[k], bucket[j]];
    }
    shuffled.push(...bucket);
  }

  const featuredStudents = shuffled
    .slice(0, 6)
    .map((s) => ({
      id: s.student.id,
      name: s.student.name,
      rollNo: s.student.rollNo,
      year: s.student.year ?? undefined,
      section: s.student.section ?? undefined,
      profile: s.student.profile
        ? {
            photoUrl: typeof (s.student.profile as { photoUrl?: string }).photoUrl
              ? (s.student.profile as { photoUrl?: string }).photoUrl
              : undefined,
            bio: (s.student.profile as any).bio ?? undefined,
          }
        : undefined,
    }));

  const studentTotal = typeof featuredData?.total === 'number' ? featuredData.total : null;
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

  // Split students: first 3 go to spotlight cards, all go to the marquee strip
  const spotlightStudents = featuredStudents.slice(0, 3);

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

        {/* 2. Living proof: scrolling strip of student avatar chips */}
        <HomeStudentStrip students={featuredStudents} loading={studentsLoading} />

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
