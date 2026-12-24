import React from 'react';
import { Github, Linkedin, Globe } from 'lucide-react';
import { LeetCodeIcon, CodeChefIcon, HackerRankIcon, CodeforcesIcon } from '@/shared/ui/PlatformIcons';
import { BentoCard } from '@/shared/motion';
import type { SocialLinkKind } from '@/shared/utils/socialLinks';

interface SocialLinksFormProps {
  githubUrl: string;
  linkedinUrl: string;
  leetcodeUrl: string;
  codechefUrl: string;
  hackerrankUrl: string;
  codeforcesUrl: string;
  portfolioUrl: string;
  errors?: Partial<Record<SocialLinkKind, string>>;
  onGithubChange: (val: string) => void;
  onLinkedinChange: (val: string) => void;
  onLeetcodeChange: (val: string) => void;
  onCodechefChange: (val: string) => void;
  onHackerrankChange: (val: string) => void;
  onCodeforcesChange: (val: string) => void;
  onPortfolioChange: (val: string) => void;
}

export const SocialLinksForm: React.FC<SocialLinksFormProps> = ({
  githubUrl,
  linkedinUrl,
  leetcodeUrl,
  codechefUrl,
  hackerrankUrl,
  codeforcesUrl,
  portfolioUrl,
  errors,
  onGithubChange,
  onLinkedinChange,
  onLeetcodeChange,
  onCodechefChange,
  onHackerrankChange,
  onCodeforcesChange,
  onPortfolioChange,
}) => {
  return (
    <BentoCard spotlight className="space-y-4 p-6 sm:p-8">
      <h2 className="font-heading text-body-md font-bold text-ink">Online &amp; Coding Profiles</h2>
      <p className="text-body-sm text-ink-secondary">
        Paste a full profile URL, a link without <code className="font-mono text-xs">https://</code>, an <code className="font-mono text-xs">@handle</code>, or just your username. We save each link in standard format so recruiters can open it reliably.
      </p>

      <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
        <div>
          <label htmlFor="github-url-input" className="label inline-flex items-center gap-1.5">
            <Github className="h-4 w-4" aria-hidden="true" /> GitHub
          </label>
          <input
            id="github-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={githubUrl}
            onChange={(e) => onGithubChange(e.target.value)}
            placeholder="username or https://github.com/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.github)}
            aria-describedby={errors?.github ? 'github-url-error' : undefined}
          />
          {errors?.github && (
            <p id="github-url-error" className="error-text" role="alert">
              {errors.github}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="linkedin-url-input" className="label inline-flex items-center gap-1.5">
            <Linkedin className="h-4 w-4 text-brand" aria-hidden="true" /> LinkedIn
          </label>
          <input
            id="linkedin-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={linkedinUrl}
            onChange={(e) => onLinkedinChange(e.target.value)}
            placeholder="username or https://www.linkedin.com/in/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.linkedin)}
            aria-describedby={errors?.linkedin ? 'linkedin-url-error' : undefined}
          />
          {errors?.linkedin && (
            <p id="linkedin-url-error" className="error-text" role="alert">
              {errors.linkedin}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="leetcode-url-input" className="label inline-flex items-center gap-1.5">
            <LeetCodeIcon className="h-4 w-4" /> LeetCode
          </label>
          <input
            id="leetcode-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={leetcodeUrl}
            onChange={(e) => onLeetcodeChange(e.target.value)}
            placeholder="username or https://leetcode.com/u/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.leetcode)}
            aria-describedby={errors?.leetcode ? 'leetcode-url-error' : undefined}
          />
          {errors?.leetcode && (
            <p id="leetcode-url-error" className="error-text" role="alert">
              {errors.leetcode}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="codechef-url-input" className="label inline-flex items-center gap-1.5">
            <CodeChefIcon className="h-4 w-4" /> CodeChef
          </label>
          <input
            id="codechef-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={codechefUrl}
            onChange={(e) => onCodechefChange(e.target.value)}
            placeholder="username or https://www.codechef.com/users/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.codechef)}
            aria-describedby={errors?.codechef ? 'codechef-url-error' : undefined}
          />
          {errors?.codechef && (
            <p id="codechef-url-error" className="error-text" role="alert">
              {errors.codechef}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="hackerrank-url-input" className="label inline-flex items-center gap-1.5">
            <HackerRankIcon className="h-4 w-4" /> HackerRank
          </label>
          <input
            id="hackerrank-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={hackerrankUrl}
            onChange={(e) => onHackerrankChange(e.target.value)}
            placeholder="username or https://www.hackerrank.com/profile/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.hackerrank)}
            aria-describedby={errors?.hackerrank ? 'hackerrank-url-error' : undefined}
          />
          {errors?.hackerrank && (
            <p id="hackerrank-url-error" className="error-text" role="alert">
              {errors.hackerrank}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="codeforces-url-input" className="label inline-flex items-center gap-1.5">
            <CodeforcesIcon className="h-4 w-4" /> Codeforces
          </label>
          <input
            id="codeforces-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={codeforcesUrl}
            onChange={(e) => onCodeforcesChange(e.target.value)}
            placeholder="username or https://codeforces.com/profile/username"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.codeforces)}
            aria-describedby={errors?.codeforces ? 'codeforces-url-error' : undefined}
          />
          {errors?.codeforces && (
            <p id="codeforces-url-error" className="error-text" role="alert">
              {errors.codeforces}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="portfolio-url-input" className="label inline-flex items-center gap-1.5">
            <Globe className="h-4 w-4" aria-hidden="true" /> Personal Website
          </label>
          <input
            id="portfolio-url-input"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            value={portfolioUrl}
            onChange={(e) => onPortfolioChange(e.target.value)}
            placeholder="yourname.dev or https://yourname.dev"
            className="input min-h-[44px]"
            aria-invalid={Boolean(errors?.portfolio)}
            aria-describedby={errors?.portfolio ? 'portfolio-url-error' : undefined}
          />
          {errors?.portfolio && (
            <p id="portfolio-url-error" className="error-text" role="alert">
              {errors.portfolio}
            </p>
          )}
        </div>
      </div>
    </BentoCard>
  );
};
