import { describe, expect, it } from 'vitest';
import { formatFieldPath, getFormContent } from './assetContent';

describe('asset content helpers', () => {
  it('returns null consent when a stored registration form is missing it', () => {
    const form = getFormContent({
      title: 'Register',
      fields: [{ key: 'fullName', label: 'Full name', type: 'text', required: true }],
    });

    expect(form.emailConsent).toBeNull();
    expect(form.fields).toHaveLength(1);
    expect(form.fields[0]).toMatchObject({ key: 'fullName', required: true });
  });

  it('formats validation field paths for humans', () => {
    expect(formatFieldPath('headlines[1]')).toBe('Headline #1');
    expect(formatFieldPath('emailConsent.required')).toBe('Email consent › required');
    expect(formatFieldPath('programInfo.highlights[0]')).toBe('Program info › highlights #0');
  });
});
