import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Camera } from "lucide-react";
import { localAvatar } from "@/lib/avatar";
import { useAvatarUpload } from "@/hooks/use-avatar-upload";
import { AvatarCropper } from "./AvatarCropper";
import { BLOCKED_WORDS_MESSAGE, containsBlockedWords, safetyErrorMessage } from "@/lib/safety";
import {
  AtSign,
  BadgeCheck,
  Ban,
  Bell,
  ChevronDown,
  Crown,
  Download,
  Eye,
  FileText,
  Fingerprint,
  Globe,
  Heart,
  HelpCircle,
  Info,
  KeyRound,
  Languages,
  Link2,
  LogOut,
  Moon,
  Phone,
  Play,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  UserCog,
  Vibrate,
  Volume2,
  Wallet2,
  X,
} from "lucide-react";
import {
  APP_VERSION,
  LANGUAGES,
  useT,
  useVyzun,
  type Audience,
  type VyzunSettings,
} from "@/lib/vyzun-store";
import { myProfileKey, useVyzunSession } from "@/hooks/use-vyzun-session";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount, savePreferences } from "@/lib/vyzun-account.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { toPreferences, settingLabels, type PreferencesPatch } from "@/lib/settings-preferences";
import { PRIME_PRICE_DESCRIPTION } from "@/lib/currency";
import { SettingsActionSheet, type SettingsAction } from "./SettingsActionSheet";
import { PolicySheet } from "./PolicySheet";
import type { PolicyKind } from "@/lib/vyzun-policies";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SUPPORT_EMAIL, inviteLink, supportMailto } from "@/lib/vyzun-links";

type Props = {
  open: boolean;
  onClose: () => void;
  onOpenPrime?: () => void;
  onOpenCreator?: () => void;
};

const AUDIENCES: { key: Audience; label: string }[] = [
  { key: "everyone", label: "Everyone" },
  { key: "vibers", label: "Vibers only" },
  { key: "nobody", label: "Nobody" },
];

/* ---------- small building blocks ---------- */

function Section({
  icon,
  title,
  subtitle,
  children,
  defaultOpen = false,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="glass-card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left tap active:tap-active"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-glass-border">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{title}</span>
          {subtitle && (
            <span className="block truncate text-[11px] text-muted-foreground">{subtitle}</span>
          )}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && <div className="space-y-2 border-t border-glass-border p-4">{children}</div>}
    </section>
  );
}

function Row({
  icon,
  label,
  hint,
  right,
  onClick,
}: {
  icon?: ReactNode;
  label: string;
  hint?: string;
  right?: ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { onClick, type: "button" as const } : {})}
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-glass-border px-3 py-2.5 text-left",
        onClick && "tap active:tap-active",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
        <span className="min-w-0">
          <span className="block text-sm">{label}</span>
          {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
        </span>
      </span>
      {right && <span className="shrink-0">{right}</span>}
    </Tag>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-6 w-11 rounded-full border border-glass-border transition-colors tap active:tap-active",
        on ? "bg-gradient-vyzun" : "bg-muted/40",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-5 w-5 rounded-full bg-background transition-transform",
          on ? "left-[1.375rem]" : "left-0.5",
        )}
      />
    </button>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "truncate rounded-lg border border-glass-border px-2 py-1.5 text-[11px] tap active:tap-active",
            value === o.key && "bg-gradient-vyzun text-primary-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  prefix,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  prefix?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="mt-1 flex items-center gap-1 rounded-xl border border-glass-border px-3 py-2">
        {prefix && <span className="text-sm text-muted-foreground">{prefix}</span>}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent text-sm outline-none"
        />
      </span>
    </label>
  );
}

/* ---------- main sheet ---------- */

