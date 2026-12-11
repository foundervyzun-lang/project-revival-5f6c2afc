import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { containsBlockedWords } from './safety';
export const reportSchema = z.object({ category: z.enum(['Bug', 'Safety', 'Payments', 'Account', 'Other']), details: z.string().trim().min(10, 'Describe the problem in at least 10 characters.').max(4000) });
export const verificationSchema = z.object({ name: z.string().trim().min(2).max(80), profileUrl: z.url().refine(url => url.startsWith('https://'), 'Use an HTTPS link.') });
export const submitIssue = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((data: unknown) => reportSchema.parse(data)).handler(async ({ data, context }) => {
  if (containsBlockedWords(data.details)) throw new Error('Please remove abusive language from the report.');
  const { data: report, error } = await context.supabase.from('reports').insert({ reporter_id: context.userId, target_kind: 'app', reason: data.category, details: data.details, state: 'open' }).select('id').single();
  if (error) throw new Error('Could not submit the report. Please try again.');
  return { id: report.id };
});
export const requestVerification = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((data: unknown) => verificationSchema.parse(data)).handler(async ({ data, context }) => {
  const { data: existing, error: readError } = await context.supabase.from('verification_requests').select('id,state').eq('user_id', context.userId).in('state', ['submitted', 'pending', 'under_review']).limit(1).maybeSingle();
  if (readError) throw new Error('Could not check your verification request.');
  if (existing) return { id: existing.id, existing: true };
  const { data: request, error } = await context.supabase.from('verification_requests').insert({ user_id: context.userId, legal_name: data.name, document_kind: 'public_profile', document_url: data.profileUrl, state: 'submitted' }).select('id').single();
  if (error) throw new Error('Could not submit your verification request.');
  return { id: request.id, existing: false };
});
/** Bounded, explicit user-owned export; never exports auth tokens or anonymous sender IDs. */
export const prepareAccountExport = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase, uid = context.userId;
  const results = await Promise.all([
    db.from('profiles').select('username,display_name,bio,metadata,created_at').eq('id', uid),
    db.from('user_preferences').select('*').eq('user_id', uid),
    db.from('reels').select('id,caption,created_at').eq('creator_id', uid).order('created_at', { ascending: false }).limit(500),
    db.from('reports').select('id,reason,details,state,created_at').eq('reporter_id', uid).order('created_at', { ascending: false }).limit(500),
    db.from('verification_requests').select('id,state,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(500),
  ]);
  if (results.some(r => r.error)) throw new Error('Could not prepare account data. Please try again.');
  return { preparedAt: new Date().toISOString(), scope: 'Profile, preferences, and up to 500 recent Reels, reports and verification requests per category. Media files and private conversations are not included. Contact support for additional data.', profile: results[0]?.data ?? [], preferences: results[1]?.data ?? [], reels: results[2]?.data ?? [], reports: results[3]?.data ?? [], verificationRequests: results[4]?.data ?? [] };
});
