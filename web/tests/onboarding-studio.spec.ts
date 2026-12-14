import { expect, test } from '@playwright/test';

/**
 * Live Intro Studio E2E journey (`SEC-5` compliant: 100% synthetic data, zero PII).
 * Intercepts all `/api/**` calls via `page.route` so it runs deterministically
 * against any local Vite preview/dev server without requiring live OAuth or DB state.
 */
test('first-login redirects PENDING student to /onboarding, completes flow, and stays on /dashboard on reload', async ({
  page,
}) => {
  const state = {
    status: 'PENDING' as 'PENDING' | 'DISMISSED' | 'COMPLETED',
    currentStep: 0,
    focusIntent: null as string | null,
    completedAt: null as string | null,
    dismissedAt: null as string | null,
    biography: '',
    manualSkillIds: [] as string[],
    isPublic: true,
    links: {
      githubUrl: '',
      linkedinUrl: '',
      codechefUrl: '',
      leetcodeUrl: '',
      portfolioUrl: '',
    },
  };

  const syntheticStudent = {
    id: 'stu_synth_01',
    name: 'Demo Aarav',
    email: 'aarav.demo@example.com',
    rollNo: '24XX1A1201',
    year: 3,
    semester: 5,
    section: 'A',
    branch: 'IT',
    bio: '',
    skills: [] as string[],
    onboardingStep: 0,
    focusIntent: null as string | null,
  };

  const skillCatalog = [
    {
      domain: 'Web & Mobile',
      skills: [
        { id: 'sk_react', name: 'React', category: 'Frameworks' },
        { id: 'sk_ts', name: 'TypeScript', category: 'Languages' },
        { id: 'sk_node', name: 'Node.js', category: 'Backend' },
      ],
    },
  ];

  const buildOnboardingPayload = () => ({
    onboarding: {
      status: state.status,
      currentStep: state.currentStep,
      focusIntent: state.focusIntent,
      completedAt: state.completedAt,
      dismissedAt: state.dismissedAt,
    },
    student: {
      firstName: 'Aarav',
      name: syntheticStudent.name,
      rollNo: syntheticStudent.rollNo,
      year: syntheticStudent.year,
      branch: syntheticStudent.branch,
      photoUrl: null,
    },
    profile: {
      biography: state.biography,
      isPublic: state.isPublic,
      links: state.links,
      manualSkillIds: state.manualSkillIds,
      derivedGithubSkills: [],
    },
    integrations: {
      githubConnected: false,
      githubSyncStatus: 'IDLE',
      githubRepoCount: 0,
      codechefConnected: false,
      repos: [],
    },
    assets: {
      hasResume: false,
      videoStatus: null,
    },
    skillCatalog,
    recommendedCourses: [
      {
        id: 'course_synth_1',
        slug: 'system-design-essentials',
        title: 'System Design Essentials',
        reason: 'Matches your Placement focus',
      },
    ],
  });

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method();

    if (pathname === '/health' && url.port === '5001') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) });
      return;
    }

    // Only intercept backend API requests; let Vite dev modules (/src/**/api/index.ts) pass through.
    if (!pathname.startsWith('/api/')) {
      await route.continue();
      return;
    }

    if (pathname === '/api/student/me') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          student: {
            ...syntheticStudent,
            bio: state.biography,
            onboardingStatus: state.status,
            onboardingStep: state.currentStep,
            focusIntent: state.focusIntent,
          },
        }),
      });
      return;
    }

    if (pathname === '/api/student/onboarding' && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(buildOnboardingPayload()),
      });
      return;
    }

    if (pathname === '/api/student/onboarding/progress' && method === 'PATCH') {
      const body = (req.postDataJSON() ?? {}) as { step?: number; focusIntent?: string | null };
      if (typeof body.step === 'number') state.currentStep = body.step;
      if (body.focusIntent !== undefined) state.focusIntent = body.focusIntent;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ onboarding: buildOnboardingPayload().onboarding }),
      });
      return;
    }

    if (pathname === '/api/student/onboarding/apply-draft' && method === 'POST') {
      const body = (req.postDataJSON() ?? {}) as {
        biography?: string;
        isPublic?: boolean;
        skillIds?: string[];
      };
      if (typeof body.biography === 'string') state.biography = body.biography;
      if (typeof body.isPublic === 'boolean') state.isPublic = body.isPublic;
      if (Array.isArray(body.skillIds)) state.manualSkillIds = body.skillIds;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(buildOnboardingPayload()),
      });
      return;
    }

    if (pathname === '/api/student/onboarding/complete' && method === 'POST') {
      state.status = 'COMPLETED';
      state.completedAt = '2026-12-09T12:00:00.000Z';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(buildOnboardingPayload()),
      });
      return;
    }

    if (pathname === '/api/student/dashboard') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          profile: {
            ...syntheticStudent,
            bio: state.biography,
            skills: ['TypeScript'],
            onboardingStatus: state.status,
          },
          counts: { projects: 0, achievements: 0, certificates: 0 },
          resume: { exists: false },
          events: [],
          registrations: [],
          votingCampaigns: [],
          notifications: [],
          unreadNotificationsCount: 0,
          github: { connected: true, reminderSnoozedUntil: null },
          codechef: null,
        }),
      });
      return;
    }

    if (pathname === '/api/student/notifications') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ notifications: [], unreadCount: 0, total: 0 }),
      });
      return;
    }

    if (pathname.includes('/learning/home')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          hero: null,
          rows: {
            continueLearning: [],
            assignedToYou: [],
            topCourses: [],
            newCourses: [],
            categories: [],
            history: [],
          },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });

  // Seed synthetic session token via /login?token=..., simulating OAuth callback redirect
  await page.goto('/login?token=synthetic-e2e-token');

  // Pending student redirects from /login -> /onboarding
  await page.waitForURL('**/onboarding');
  await expect(
    page.getByRole('heading', { name: /let's build your Year 3 IT showcase/i }),
  ).toBeVisible();

  // Act 0: select intent and continue
  await page.getByRole('button', { name: /Placement & Internships/i }).click();
  await page.getByRole('button', { name: /Let's Build My Card/i }).click();

  // Act 1 -> Act 2 -> Act 3
  await expect(
    page.getByRole('heading', { name: /Connect GitHub & your coding handles/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Skip for now/i }).click();

  await expect(
    page.getByRole('heading', { name: /Drop your Resume PDF/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Skip for now/i }).click();

  // Act 3: toggle a skill chip and verify Live Profile Card updates
  await expect(
    page.getByRole('heading', { name: /Shape your stack, bio & headshot/i }),
  ).toBeVisible();
  const tsChip = page.getByRole('button', { name: 'TypeScript' });
  await tsChip.click();
  await expect(tsChip).toHaveAttribute('aria-pressed', 'true');

  const liveCard = page.getByRole('region', { name: 'Live Public Profile Card Preview' });
  await expect(liveCard.getByText('TypeScript')).toBeVisible();

  await page.getByRole('button', { name: /Save & Continue/i }).click();

  // Act 4: skip video for later
  await expect(
    page.getByRole('heading', { name: /Add a quick voice & face intro/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Save Video for Later/i }).click();

  // Act 5: complete onboarding and land on Dashboard
  await expect(
    page.getByRole('heading', { name: /Your ELITE showcase is ready to launch!/i }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Enter My Dashboard/i }).click();

  await page.waitForURL('**/dashboard');
  await expect(page.getByRole('heading', { name: /Welcome back, Aarav/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Continue in Intro Studio/i })).toBeVisible();

  // Reloading /dashboard (and visiting /login) keeps COMPLETED student on /dashboard
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: /Welcome back, Aarav/i })).toBeVisible();

  await page.goto('/login');
  await page.waitForURL('**/dashboard');
});
