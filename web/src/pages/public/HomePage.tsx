import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import type { StudentSession } from '@/shared/types';
import { useStudentIndex, type IndexedStudent } from '@/features/directory/hooks/useStudentIndex';
import type { DirectoryStudent } from '@/features/directory/types';
import { authApi } from '@/features/auth/api';
import { Navbar } from '@/shared/layout/Navbar';
import { FooterReveal } from '@/shared/layout/FooterReveal';
import { usePublicShell } from '@/shared/layout/PublicShellContext';
import { cn } from '@/shared/lib/cn';
import { HomeHero, type HeroFeaturedStudent } from './components/HomeHero';
import { HomeStudentStrip } from './components/HomeStudentStrip';
import { HomeSearchBand } from './components/HomeSearchBand';
import { HomeSpotlightSection } from './components/HomeSpotlightCard';
import { HomeEventsBand } from './components/HomeEventsBand';

interface HomePageProps {
  session: StudentSession | null;
  onLogout: () => void;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function extractSkillNames(student: DirectoryStudent): string[] {
  const raw = student.skills || student.profile?.skills || [];
  return raw
    .map((sk) => (typeof sk === 'string' ? sk : sk.skill?.name || sk.name || ''))
    .filter(Boolean);
}

function toHeroStudent(s: DirectoryStudent): HeroFeaturedStudent {
  const rawProfile = s.profile as (DirectoryStudent['profile'] & { bio?: string | null }) | null | undefined;
  return {
    id: s.id || s.rollNo,
    name: s.name || s.rollNo,
    rollNo: s.rollNo,
    year: s.year ?? undefined,
    section: s.section ?? undefined,
    skills: extractSkillNames(s),
    profile: rawProfile
      ? {
          photoUrl: typeof rawProfile.photoUrl === 'string' ? rawProfile.photoUrl : undefined,
          bio: typeof rawProfile.bio === 'string' ? rawProfile.bio : undefined,
        }
      : undefined,
  };
}

export const HomePage: React.FC<HomePageProps> = ({ session, onLogout }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const { hasShell } = usePublicShell();

  // Fresh client-side random seed on every page refresh / mount.
  const [refreshSeed] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);

  const {
    indexedStudents,
    isPending: studentsLoading,
    error: studentsQueryError,
    refetch: loadFeaturedStudents,
  } = useStudentIndex();

  const { heroStudents, stripStudents, spotlightStudents } = useMemo(() => {
    const valid = indexedStudents.filter(
      (s): s is IndexedStudent & { name: string } => Boolean((s.id || s.rollNo) && s.name),
    );

    if (valid.length === 0) {
      return { heroStudents: [], stripStudents: [], spotlightStudents: [] };
    }

    // Order client-side from the downloaded student index using the per-refresh seed.
    const shuffled = [...valid]
      .sort((a, b) => {
        const ha = hashSeed(`${refreshSeed}:main:${a.id || a.rollNo}`);
        const hb = hashSeed(`${refreshSeed}:main:${b.id || b.rollNo}`);
        return ha - hb;
      })
      .map(toHeroStudent);

    const hero = shuffled.slice(0, Math.min(8, shuffled.length));

    // Pick spotlight students starting after hero when enough students exist, otherwise wrap cleanly.
    const spotlightPool =
      shuffled.length >= 6
        ? shuffled.slice(3, 6)
        : shuffled.slice(0, Math.min(3, shuffled.length));

    const strip = [...valid]
      .sort((a, b) => {
        const ha = hashSeed(`${refreshSeed}:strip:${a.id || a.rollNo}`);
        const hb = hashSeed(`${refreshSeed}:strip:${b.id || b.rollNo}`);
        return ha - hb;
      })
      .slice(0, Math.min(18, valid.length))
      .map(toHeroStudent);

    return {
      heroStudents: hero,
      stripStudents: strip,
      spotlightStudents: spotlightPool,
    };
  }, [indexedStudents, refreshSeed]);

  const studentsError =
    studentsQueryError && indexedStudents.length === 0
      ? studentsQueryError instanceof Error
        ? studentsQueryError.message
        : 'Unable to load spotlight students.'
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
    <div
      className={cn(
        'flex min-h-[100dvh] flex-col bg-surface-canvas text-ink',
        !hasShell && 'pb-24 md:pb-0',
      )}
    >
      {!hasShell && <Navbar session={session} onLogout={onLogout} />}

      <main className="flex-1">
        {/* 1. Full-viewport kinetic editorial showcase */}
        <HomeHero
          onSignIn={handleSignIn}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSearch={handleSearch}
          featuredStudents={heroStudents}
        />

        {/* 2. Living showcase: scrolling strip of student avatar chips */}
        <HomeStudentStrip
          students={stripStudents}
          loading={studentsLoading && stripStudents.length === 0}
        />

        {/* 3. Bento spotlight strip — asymmetric 12-col student cards */}
        <HomeSpotlightSection
          loading={studentsLoading && spotlightStudents.length === 0}
          students={spotlightStudents}
          error={studentsError}
          onRetry={loadFeaturedStudents}
        />

        {/* 4. Asymmetric directory search band */}
        <HomeSearchBand
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onSearch={handleSearch}
        />

        {/* 5. Asymmetric events showcase band */}
        <HomeEventsBand />
      </main>

      <FooterReveal />
    </div>
  );
};

export default HomePage;
