import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useVyzunSession } from '@/hooks/use-vyzun-session';
import { useVyzun } from '@/lib/vyzun-store';
import { prepareAccountExport, requestVerification, submitIssue, reportSchema, verificationSchema } from '@/lib/settings-actions.functions';
import { SUPPORT_EMAIL, supportMailto } from '@/lib/vyzun-links';
import { ActionDialog } from './ActionDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type SettingsAction = 'report' | 'verify' | 'password' | 'mfa' | 'sessions' | 'export' | 'logout' | 'reset' | 'payout' | 'blocked';
const titles: Record<SettingsAction, string> = { report: 'Report a problem', verify: 'Request VYZUN Verified', password: 'Change password', mfa: 'Two-factor authentication', sessions: 'Active sessions', export: 'Download my data', logout: 'Log out', reset: 'Reset this device & restart onboarding', payout: 'Creator eligibility & payout settings', blocked: 'Blocked & muted accounts' };
export function SettingsActionSheet({ action, onClose, onLogout, onReset }: { action: SettingsAction; onClose: () => void; onLogout: () => Promise<void>; onReset: () => Promise<void> }) {
  const { session } = useVyzunSession();
  const { state } = useVyzun();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<'Bug' | 'Safety' | 'Payments' | 'Account' | 'Other'>('Bug');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [factors, setFactors] = useState<{ id: string; friendly_name?: string }[]>([]);
  const [exportData, setExportData] = useState<unknown>(null);
  const submit = useMutation({ mutationFn: useServerFn(submitIssue) });
  const verify = useMutation({ mutationFn: useServerFn(requestVerification) });
  const prepare = useMutation({ mutationFn: useServerFn(prepareAccountExport) });
  const needsAccount = ['verify', 'password', 'mfa', 'sessions'].includes(action);
  const notify = (text: string) => { setStatus(text); toast.success(text); };
  const run = async (task: () => Promise<void>) => {
    setBusy(true); setStatus('');
    try { await task(); } catch (error) { const message = error instanceof Error ? error.message : 'Could not complete this action. Try again.'; setStatus(message); toast.error(message); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (action !== 'mfa' || !session) return;
    void supabase.auth.mfa.listFactors().then(({ data, error }) => { if (error) setStatus('Could not load authentication factors.'); else setFactors(data.totp.filter(f => f.status === 'verified')); });
  }, [action, session]);
  const close = () => {
    if (busy) return;
    if (factor) void supabase.auth.mfa.unenroll({ factorId: factor.id });
    onClose();
  };
  function download() {
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'vyzun-my-data.json'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    notify('Your data download started.');
  }
  return <ActionDialog title={titles[action]} description="Manage your VYZUN account safely." onClose={close}>
    <div className="space-y-4 text-sm">
      {needsAccount && !session ? <p>Sign in to use {titles[action].toLowerCase()}. No account changes have been made.</p> : <>
      {action === 'report' && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => {
        const parsed = reportSchema.safeParse({ category, details });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Describe the issue.');
        if (!session) {
          window.location.href = `${supportMailto('VYZUN issue: ' + category)}&body=${encodeURIComponent(details)}`;
          notify('Email draft opened. Send it from your email app to submit your report.'); return;
        }
        const result = await submit.mutateAsync({ data: parsed.data }); notify(`Report submitted. Reference: ${result.id.slice(0, 8)}.`); setDetails('');
      }); }}>
        <Label htmlFor="issue-category">Category</Label><select id="issue-category" value={category} onChange={e => setCategory(e.target.value as typeof category)} className="w-full rounded-xl border border-glass-border bg-background p-3">{['Bug', 'Safety', 'Payments', 'Account', 'Other'].map(c => <option key={c}>{c}</option>)}</select>
        <Label htmlFor="issue-details">What happened?</Label><textarea id="issue-details" required minLength={10} maxLength={4000} value={details} onChange={e => setDetails(e.target.value)} placeholder="What were you trying to do? What went wrong?" className="min-h-32 w-full rounded-xl border border-glass-border bg-background p-3" />
        <p className="text-xs text-muted-foreground">Do not include passwords, payment details or identity documents. {session ? 'Your report is saved privately for review.' : `Guest reports open an email draft to ${SUPPORT_EMAIL}.`}</p><Button disabled={busy} type="submit">{busy ? 'Submitting…' : session ? 'Submit report' : 'Open report email'}</Button>
      </form>}
      {action === 'verify' && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => {
        const parsed = verificationSchema.safeParse({ name, profileUrl }); if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Check your details.');
        const result = await verify.mutateAsync({ data: parsed.data }); notify(result.existing ? 'Your verification request is already awaiting review.' : `Verification request submitted. Reference: ${result.id.slice(0,8)}.`);
      }); }}><p>Request a manual identity review. A request does not award a badge or guarantee approval. Do not upload identity documents here.</p><Label htmlFor="verify-name">Full name</Label><Input id="verify-name" value={name} onChange={e => setName(e.target.value)} required maxLength={80} /><Label htmlFor="verify-url">Public profile or official website</Label><Input id="verify-url" type="url" placeholder="https://" value={profileUrl} onChange={e => setProfileUrl(e.target.value)} required /><Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit verification request'}</Button></form>}
      {action === 'password' && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => {
        if (password.length < 8) throw new Error('Use at least 8 characters.'); if (password !== confirmation) throw new Error('Passwords do not match.');
        const { error } = await supabase.auth.updateUser({ password }); if (error) throw new Error('Password could not be changed. You may need to sign in again.'); setPassword(''); setConfirmation(''); notify('Password updated.');
      }); }}><p>Choose a unique password. You may be asked to sign in again before changing it.</p><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} required /><Button disabled={busy} type="submit">{busy ? 'Updating…' : 'Update password'}</Button></form>}
      {action === 'mfa' && <>
        <p>Use an authenticator app for a second sign-in step. Save your setup key somewhere private.</p>
        {factors.map(f => <div key={f.id} className="rounded-xl border border-glass-border p-3">Authenticator enabled <Button variant="outline" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id }); if (error) throw new Error('Reauthenticate with your authenticator before removing it.'); setFactors(fs => fs.filter(x => x.id !== f.id)); notify('Authenticator removed.'); })}>Remove authenticator</Button></div>)}
        {!factor && factors.length === 0 && <Button disabled={busy} onClick={() => void run(async () => { const { data: all, error: listError } = await supabase.auth.mfa.listFactors(); if (listError) throw new Error('Could not prepare authentication.'); for (const f of all.all.filter(f => f.factor_type === 'totp' && f.status === 'unverified')) await supabase.auth.mfa.unenroll({ factorId: f.id }); const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'VYZUN authenticator' }); if (error) throw new Error('Authenticator setup could not start.'); setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret }); })}>Set up authenticator</Button>}
        {factor && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => { const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code }); if (error) throw new Error('That code did not verify. Try the current six-digit code.'); setFactors([{ id: factor.id }]); setFactor(null); setCode(''); notify('Two-factor authentication enabled.'); }); }}><img src={factor.qr} alt="Authenticator setup QR code" className="mx-auto h-48 w-48 rounded-xl" /><p className="break-all text-xs">Setup key: {factor.secret}</p><Label htmlFor="mfa-code">Six-digit authenticator code</Label><Input id="mfa-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required /><Button type="submit" disabled={busy}>Verify and enable</Button></form>}
      </>}
      {action === 'sessions' && <><p className="rounded-xl border border-glass-border p-3">This device · Current session<br />{session?.user.email ?? 'Signed-in account'}</p><p className="text-xs text-muted-foreground">A full list of other devices is not available. You can revoke other sessions while keeping this device signed in. Existing access tokens may remain valid until they expire.</p><Button variant="outline" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase.auth.signOut({ scope: 'others' }); if (error) throw new Error('Could not revoke other sessions.'); notify('Other sessions revoked. This device stays signed in.'); })}>Log out other devices</Button></>}
      {action === 'export' && <><p>Download your profile and preferences, plus up to 500 recent Reels, reports and verification requests per category. Media files and private conversations are not included. Contact support for additional data.</p><p className="text-xs text-muted-foreground">Guest mode exports only this device’s data. No sign-in tokens are included.</p>{exportData ? <Button onClick={download}>Download JSON</Button> : <Button disabled={busy} onClick={() => void run(async () => { setExportData(session ? await prepare.mutateAsync(undefined) : { preparedAt: new Date().toISOString(), scope: 'Guest device data only', data: state }); notify('Data ready to download.'); })}>{busy ? 'Preparing…' : 'Prepare my data'}</Button>}</>}
      {action === 'logout' && <><p>Log out of VYZUN on this device? Your account and published content will remain.</p><Button disabled={busy} onClick={() => void run(onLogout)}>Confirm log out</Button></>}
      {action === 'reset' && <><p>This removes local preferences, guest content and onboarding progress from this device, and signs you out. Your Cloud account and published content are not deleted.</p><Button variant="destructive" disabled={busy} onClick={() => void run(onReset)}>Confirm device reset</Button></>}
      {action === 'payout' && <><p>Stripe / Bank transfer (ACH / Wire) and tax information</p><p>Availability depends on your country, identity review, tax information, eligibility and fraud checks. A payout provider must be connected before bank details can be collected or withdrawals processed.</p><p className="text-xs text-muted-foreground">Do not send bank or tax documents through issue reports. Payout setup is not available yet.</p></>}
      {action === 'blocked' && <><p>Manage blocks and mutes from the person’s profile or chat.</p><h3>Blocked accounts</h3><p>{state.settings.blocked.join(', ') || 'No accounts blocked on this device.'}</p><h3>Muted accounts</h3><p>{state.settings.muted.join(', ') || 'No accounts muted on this device.'}</p></>}
      </>}
      {status && <p role="status" className="rounded-xl border border-glass-border p-3 text-xs">{status}</p>}
      <Button variant="outline" disabled={busy} onClick={close}>Cancel / Close</Button>
    </div>
  </ActionDialog>;
}
