import { useState } from "react";
import { Switch } from "@workspace/gdna-ds/components/ui/switch";
import { getShowIndexOnOpen, setShowIndexOnOpen } from "@/lib/display-settings";

/** Display setting: open the sections index automatically on load (default OFF, localStorage only). */
export function DisplaySettingsCard() {
  const [on, setOn] = useState(getShowIndexOnOpen);
  return (
    <div dir="rtl" className="flex items-center justify-between gap-4 rounded-lg border border-primary/20 bg-card/50 px-4 py-3">
      <div className="min-w-0">
        <label htmlFor="show-index-on-open" className="text-sm font-medium">إظهار الفهرس عند الفتح</label>
        <p className="mt-1 text-[13px] text-muted-foreground">
          الافتراضي OFF. الفهرس يبقى مخفي حتى تضغط عليه أنت، باش الصفحة المقصودة تبان نيشان بلا ما تتغطى.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-xs font-bold text-muted-foreground" aria-hidden="true">{on ? "ON" : "OFF"}</span>
        <Switch id="show-index-on-open" data-testid="switch-show-index" checked={on}
          onCheckedChange={value => { setOn(value); setShowIndexOnOpen(value); }} />
      </div>
    </div>
  );
}
