import { useLocation, useSearch } from "wouter";
import { LogOut, LayoutDashboard } from "lucide-react";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@workspace/gdna-ds/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useLang } from "@/contexts/LangContext";
import { authCopy } from "@/i18n/auth-v2-copy";
import { AUTH_PANEL_EVENT, authPanelHref, authPanelMode, type AuthPanelMode } from "@/lib/auth-panel";
import { FallbackImage } from "@/components/UserPhoto";
import { citizenMediaSrc } from "@/lib/citizen";

/** Right end of the header (left in Arabic): Log in + Sign up, or avatar + name once signed in. */
export function AuthHeaderControls() {
  const { user, loading, logout } = useAuth();
  const { lang } = useLang();
  const copy = authCopy(lang);
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const expanded = location === "/login" ? authPanelMode(search) : null;
  const openAuth = (mode: AuthPanelMode) => {
    const onLogin = location === "/login";
    // /register can carry the same return path as /login; keep it.
    setLocation(authPanelHref(mode, onLogin || location === "/register" ? search : ""), { replace: onLogin });
    window.dispatchEvent(new CustomEvent(AUTH_PANEL_EVENT, { detail: mode }));
  };

  // Silent session check still running: reserve the space, show no guest buttons.
  if (!user && loading) return <div className="h-8 w-32" aria-hidden="true" />;
  if (!user) {
    return (
      <div className="flex items-center gap-2" data-testid="auth-buttons">
        <Button type="button" size="sm" data-testid="header-login" aria-expanded={expanded === "login"} className="bg-white text-black hover:bg-white/90"
          onClick={() => openAuth("login")}>{copy.login}</Button>
        <Button type="button" size="sm" data-testid="header-signup" aria-expanded={expanded === "signup"} className="bg-orange-500 text-white hover:bg-orange-600"
          onClick={() => openAuth("signup")}>{copy.signup}</Button>
      </div>
    );
  }
  const name = user.displayName ?? user.username;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="gap-2 px-1" data-testid="header-user" aria-label={`${copy.account}: ${name}`}>
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-bold text-primary-foreground">
            <FallbackImage src={citizenMediaSrc(user.avatarUrl)}>{name.slice(0, 1).toUpperCase()}</FallbackImage>
          </span>
          <span className="hidden max-w-[8rem] truncate text-sm font-medium sm:inline" data-testid="header-username">{name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setLocation("/dashboard")}><LayoutDashboard aria-hidden="true" /> {copy.dashboard}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem data-testid="header-logout" onSelect={() => { void logout().then(() => setLocation("/")); }}><LogOut aria-hidden="true" /> {copy.logout}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