export function SettingsSheet({ open, onClose, onOpenPrime, onOpenCreator }: Props) {
  const { state, update, reset } = useVyzun();
  const t = useT();
  const { isAuthenticated, session, profile: cloud } = useVyzunSession();
  const cache = useQueryClient();
  const avatarInput = useRef<HTMLInputElement>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [action, setAction] = useState<SettingsAction | null>(null);
  const [policy, setPolicy] = useState<PolicyKind | null>(null);
  const preferenceSave = useMutation({ mutationFn: useServerFn(savePreferences) });
  const removeAccount = useMutation({ mutationFn: useServerFn(deleteMyAccount) });
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    displayName: state.profile.displayName,
    username: state.profile.username,
    bio: state.profile.bio,
  });
  // Optional details revealed only through hint tiers someone unlocks on your anonymous messages.
  const [hintDraft, setHintDraft] = useState({ major: "", zodiac: "", instagram: "", campus_zone: "" });
  useEffect(() => {
    if (!open || !session) return;
    void supabase.from("profiles").select("metadata").eq("id", session.user.id).maybeSingle().then(({ data }) => {
      const m = (data?.metadata ?? {}) as Record<string, unknown>;
      const v = (k: string) => typeof m[k] === "string" ? (m[k] as string) : "";
      setHintDraft({ major: v("major"), zodiac: v("zodiac"), instagram: v("instagram"), campus_zone: v("campus_zone") });
    });
  }, [open, session]);
  // Signed in: edit the real Cloud profile.
  useEffect(() => {
    if (open && cloud) setDraft({ displayName: cloud.display_name, username: cloud.username, bio: cloud.bio });
  }, [open, cloud]);

  async function saveProfile() {
    const displayName = draft.displayName.trim().slice(0, 40);
    const username = draft.username.trim().replace(/^@/, "").toLowerCase();
    const bio = draft.bio.trim().slice(0, 160);
    if ([displayName, username, bio].some(containsBlockedWords)) { setNotice(BLOCKED_WORDS_MESSAGE); return; }
    if (session) {
      if (!/^[a-z0-9._]{3,30}$/.test(username)) { setNotice("Usernames use 3–30 letters, numbers, dots or underscores."); return; }
      setSavingProfile(true);
      const previous = cache.getQueryData(myProfileKey(session.user.id));
      cache.setQueryData(myProfileKey(session.user.id), (prev: typeof cloud) => prev ? { ...prev, display_name: displayName || username, username, bio } : prev);
      const hints = { major: hintDraft.major.trim().slice(0, 40), zodiac: hintDraft.zodiac.trim().slice(0, 20), instagram: hintDraft.instagram.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30), campus_zone: hintDraft.campus_zone.trim().slice(0, 40) };
      if (Object.values(hints).some(containsBlockedWords)) { setSavingProfile(false); setNotice(BLOCKED_WORDS_MESSAGE); return; }
      const { data: current } = await supabase.from("profiles").select("metadata").eq("id", session.user.id).maybeSingle();
      const metadata = { ...((current?.metadata ?? {}) as Record<string, unknown>), ...hints };
      const { error } = await supabase.from("profiles").update({ display_name: displayName || username, username, bio, metadata }).eq("id", session.user.id);
      setSavingProfile(false);
      if (error) { cache.setQueryData(myProfileKey(session.user.id), previous); setNotice(error.code === "23505" ? "That username is taken." : safetyErrorMessage(error) ?? "Couldn't save your profile. Try again."); return; }
      void cache.invalidateQueries({ queryKey: ["public-profile"] });
      void cache.invalidateQueries({ queryKey: ["direct-chats"] });
    }
    update((prev) => ({
      profile: {
        ...prev.profile,
        displayName: displayName || prev.profile.displayName,
        username: username || prev.profile.username,
        bio,
      },
    }));
    setNotice(t("settings.profileSaved"));
  }

  const [cropping, setCropping] = useState<File | null>(null);
  const avatarUpload = useAvatarUpload();
  async function changeAvatar(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      if (session) {
        await avatarUpload.save(file);
        setNotice("Profile picture updated.");
      } else {
        const url = await localAvatar(file);
        update((prev) => ({ profile: { ...prev.profile, avatar: url } }));
        setNotice("Profile picture updated on this device. Sign in to show it to everyone.");
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  const s = state.settings;

  const syncPrefs = (data: PreferencesPatch) => {
    if (!session) return;
    const userId = session.user.id;
    cache.setQueryData(["account-preferences", userId], (prev: Record<string, unknown> | undefined) => prev ? ({ ...prev, ...data }) : prev);
    saveQueue.current = saveQueue.current.catch(() => undefined).then(async () => {
      try {
        await preferenceSave.mutateAsync({ data });

      } catch {
        toast.error("Changed on this device, but account save failed. Try changing it again.");
        setNotice("Account save failed. Your device choice remains active; try again to sync it.");
      }
    });
  };
  const setSettings = (patch: Partial<VyzunSettings>) => {
    update((prev) => ({ settings: { ...prev.settings, ...patch } }));
    syncPrefs(toPreferences(patch));
    for (const [key, value] of Object.entries(patch)) {
      const label = settingLabels[key as keyof typeof settingLabels] ?? key;
      toast.success(`${label}: ${typeof value === "boolean" ? value ? "On" : "Off" : value}.`);
    }
  };
  const setPush = (patch: Partial<VyzunSettings["push"]>) => {
    const push = { ...s.push, ...patch };
    update((prev) => ({ settings: { ...prev.settings, push } }));
    syncPrefs(toPreferences({ push }));
    toast.success("Notification preference updated.");
  };
  async function logout() {
    await saveQueue.current;
    await cache.cancelQueries();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("Could not log out. Please try again.");
    cache.clear(); setAction(null); onClose(); toast.success("Logged out of this device.");
  }
  async function resetDevice() {
    if (session) await logout(); else { await cache.cancelQueries(); cache.clear(); }
    reset(); setAction(null); onClose(); toast.success("Device reset. Onboarding restarted.");
  }

  const langs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? LANGUAGES.filter((l) => l.label.toLowerCase().includes(q) || l.code.includes(q))
      : LANGUAGES;
  }, [query]);

  if (!open) return null;

  const audienceRow = (
    label: string,
    hint: string,
    key: "whoCanSendSecrets" | "whoCanMessage" | "whoCanCall",
    _prefKey: string,
  ) => (
    <div className="rounded-xl border border-glass-border p-3">
      <p className="text-sm">{label}</p>
      <p className="mb-2 text-[11px] text-muted-foreground">{hint}</p>
      <Segmented
        value={s[key]}
        options={AUDIENCES}
        onChange={(v) => {
          setSettings({ [key]: v } as Partial<VyzunSettings>);

        }}
      />
    </div>
  );

  return (
    <>
    {cropping && <AvatarCropper file={cropping} onCancel={() => setCropping(null)} onSave={f => { setCropping(null); void changeAvatar(f); }} />}
    <Sheet open={open} onOpenChange={value => { if (!value) onClose(); }}>
      <SheetContent side="bottom" className="modal-surface mx-auto max-h-[90dvh] w-full max-w-3xl overflow-y-auto overflow-x-hidden rounded-t-3xl p-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <SheetTitle className="sr-only">Settings</SheetTitle><SheetDescription className="sr-only">Profile, privacy, experience, notifications and account actions.</SheetDescription>
        <header className="flex items-center gap-3 pr-7">
          <button onClick={onClose} aria-label="Back" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-glass-border tap active:tap-active">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-semibold">{t("settings.title")}</h2>
            <p className="truncate text-[11px] text-muted-foreground">
              @{cloud?.username ?? state.profile.username} · {isAuthenticated ? t("settings.signedIn") : t("settings.guest")}
            </p>
          </div>
        </header>

        {notice && (
          <p role="status" className="mt-3 rounded-xl border border-glass-border px-3 py-2 text-[11px] text-muted-foreground">
            {notice}
          </p>
        )}

        <div className="mt-4 space-y-3">
          {/* A. Account & Profile */}
          <Section
            icon={<UserCog className="h-4 w-4 text-cyan" />}
            title={t("settings.account")}
            subtitle={t("settings.accountHint")}
            defaultOpen
          >
            <div className="flex items-center gap-3 rounded-xl border border-glass-border p-3">
              <span className="profile-squircle grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-cyan bg-gradient-vyzun text-lg font-bold text-primary-foreground">
                {(cloud?.avatar_url ?? (session ? null : state.profile.avatar)) ? <img src={(cloud?.avatar_url ?? state.profile.avatar) ?? undefined} alt="" className="h-full w-full object-cover" /> : (draft.username[0] ?? "V").toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm">Profile picture</p>
                <p className="text-[11px] text-muted-foreground">{session ? "JPG, PNG or WebP · auto-compressed" : "Saved on this device · sign in to share it"}</p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => avatarInput.current?.click()}
                className="flex items-center gap-1.5 rounded-xl border border-glass-border px-3 py-2 text-xs font-semibold tap active:tap-active disabled:opacity-50"
              >
                {uploading ? <span className="vz-shimmer h-3.5 w-3.5 rounded-full" /> : <Camera className="h-3.5 w-3.5" />}
                {uploading ? "Uploading" : "Change"}
              </button>
              <input ref={avatarInput} type="file" accept="image/*" className="hidden" aria-label="Upload profile picture" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropping(f); e.target.value = ""; }} />
            </div>
            <Field
              label={t("settings.displayName")}
              value={draft.displayName}
              onChange={(v) => setDraft((d) => ({ ...d, displayName: v }))}
            />
            <Field
              label={t("settings.username")}
              prefix="@"
              value={draft.username}
              onChange={(v) => setDraft((d) => ({ ...d, username: v.toLowerCase() }))}
            />
            <Field
              label={t("settings.bio")}
              value={draft.bio}
              onChange={(v) => setDraft((d) => ({ ...d, bio: v }))}
              placeholder="Watch. Create. Vibe. Earn."
            />
            {session && <fieldset className="space-y-2 rounded-xl border border-glass-border p-3">
              <legend className="px-1 text-xs font-semibold">Secret hint details (optional)</legend>
              <p className="text-[11px] text-muted-foreground">Only shown to people who unlock a hint on a secret you sent anonymously. Leave blank to keep it hidden.</p>
              <Field label="Major / Department" value={hintDraft.major} onChange={(v) => setHintDraft(d => ({ ...d, major: v }))} placeholder="Enter your major or department" />
              <Field label="Zodiac sign" value={hintDraft.zodiac} onChange={(v) => setHintDraft(d => ({ ...d, zodiac: v }))} placeholder="Enter your zodiac sign" />
              <Field label="Instagram (shown masked, e.g. @r****a)" prefix="@" value={hintDraft.instagram} onChange={(v) => setHintDraft(d => ({ ...d, instagram: v }))} />
              <Field label="Campus zone / city" value={hintDraft.campus_zone} onChange={(v) => setHintDraft(d => ({ ...d, campus_zone: v }))} placeholder="Enter your campus zone or city" />
            </fieldset>}
            <button
              onClick={() => void saveProfile()}
              disabled={savingProfile}
              className="w-full rounded-xl bg-gradient-vyzun py-2.5 text-sm font-semibold text-primary-foreground tap active:tap-active disabled:opacity-60"
            >
              {savingProfile ? "Saving…" : t("settings.saveProfile")}
            </button>

            <Row
              icon={<BadgeCheck className="h-4 w-4 text-cyan" />}
              label={state.profile.verified ? "VYZUN Verified" : "Request VYZUN Verified"}
              hint="Identity review — separate from VYZUN Prime"
              right={
                <span className="rounded-lg border border-glass-border px-2 py-1 text-[10px]">
                  {state.profile.verified ? "Active" : "Review"}
                </span>
              }
              onClick={() => setAction("verify")}
            />
            <Row
              icon={<Link2 className="h-4 w-4 text-violet" />}
              label="Linked accounts"
              hint={
                isAuthenticated
                  ? `Signed in as ${session?.user.email ?? session?.user.phone ?? "your account"}`
                  : "Upgrade guest to a full account"
              }
              right={<AtSign className="h-4 w-4 opacity-60" />}
              onClick={() => {
                if (isAuthenticated) { setNotice("Your sign-in method is managed from your account."); return; }
                onClose();
                update({ onboarded: false }); // reopens sign-in (email, Google or phone)
              }}
            />
            <Row
              icon={<Fingerprint className="h-4 w-4 text-magenta" />}
              label="Two-factor authentication"
              hint="Add a second step at sign-in"
              right={<span className="text-[10px] text-muted-foreground">Setup</span>}
              onClick={() => setAction("mfa")}
            />
            <Row
              icon={<Smartphone className="h-4 w-4 text-cyan" />}
              label="Active sessions"
              hint="Devices currently signed in"
              onClick={() => setAction("sessions")}
            />
            <Row
              icon={<KeyRound className="h-4 w-4 text-violet" />}
              label="Change password"
              onClick={() => setAction("password")}
            />
          </Section>

          {/* B. Prime & monetization */}
          <Section
            icon={<Crown className="h-4 w-4 text-magenta" />}
            title={t("settings.prime")}
            subtitle={t("settings.primeHint")}
          >
            <Row
              icon={<Crown className="h-4 w-4 text-magenta" />}
              label="Manage VYZUN Prime"
              hint={state.profile.prime ? "Prime active" : PRIME_PRICE_DESCRIPTION}
              onClick={() => {
                onClose();
                onOpenPrime?.();
              }}
            />
            <Row
              icon={<Wallet2 className="h-4 w-4 text-cyan" />}
              label="Creator Dashboard"
              hint="Real-money earnings & analytics"
              onClick={() => {
                onClose();
                onOpenCreator?.();
              }}
            />
            <Row
              icon={<Sparkles className="h-4 w-4 text-violet" />}
              label="Creator eligibility & payout settings"
              hint="Stripe / Bank transfer (ACH / Wire) and tax information"
              onClick={() => setAction("payout")}
            />
          </Section>

          {/* C. Privacy & safety */}
          <Section
            icon={<ShieldCheck className="h-4 w-4 text-cyan" />}
            title={t("settings.privacy")}
            subtitle={t("settings.privacyHint")}
          >
            {audienceRow(
              "Anonymous Secrets",
              "Who can send you anonymous secrets",
              "whoCanSendSecrets",
              "who_can_send_secrets",
            )}
            {audienceRow("Secret Chat & direct chats", "Who can start a chat with you", "whoCanMessage", "who_can_message")}
            {audienceRow("Calls", "Who can call you", "whoCanCall", "who_can_call")}

            <Row
              icon={<Heart className="h-4 w-4 text-magenta" />}
              label="Double-Blind Crush Matcher"
              hint="Only revealed when the crush is mutual"
              right={
                <Toggle
                  on={s.crushMatcher}
                  label="Crush Matcher"
                  onChange={(v) => setSettings({ crushMatcher: v })}
                />
              }
            />
            <Row
              icon={<Search className="h-4 w-4 text-cyan" />}
              label="Show me in search"
              right={
                <Toggle
                  on={s.searchable}
                  label="Searchable"
                  onChange={(v) => {
                    setSettings({ searchable: v });
                  }}
                />
              }
            />
            <Row
              icon={<Eye className="h-4 w-4 text-violet" />}
              label="Read receipts"
              right={
                <Toggle
                  on={s.readReceipts}
                  label="Read receipts"
                  onChange={(v) => {
                    setSettings({ readReceipts: v });
                  }}
                />
              }
            />
            <Row
              icon={<Ban className="h-4 w-4 text-destructive" />}
              label="Blocked & muted accounts"
              hint={`${s.blocked.length} blocked · ${s.muted.length} muted`}
              onClick={() => setAction("blocked")}
            />
            <Row
              icon={<Download className="h-4 w-4 text-cyan" />}
              label={t("settings.downloadData")}
              hint="Prepare a private account or device export"
              onClick={() => setAction("export")}
            />
          </Section>

          {/* D. Experience */}
          <Section
            icon={<Sparkles className="h-4 w-4 text-violet" />}
            title={t("settings.experience")}
            subtitle={t("settings.experienceHint")}
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  update({ theme: "dark-neon" });
                  syncPrefs({ theme: "dark-neon" }); toast.success("Dark Neon selected.");
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border border-glass-border py-2.5 text-sm tap active:tap-active",
                  state.theme === "dark-neon" && "bg-gradient-vyzun text-primary-foreground",
                )}
              >
                <Moon className="h-4 w-4" /> Dark Neon
              </button>
              <button
                onClick={() => {
                  update({ theme: "light-glass" });
                  syncPrefs({ theme: "light-glass" }); toast.success("Light Glass selected.");
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border border-glass-border py-2.5 text-sm tap active:tap-active",
                  state.theme === "light-glass" && "bg-gradient-vyzun text-primary-foreground",
                )}
              >
                <Sun className="h-4 w-4" /> Light Glass
              </button>
            </div>

            <div className="rounded-xl border border-glass-border p-3">
              <p className="flex items-center gap-2 text-sm">
                <Languages className="h-4 w-4 text-cyan" /> {t("settings.language")}
              </p>
              <div className="neon-search mt-2 flex items-center gap-2 px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("settings.searchLanguages")}
                  aria-label={t("settings.searchLanguages")}
                  className="w-full min-w-0 bg-transparent text-sm outline-none"
                />
              </div>
              <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {langs.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      update({ language: l.code });
                      syncPrefs({ app_language: l.code }); toast.success(`${l.label} selected.`);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-xl border border-glass-border px-3 py-2 text-sm tap active:tap-active",
                      state.language === l.code && "bg-gradient-vyzun text-primary-foreground",
                    )}
                  >
                    <Globe className="h-4 w-4 shrink-0 opacity-70" />
                    <span className="truncate">{l.label}</span>
                  </button>
                ))}
                {langs.length === 0 && (
                  <p className="py-2 text-center text-[11px] text-muted-foreground">{t("settings.noMatch")}</p>
                )}
              </div>
            </div>

            <Row
              icon={<Play className="h-4 w-4 text-magenta" />}
              label="Autoplay Reels on cellular data"
              right={
                <Toggle
                  on={s.reelAutoplayCellular}
                  label="Autoplay on cellular"
                  onChange={(v) => {
                    setSettings({ reelAutoplayCellular: v });
                  }}
                />
              }
            />
            <Row
              icon={<Smartphone className="h-4 w-4 text-cyan" />}
              label="Low-data saver mode"
              right={
                <Toggle
                  on={s.dataSaver}
                  label="Data saver"
                  onChange={(v) => {
                    setSettings({ dataSaver: v });
                  }}
                />
              }
            />
            <div className="rounded-xl border border-glass-border p-3">
              <p className="mb-2 text-sm">Video quality</p>
              <div className="grid grid-cols-4 gap-1.5">
                {(["auto", "low", "medium", "high"] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => {
                      setSettings({ videoQuality: q });
                    }}
                    className={cn(
                      "truncate rounded-lg border border-glass-border py-1.5 text-[11px] capitalize tap active:tap-active",
                      s.videoQuality === q && "bg-gradient-vyzun text-primary-foreground",
                    )}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <Row
              icon={<Vibrate className="h-4 w-4 text-violet" />}
              label="Haptics"
              right={<Toggle on={s.haptics} label="Haptics" onChange={(v) => setSettings({ haptics: v })} />}
            />
            <Row
              icon={<Volume2 className="h-4 w-4 text-cyan" />}
              label="UI sound effects"
              right={<Toggle on={s.uiSounds} label="UI sounds" onChange={(v) => setSettings({ uiSounds: v })} />}
            />
            <Row
              icon={<Sparkles className="h-4 w-4 text-magenta" />}
              label="Reduce motion"
              right={
                <Toggle
                  on={s.reducedMotion}
                  label="Reduce motion"
                  onChange={(v) => {
                    setSettings({ reducedMotion: v });
                  }}
                />
              }
            />
          </Section>

          {/* E. Notifications */}
          <Section
            icon={<Bell className="h-4 w-4 text-cyan" />}
            title={t("settings.notifications")}
            subtitle={t("settings.notificationsHint")}
          >
            {(
              [
                ["vibes", "Vibes & reactions"],
                ["secrets", "New secrets"],
                ["secretReplies", "Secret replies"],
                ["directMessages", "Direct messages"],
                ["calls", "Calls"],
                ["brandInvitations", "Brand invitations"],
                ["creatorEarnings", "Creator earnings"],
              ] as [keyof VyzunSettings["push"], string][]
            ).map(([key, label]) => (
              <Row
                key={key}
                label={label}
                right={
                  <Toggle
                    on={s.push[key]}
                    label={label}
                    onChange={(v) => {
                      setPush({ [key]: v } as Partial<VyzunSettings["push"]>);
                    }}
                  />
                }
              />
            ))}
          </Section>

          {/* F. Support & legal */}
          <Section
            icon={<HelpCircle className="h-4 w-4 text-violet" />}
            title={t("settings.support")}
            subtitle={t("settings.supportHint")}
          >
            <Row
              icon={<Sparkles className="h-4 w-4 text-magenta" />}
              label="Invite friends to VYZUN"
              hint="Share your invite link"
              onClick={async () => {
                const link = inviteLink(window.location.origin, cloud?.username ?? state.profile.username);
                try {
                  if (navigator.share) { await navigator.share({ title: "Join me on VYZUN", text: "Beat my Aura on VYZUN", url: link }); toast.success("Invite shared."); }
                  else { await navigator.clipboard.writeText(link); setNotice("Invite link copied."); toast.success("Invite link copied."); }
                } catch (error) {
                  if (!(error instanceof DOMException && error.name === "AbortError")) setNotice("Could not share. Try again.");
                }
              }}
            />
            <Row
              icon={<HelpCircle className="h-4 w-4 text-cyan" />}
              label={t("settings.help")}
              hint={SUPPORT_EMAIL}
              onClick={() => { window.location.href = supportMailto("VYZUN Help"); }}
            />
            <Row
              icon={<FileText className="h-4 w-4 text-violet" />}
              label={t("settings.report")}
              onClick={() => setAction("report")}
            />
            <Row
              icon={<ShieldCheck className="h-4 w-4 text-cyan" />}
              label={t("settings.guidelines")}
              onClick={() => setPolicy("guidelines")}
            />
            <Row
              icon={<FileText className="h-4 w-4 text-magenta" />}
              label={t("settings.privacyPolicy")}
              hint={SUPPORT_EMAIL}
              onClick={() => setPolicy("privacy")}
            />
            <Row
              icon={<FileText className="h-4 w-4 text-violet" />}
              label={t("settings.terms")}
              onClick={() => setPolicy("terms")}
            />
            <Row
              icon={<Info className="h-4 w-4 text-muted-foreground" />}
              label={t("settings.version")}
              hint={`VYZUN ${APP_VERSION} · ${isAuthenticated ? "Cloud connected" : "Local device mode"}`}
            />
          </Section>

          {/* G. Account actions */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => setAction("logout")}
              disabled={!isAuthenticated}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-xl border border-glass-border py-2.5 text-sm tap active:tap-active",
                !isAuthenticated && "opacity-50",
              )}
            >
              <LogOut className="h-4 w-4" /> {isAuthenticated ? t("settings.logout") : t("settings.notSignedIn")}
            </button>
            <button
              onClick={() => setAction("reset")}
              className="w-full rounded-xl border border-glass-border py-2.5 text-sm tap active:tap-active"
            >
              {t("settings.reset")}
            </button>
            <button
              onClick={() => setConfirmDelete(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-destructive/60 py-2.5 text-sm text-destructive tap active:tap-active"
            >
              <Trash2 className="h-4 w-4" /> {t("settings.delete")}
            </button>
            <p className="pt-1 text-center text-[11px] text-muted-foreground">
              Guest data stays on this device and syncs after you sign in.
            </p>
            <p className="text-center text-[11px] text-muted-foreground">
              Help, safety & privacy: <a href={supportMailto("VYZUN Support")} className="font-semibold text-cyan underline-offset-2 hover:underline">{SUPPORT_EMAIL}</a>
            </p>
          </div>
        </div>
      </SheetContent>

      {confirmDelete && (
        <div role="dialog" aria-modal="true" aria-label="Delete account permanently" className="modal-backdrop fixed inset-0 z-[60] grid place-items-center p-5">
          <div className="modal-surface w-full max-w-sm rounded-2xl p-5">
            <h3 className="font-display text-base font-semibold">{t("settings.deleteTitle")}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("settings.deleteBody")}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-glass-border py-2.5 text-sm tap active:tap-active"
              >
                {t("settings.keep")}
              </button>
              <button
                disabled={deleting}
                onClick={async () => {
                  if (!isAuthenticated) {
                    setConfirmDelete(false);
                    setNotice(t("settings.guestDelete"));
                    return;
                  }
                  setDeleting(true);
                  try {
                    const res = await removeAccount.mutateAsync(undefined);
                    if (!res.ok) throw new Error("delete_failed");
                    await cache.cancelQueries();
                    cache.clear();
                    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
                    toast.success("Account permanently deleted.");
                    reset();
                    setConfirmDelete(false);
                    onClose();
                  } catch {
                    setNotice(t("settings.deleteFailed"));
                    setConfirmDelete(false);
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="rounded-xl bg-destructive py-2.5 text-sm font-semibold text-destructive-foreground tap active:tap-active disabled:opacity-60"
              >
                {deleting ? t("settings.deleting") : t("settings.deleteConfirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
    {action && <SettingsActionSheet key={action} action={action} onClose={() => setAction(null)} onLogout={logout} onReset={resetDevice} />}
    {policy && <PolicySheet kind={policy} onClose={() => setPolicy(null)} />}
    </>
  );
}
