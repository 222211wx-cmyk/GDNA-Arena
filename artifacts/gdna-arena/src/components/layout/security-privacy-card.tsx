import { Link } from "wouter";
import { ShieldCheck, ChevronLeft } from "lucide-react";

/** Settings entry "الأمان والخصوصية": legal pages in a fixed order (terms, privacy, GDPR, cookies). */
const ITEMS = [
  { id: "terms", route: "/legal/terms", label: "شروط الاستخدام" },
  { id: "privacy", route: "/legal/privacy", label: "سياسة الخصوصية" },
  { id: "gdpr", route: "/legal/rights", label: "حقوقك (RGPD)" },
  { id: "cookies", route: "/legal/cookies", label: "ملفات تعريف الارتباط" },
];

export function SecurityPrivacyCard() {
  return (
    <section dir="rtl" data-testid="security-privacy-card" className="mt-3 rounded-lg border border-primary/20 bg-card/50 px-4 py-3">
      <h2 className="flex items-center gap-2 text-sm font-medium"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> الأمان والخصوصية</h2>
      <ul className="mt-2 divide-y divide-border/30">
        {ITEMS.map(i => (
          <li key={i.id}>
            <Link href={i.route} data-testid={`security-link-${i.id}`} className="flex items-center justify-between py-2 text-[13px] text-muted-foreground hover:text-primary">
              {i.label}<ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
