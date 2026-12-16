import { useState } from "react";
import { Switch } from "@workspace/gdna-ds/components/ui/switch";
import { getShowIndexOnOpen, setShowIndexOnOpen } from "@/lib/display-settings";

/** Display setting: open the sections index automatically on load (default OFF, localStorage only). */
export function DisplaySettingsCard() {
  const [on, setOn] = useState(getShowIndexOnOpen);
  return (
    <div dir="rtl" className="rounded-lg border border-primary/20 bg-card/50 px-4 py-3">
    <div className="flex items-center justify-between gap-3">
      <label htmlFor="show-index-on-open" className="me-auto text-sm font-medium">إظهار الفهرس عند الفتح</label>
      <span className="text-xs font-bold text-muted-foreground" aria-hidden="true">{on ? "ON" : "OFF"}</span>
      <Switch id="show-index-on-open" data-testid="switch-show-index" checked={on}
        onCheckedChange={value => { setOn(value); setShowIndexOnOpen(value); }} />
    </div>
    <p className="mt-2 text-[13px] text-muted-foreground">الافتراضي OFF. الفهرس يبقى مخفي حتى تضغط عليه أنت.</p>
    </div>
  );
}
