import { createWelcomeDraft, renderMemberWelcome, type WelcomeImages } from '../_shared/memberWelcome.ts';

// Review-only sample: never accepts applicant data or sends to applicants.
export function memberWelcomePreview(to: string, input: unknown) {
  if (to.trim().toLowerCase() !== 'storm@stormwellnessclub.com') throw new Error('This welcome sample can only be sent to the owner’s approved club address.');
  const keys = ['logo', 'lobby', 'classes', 'training', 'gym', 'recovery', 'spa', 'cafe'] as const;
  const images = {} as WelcomeImages;
  for (const key of keys) {
    const value = (input as Record<string, unknown>)?.[key];
    if (typeof value !== 'string') throw new Error('Club preview images are required.');
    const url = new URL(value);
    if (url.origin !== 'https://stormwellnessclub.com' || !url.pathname.startsWith('/__l5e/assets-v1/')) throw new Error('Use only the club’s hosted preview photos.');
    images[key] = url.href;
  }
  const draft = createWelcomeDraft({ name: 'Alex', tier: 'Gold', services: ['Fitness Classes', 'Spa Services'], goals: ['Improved Flexibility'] }, images, { mode: 'choose', deadline: 'January 4, 2027' });
  return { subject: '[PREVIEW] Your personalized member welcome — fictional example', html: renderMemberWelcome(draft, images) };
}