import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@workspace/gdna-ds/components/ui/input";

const LABELS: Record<string, [string, string]> = {
  ar: ["إظهار كلمة السر", "إخفاء كلمة السر"],
  fr: ["Afficher le mot de passe", "Masquer le mot de passe"],
  es: ["Mostrar contraseña", "Ocultar contraseña"],
  de: ["Passwort anzeigen", "Passwort verbergen"],
  en: ["Show password", "Hide password"],
};

function labels(): [string, string] {
  const code = (typeof document !== "undefined" ? document.documentElement.lang : "").slice(0, 2).toLowerCase();
  return LABELS[code] ?? LABELS.en;
}

type Props = Omit<React.ComponentProps<"input">, "type">;

/** Password field with an eye inside it, on the right: click shows the text, click again hides it. */
export const PasswordInput = React.forwardRef<HTMLInputElement, Props>(({ className, style, ...props }, ref) => {
  const [shown, setShown] = React.useState(false);
  const [show, hide] = labels();
  return (
    <div className="relative w-full">
      <Input ref={ref} {...props} type={shown ? "text" : "password"} className={className}
        style={{ ...style, paddingRight: 40 }} />
      <button type="button" onClick={() => setShown(s => !s)} aria-label={shown ? hide : show} aria-pressed={shown} title={shown ? hide : show}
        data-testid={props.id ? `${props.id}-eye` : "password-eye"} disabled={props.disabled}
        style={{ position: "absolute", right: 6, top: 0, bottom: 0, width: 32, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", border: 0, color: "inherit", opacity: 0.7, cursor: "pointer" }}>
        {shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";
