import { useState } from "react";
import { Switch } from "@workspace/gdna-ds/components/ui/switch";
import { getShowIndexOnOpen, setShowIndexOnOpen } from "@/lib/display-settings";

/** Display setting: open the sections index automatically on load (default OFF, localStorage only). */
export function DisplaySettingsCard() {
  const [on, setOn] = useState(getShowIndexOnOpen);
  return (
    <div dir="rtl" className="flex items-center justify-between gap-3 rounded-lg border border-primary/20 bg-card/50 px-4 py-3">
      <label htmlFor="show-index-on-open" className="text-sm font-medium">إظهار الفهرس عند الفتح</label>
      <Switch id="show-index-on-open" data-testid="switch-show-index" checked={on}
        onCheckedChange={value => { setOn(value); setShowIndexOnOpen(value); }} />
    </div>
  );
}
