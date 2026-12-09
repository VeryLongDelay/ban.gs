import { describe, expect, test } from 'vitest';
import { getHostRedirect, getStaticRedirect } from '../src/server/redirects';

describe('static route aliases', () => {
  test('bangs subdomain redirects to the bangs page', () => {
    expect(getHostRedirect('bangs.ban.gs')).toBe('https://ban.gs/bangs');
    expect(getHostRedirect('BANGS.BAN.GS')).toBe('https://ban.gs/bangs');
    expect(getHostRedirect('ban.gs')).toBeNull();
  });

  test('history aliases to stats', () => {
    expect(getStaticRedirect('/history')).toBe('/stats');
    expect(getStaticRedirect('/history.html')).toBe('/stats');
  });

  test('other paths do not redirect', () => {
    expect(getStaticRedirect('/stats')).toBeNull();
    expect(getStaticRedirect('/faq')).toBeNull();
  });
});
