import { useEffect, useRef, useState } from "react";
import { useLang } from "@/contexts/LangContext";
import { CallRingtone } from "@/lib/call-ringtone";
import {
  MAX_RINGTONE_BYTES, RINGTONES, ringtoneChoice, saveCustomRingtone, setRingtoneChoice,
  type RingtoneChoice,
} from "@/lib/ringtone-choice";

const COPY = {
  ar: { title: "نغمة الرنين", classic: "كلاسيكية", chime: "أجراس", marimba: "ماريمبا", phone: "هاتف", custom: "أغنيتي", pick: "اختيار أغنية من الهاتف", test: "تجربة", error: "تعذر حفظ الملف (الحد 8 ميغا)", hint: "تعمل عندما يكون التطبيق مفتوحا. عند إغلاق الشاشة يرن الهاتف بصوت إشعاراته." },
  fr: { title: "Sonnerie", classic: "Classique", chime: "Carillon", marimba: "Marimba", phone: "Téléphone", custom: "Ma chanson", pick: "Choisir une chanson", test: "Écouter", error: "Fichier non enregistré (8 Mo max)", hint: "Utilisée quand l'application est ouverte. Écran éteint, le téléphone joue son son de notification." },
  en: { title: "Ringtone", classic: "Classic", chime: "Chime", marimba: "Marimba", phone: "Phone", custom: "My song", pick: "Choose a song", test: "Play", error: "Could not save the file (8 MB max)", hint: "Used while the app is open. With the screen off, the phone plays its notification sound." },
};

export function RingtoneRow() {
  const { lang } = useLang();
  const t = COPY[lang as keyof typeof COPY] ?? COPY.en;
  const [choice, setChoice] = useState<RingtoneChoice>(ringtoneChoice);
  const [failed, setFailed] = useState(false);
  const player = useRef<CallRingtone | null>(null);
  const timer = useRef(0);

  useEffect(() => () => { clearTimeout(timer.current); void player.current?.close(); }, []);

  const select = (value: RingtoneChoice) => {
    player.current?.stop();
    setRingtoneChoice(value);
    setChoice(value);
  };

  const preview = async () => {
    const ringtone = player.current ??= new CallRingtone();
    if (!await ringtone.enable()) return;
    ringtone.start("incoming");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => ringtone.stop(), 5_000);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setFailed(false);
    try {
      if (file.size > MAX_RINGTONE_BYTES) throw new Error("too large");
      await saveCustomRingtone(file);
      select("custom");
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3" data-testid="ringtone-settings">
      <p className="m-0 text-[13px] font-semibold text-card-foreground">{t.title}</p>
      <div className="mt-2 flex gap-2">
        <select aria-label={t.title} value={choice} onChange={event => select(event.target.value as RingtoneChoice)}
          className="min-h-11 flex-1 rounded-md border border-border bg-background px-2 text-[13px] text-foreground">
          {RINGTONES.map(value => <option key={value} value={value}>{t[value]}</option>)}
        </select>
        <button type="button" onClick={() => void preview()}
          className="min-h-11 rounded-md border border-border px-3 text-[13px] font-semibold text-foreground">{t.test}</button>
      </div>
      <label className="mt-2 flex min-h-11 cursor-pointer items-center text-[12px] font-semibold text-primary">
        {t.pick}
        <input type="file" accept="audio/*" className="sr-only" onChange={event => void upload(event.target.files?.[0])} />
      </label>
      {failed && <p role="alert" className="m-0 text-[11px] text-destructive">{t.error}</p>}
      <p className="m-0 text-[11px] text-muted-foreground">{t.hint}</p>
    </div>
  );
}
