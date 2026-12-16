import { Link, useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";
import { LayoutList, Search, Settings, Wrench, Download } from "lucide-react";
import { useLang } from "@/contexts/LangContext";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@workspace/gdna-ds/components/ui/sheet";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { InstallHeaderButton } from "@/components/AutoInstallBanner";
import { CertificationsButton } from "@/components/layout/certifications-button";
import { AuthHeaderControls } from "@/components/layout/auth-header-controls";
import { installText, requestSectionInstall, type InstallSection } from "@/lib/section-install";
import { getShowIndexOnOpen } from "@/lib/display-settings";
import { DIRECTORY, SEARCH_ROUTE, SETTINGS_ROUTE, UI_TEXT } from "@/config/platform-directory";

/** Shared slim header (48px phone / 56px desktop). The sections index is a right-hand drawer, closed by default. */
export function Navbar() {
  const [location, setLocation] = useLocation();
  const { lang } = useLang();
  const [installHelp, setInstallHelp] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(getShowIndexOnOpen);
  // Navigating to another tab closes the index.
  const lastLocation = useRef(location);
  useEffect(() => {
    if (lastLocation.current === location) return;
    lastLocation.current = location;
    setIndexOpen(false);
  }, [location]);

  const install = (section: InstallSection) => {
    setInstallHelp(null);
    void requestSectionInstall(section, lang).then(setInstallHelp);
  };

  return (
    <header dir={lang === "ar" ? "rtl" : "ltr"} className="sticky top-0 z-50 border-b border-border bg-background text-foreground">
      <div className="mx-auto flex h-12 max-w-2xl items-center gap-2 px-3 sm:h-14" data-testid="header-top-row">
        <Sheet open={indexOpen} onOpenChange={setIndexOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" data-testid="nav-directory"
              aria-label={UI_TEXT.sections[lang]} title={UI_TEXT.sections[lang]}>
              <LayoutList className="h-5 w-5" aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" dir={lang === "ar" ? "rtl" : "ltr"} data-testid="index-drawer"
            className="w-72 max-w-[85vw] overflow-y-auto p-4 pt-12 sm:max-w-xs"
            onOpenAutoFocus={event => event.preventDefault()}>
            <SheetTitle className="mb-3 text-base">{UI_TEXT.directory[lang]}</SheetTitle>
            <SheetDescription className="sr-only">{UI_TEXT.directory[lang]}</SheetDescription>
            <nav aria-label={UI_TEXT.directory[lang]} className="flex flex-col gap-1">
              {DIRECTORY.map(entry => (
                <Link key={entry.id} href={entry.route} data-testid={`index-link-${entry.id}`}
                  className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent">
                  <entry.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {entry.names[lang]}
                </Link>
              ))}
            </nav>
            <nav aria-label={UI_TEXT.utilities[lang]} className="mt-4 flex flex-col gap-1 border-t border-border pt-3">
              <span className="px-2 text-xs font-bold text-muted-foreground" data-testid="nav-tools">{UI_TEXT.tools[lang]}</span>
              <Link href={SEARCH_ROUTE} data-testid="tool-search" className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent">
                <Search className="h-4 w-4" aria-hidden="true" /> {UI_TEXT.search[lang]}
              </Link>
              {(["messages", "clips"] as const).map(section => (
                <button key={section} type="button" data-testid={`install-${section}`} onClick={() => install(section)}
                  className="flex items-center gap-2 rounded-md px-2 py-2 text-start text-sm hover:bg-accent">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {installText(lang, section === "clips" ? "clipsButton" : "messagesButton")}
                </button>
              ))}
              <Link href={SETTINGS_ROUTE} data-testid="nav-settings" aria-label={UI_TEXT.settings[lang]}
                onClick={() => {
                  if (location === "/dashboard") {
                    document.getElementById("account-settings")?.scrollIntoView({ block: "start" });
                  }
                }}
                aria-current={location === "/dashboard" ? "page" : undefined}
                className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent">
                <Settings className="h-4 w-4" aria-hidden="true" /> {UI_TEXT.settings[lang]}
              </Link>
              <CertificationsButton />
            </nav>
          </SheetContent>
        </Sheet>
        <Link href="/" dir="ltr" data-testid="link-brand-home" aria-label={UI_TEXT.home[lang]}
          className="inline-flex items-center gap-1.5 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={28} height={28} className="h-7 w-7 shrink-0" />
          <span className="text-sm font-black tracking-widest text-primary">ARENA</span>
        </Link>
        <div className="ms-auto flex min-w-0 items-center gap-1 max-sm:[&_[data-testid=auth-buttons]]:gap-1 max-sm:[&_[data-testid=auth-buttons]_button]:h-7 max-sm:[&_[data-testid=auth-buttons]_button]:px-2 max-sm:[&_[data-testid=auth-buttons]_button]:text-xs">
          <div data-testid="header-language"><LanguageSwitcher /></div>
          <span className="hidden sm:contents"><InstallHeaderButton /></span><AuthHeaderControls />
        </div>
      </div>
      {installHelp && (
        <div role="status" className="mx-auto flex max-w-7xl items-center gap-2 px-3 pb-2 text-sm">
          <span>{installHelp}</span>
          <Button variant="ghost" size="sm" onClick={() => setInstallHelp(null)}
            aria-label={installText(lang, "dismiss")}>×</Button>
        </div>
      )}
    </header>
  );
}
