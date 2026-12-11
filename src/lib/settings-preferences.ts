import { z } from 'zod';
import type { VyzunSettings } from './vyzun-store';
const audience = z.enum(['everyone', 'vibers', 'nobody']);
export const notificationSchema = z.object({ vibes: z.boolean(), secrets: z.boolean(), secretReplies: z.boolean(), directMessages: z.boolean(), calls: z.boolean(), brandInvitations: z.boolean(), creatorEarnings: z.boolean() });
export const preferencesSchema = z.object({
  theme: z.enum(['dark-neon', 'light-glass']).optional(), app_language: z.string().max(10).optional(),
  reduced_motion: z.boolean().optional(), data_saver: z.boolean().optional(), reel_autoplay: z.boolean().optional(),
  video_quality: z.enum(['auto', 'low', 'medium', 'high']).optional(), who_can_message: audience.optional(), who_can_call: audience.optional(), who_can_send_secrets: audience.optional(),
  searchable: z.boolean().optional(), read_receipts: z.boolean().optional(), push_enabled: z.boolean().optional(),
  crush_matcher: z.boolean().optional(), haptics: z.boolean().optional(), ui_sounds: z.boolean().optional(), notification_preferences: notificationSchema.optional(),
}).strict();
export type PreferencesPatch = z.infer<typeof preferencesSchema>;
export const settingColumns = { whoCanSendSecrets: 'who_can_send_secrets', whoCanMessage: 'who_can_message', whoCanCall: 'who_can_call', crushMatcher: 'crush_matcher', searchable: 'searchable', readReceipts: 'read_receipts', reelAutoplayCellular: 'reel_autoplay', dataSaver: 'data_saver', videoQuality: 'video_quality', haptics: 'haptics', uiSounds: 'ui_sounds', reducedMotion: 'reduced_motion' } as const;
export const settingLabels: Record<keyof typeof settingColumns, string> = { whoCanSendSecrets: 'Anonymous Secrets', whoCanMessage: 'Secret Chat', whoCanCall: 'Calls', crushMatcher: 'Double-Blind Crush Matcher', searchable: 'Show me in search', readReceipts: 'Read receipts', reelAutoplayCellular: 'Autoplay Reels', dataSaver: 'Low-data saver', videoQuality: 'Video quality', haptics: 'Haptics', uiSounds: 'UI sound effects', reducedMotion: 'Reduce motion' };
export function toPreferences(patch: Partial<VyzunSettings>): PreferencesPatch {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(settingColumns) as (keyof typeof settingColumns)[]) if (patch[key] !== undefined) result[settingColumns[key]] = patch[key];
  if (patch.push) { result['notification_preferences'] = patch.push; result['push_enabled'] = Object.values(patch.push).some(Boolean); }
  return preferencesSchema.parse(result);
}
export function fromPreferences(row: Record<string, unknown>): Partial<VyzunSettings> {
  const settings: Record<string, unknown> = {};
  for (const key of Object.keys(settingColumns) as (keyof typeof settingColumns)[]) {
    const column = settingColumns[key];
    const parsed = preferencesSchema.shape[column].safeParse(row[column]);
    if (parsed.success && parsed.data !== undefined) settings[key] = parsed.data;
  }
  const push = notificationSchema.safeParse(row['notification_preferences']);
  if (push.success) settings['push'] = push.data;
  return settings as Partial<VyzunSettings>;
}
