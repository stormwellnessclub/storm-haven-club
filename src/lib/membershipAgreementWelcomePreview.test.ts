import { describe, expect, it } from 'vitest';
import { memberWelcomePreview } from '../../supabase/functions/send-email/memberWelcomePreview';
const images = Object.fromEntries(['logo', 'lobby', 'classes', 'training', 'gym', 'recovery', 'spa', 'cafe'].map(key => [key, `https://stormwellnessclub.com/__l5e/assets-v1/sample/${key}.jpg`]));
describe('owner-only welcome email sample', () => {
  it('sends the exact fictional visual sample rather than using a real applicant', () => {
    const result = memberWelcomePreview('storm@stormwellnessclub.com', images);
    expect(result.subject).toContain('[PREVIEW]');
    expect(result.html).toContain('Welcome, Alex.');
    expect(result.html).toContain('Your first time through the doors');
    expect(result.html).toContain('Membership Agreement');
  });
  it('refuses any applicant or unapproved recipient', () => {
    expect(() => memberWelcomePreview('applicant@example.com', images)).toThrow('approved club address');
  });
  it('refuses outside images and missing images', () => {
    expect(() => memberWelcomePreview('storm@stormwellnessclub.com', { ...images, lobby: 'https://example.com/photo.jpg' })).toThrow('club’s hosted');
    expect(() => memberWelcomePreview('storm@stormwellnessclub.com', {})).toThrow('required');
  });
});