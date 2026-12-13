import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Ghost, ScanFace, User, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/vyzun-store";
import { useVyzunSession } from "@/hooks/use-vyzun-session";
import { prefetchProfile, prefetchReelFeed } from "@/lib/prefetch";

/** Exactly FOUR primary tabs. Never add a fifth. */
const TABS = [
  { to: "/", label: "nav.scan", icon: ScanFace },
  { to: "/secrets", label: "nav.secrets", icon: Ghost },
  { to: "/reels", label: "nav.reels", icon: Video },
  { to: "/profile", label: "nav.profile", icon: User },
] as const;

export function BottomNav() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const queryClient = useQueryClient();
  const { session, profile } = useVyzunSession();

  function onTabPointerDown(to: string) {
    if (to === "/reels") prefetchReelFeed(queryClient, "For You", session?.user.id);
    else if (to === "/profile" && profile?.username) prefetchProfile(queryClient, profile.username);
  }

  return (
    <nav aria-label="Primary" className="nav-glass fixed inset-x-0 bottom-0 z-40 rounded-none pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-lg">
        {TABS.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                aria-label={t(label)}
                aria-current={active ? "page" : undefined}
                onPointerDown={() => onTabPointerDown(to)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 pb-1 pt-1.5 text-[10px] leading-tight tap active:tap-active",
                  active ? "text-foreground" : "text-foreground/85",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_5px_var(--color-magenta)]")} strokeWidth={2} />
                <span className="font-bold uppercase tracking-wide">{t(label)}</span>
                <span aria-hidden className={cn("nav-underline w-6", !active && "invisible")} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
