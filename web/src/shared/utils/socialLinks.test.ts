import { describe, expect, it } from 'vitest';
import { normalizeSocialLink } from './socialLinks';

describe('normalizeSocialLink', () => {
  it('strips query strings and hash fragments on platform URLs', () => {
    expect(normalizeSocialLink('github', 'https://github.com/jane?tab=repositories')).toEqual({
      ok: true,
      value: 'https://github.com/jane',
      handle: 'jane',
    });

    expect(normalizeSocialLink('linkedin', 'https://www.linkedin.com/in/jane-doe/?trk=public#about')).toEqual({
      ok: true,
      value: 'https://www.linkedin.com/in/jane-doe',
      handle: 'jane-doe',
    });
  });

  it('normalizes @handles and bare usernames', () => {
    expect(normalizeSocialLink('github', '@jane')).toEqual({
      ok: true,
      value: 'https://github.com/jane',
      handle: 'jane',
    });
    expect(normalizeSocialLink('codechef', 'jane_cc')).toEqual({
      ok: true,
      value: 'https://www.codechef.com/users/jane_cc',
      handle: 'jane_cc',
    });
  });

  it('returns empty string for cleared fields and rejects unsafe schemes', () => {
    expect(normalizeSocialLink('github', '   ')).toEqual({
      ok: true,
      value: '',
      handle: undefined,
    });
    expect(normalizeSocialLink('portfolio', 'javascript:alert(1)').ok).toBe(false);
  });
});
