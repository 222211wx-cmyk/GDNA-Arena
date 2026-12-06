import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeftRight, Loader2, RefreshCw } from "lucide-react";
import { registrationCopy } from "@/i18n/registration-copy";
import { Button } from "@workspace/gdna-ds/components/ui/button";
import { Input } from "@workspace/gdna-ds/components/ui/input";
import { Label } from "@workspace/gdna-ds/components/ui/label";
import { apiPath } from "@/lib/network";
import { useLang } from "@/contexts/LangContext";
import { AuthApiError, useAuth } from "@/contexts/AuthContext";
import { authCopy, authErrorText } from "@/i18n/auth-v2-copy";
import { ChannelButtons, OtpInput, PasswordField, PhoneField, toE164, useCountdown } from "./fields";
import { SignupForm } from "./SignupForm";

export type AuthView =
  | "login-choice" | "login-email" | "signup"
  | "device" | "forgot-phone" | "forgot-code" | "forgot-new";

interface AuthConfig { googleClientId: string | null; googleMock: boolean; sms: boolean; smsReal: boolean; channels?: string[] }

/** A delivery channel the user can pick each time a code is needed. Never remembered. */
type ChannelOption = { channel: "sms" | "whatsapp" | "email"; masked: string };

async function v2(path: string, body?: unknown) {
  let res: Response;
  try {
    res = await fetch(apiPath(`/api/auth/v2/${path}`), {
      method: body === undefined ? "GET" : "POST", credentials: "include",
      headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch { throw new AuthApiError("NETWORK"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AuthApiError(data.code ?? "SERVER_ERROR");
  return data;
}

declare global {
  interface Window { google?: { accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void } } } }
}

function loadGoogle(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error("gsi"));
    document.head.appendChild(s);
  });
}

function GoogleButton({ label, config, onCredential, onUnavailable }: {
  label: string; config: AuthConfig | null; onCredential: (c: string) => void; onUnavailable: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const clientId = config?.googleClientId;
  const lastCb = useRef(onCredential);
  lastCb.current = onCredential;
  useEffect(() => {
    if (!clientId || !host.current) return;
    let cancelled = false;
    loadGoogle().then(() => {
      if (cancelled || !host.current) return;
      window.google!.accounts.id.initialize({ client_id: clientId, callback: r => lastCb.current(r.credential) });
      window.google!.accounts.id.renderButton(host.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: Math.min(host.current.clientWidth || 320, 400) });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [clientId]);
  if (clientId) return <div ref={host} dir="ltr" className="flex min-h-11 w-full justify-center" data-testid="google-button" />;
  const mock = config?.googleMock;
  return (
    <Button type="button" variant="outline" className="h-11 w-full gap-2 bg-white text-black hover:bg-white/90" data-testid="google-button"
      onClick={() => {
        if (!mock) { onUnavailable(); return; }
        const email = window.prompt("Mock Google email", "demo@example.com");
        if (email) onCredential(`mock:${email}:${email}:${email.split("@")[0]}`);
      }}>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
      {label}
    </Button>
  );
}

/** The whole sign-in / sign-up / recovery experience. Used by the header modal and by /login, /register. */
export function AuthFlow({ initial = "login-choice", onDone, onClose }: { initial?: AuthView; onDone: () => void; onClose?: () => void }) {
  const { lang } = useLang();
  const copy = authCopy(lang);
  const { authV2 } = useAuth();
  const [view, setView] = useState<AuthView>(initial);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form values live here, above the views and outside any key tied to the language,
  // so switching language keeps everything the citizen already typed.
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  // Sessions stay signed in until the user clicks Logout. No 30-day option.
  const remember = true;
  const [dial, setDial] = useState("+212");
  const [local, setLocal] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<{ id: string; masked: string } | null>(null);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [options, setOptions] = useState<ChannelOption[]>([]);
  const [sent, setSent] = useState(false);
  const [left, restart] = useCountdown(0);
  const [pendingChannel, setPendingChannel] = useState<ChannelOption["channel"] | null>(null);
  const [lastChannel, setLastChannel] = useState<ChannelOption["channel"] | null>(null);
  // The reset link from email lands on /login#reset-token=…; jump straight to the new-password step and drop the token from the URL.
  useEffect(() => {
    const m = /#reset-token=([^&]+)/.exec(window.location.hash);
    if (!m) return;
    setResetToken(decodeURIComponent(m[1]));
    setView("forgot-new");
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);
  const reg = registrationCopy(lang);

  useEffect(() => { v2("config").then(setConfig).catch(() => {}); }, []);

  const go = (v: AuthView) => { setView(v); setErrorCode(null); setNotice(null); setCode(""); };
  const phone = toE164(dial, local);
  const error = errorCode === "PASSWORD_MISMATCH" ? reg.passwordMismatch
    : errorCode ? (reg.errorsExtra[errorCode] ?? authErrorText(copy, errorCode)) : null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErrorCode(null);
    try { await fn(); }
    catch (e) { setErrorCode(e instanceof AuthApiError ? e.code : "SERVER_ERROR"); }
    finally { setBusy(false); }
  };

  const finish = (r: Awaited<ReturnType<typeof authV2>>) => {
    if (r.status === "device_verification") {
      // No code is sent yet: the user picks a channel on the chooser.
      setChallenge({ id: r.challengeId, masked: "" });
      setOptions(r.channels); setSent(false); restart(0);
      go("device");
      return;
    }
    onDone();
  };

  const submitLogin = (e: FormEvent) => { e.preventDefault(); void run(async () => finish(await authV2("login", { identifier, password, rememberMe: remember }))); };
  const google = (credential: string) => void run(async () => finish(await authV2("google", { credential, rememberMe: true })));

  const sendForgot = () => run(async () => {
    const r = await v2("forgot/send", { phone });
    setChallenge({ id: r.challengeId, masked: phone }); restart(r.resendIn); go("forgot-code");
  });
  const sendForgotEmail = () => run(async () => {
    await v2("forgot/email/send", { email });
    setNotice(copy.linkSent);
  });
  const resend = () => run(async () => {
    if (view === "forgot-code") await sendForgot();
  });
  // Sends a fresh code over the channel the user just picked.
  const sendVia = (channel: ChannelOption["channel"]) => {
    setPendingChannel(channel); setLastChannel(channel);
    return run(async () => {
      if (!challenge) return;
      const r = await v2("device/send", { challengeId: challenge.id, channel });
      setChallenge({ id: r.challengeId, masked: options.find(o => o.channel === channel)?.masked ?? challenge.masked }); restart(r.resendIn); setCode(""); setSent(true);
    }).finally(() => setPendingChannel(null));
  };
  // Resend uses the channel the citizen picked for this code; "Change channel" goes back to the chooser.
  const resendCode = () => {
    if (view === "forgot-code") void resend();
    else if (lastChannel) void sendVia(lastChannel);
  };
  const verifyCode = (value = code) => run(async () => {
    if (!challenge || value.length !== 6) return;
    if (view === "forgot-code") {
      const r = await v2("forgot/verify", { challengeId: challenge.id, code: value });
      setResetToken(r.resetToken); go("forgot-new");
    } else if (view === "device") {
      finish(await authV2("device/verify", { challengeId: challenge.id, code: value, rememberMe: remember }));
    }
  });
  const saveNewPassword = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await v2("forgot/reset", { resetToken, newPassword });
      setPassword(""); setNewPassword(""); go("login-email"); setNotice(copy.passwordChanged);
    });
  };

  const google_ = <GoogleButton label={copy.continueGoogle} config={config} onCredential={google} onUnavailable={() => setErrorCode("GOOGLE_UNAVAILABLE")} />;
  const row = (children: ReactNode) => <div className="space-y-1">{children}</div>;
  const title = ({
    "login-choice": copy.loginTitle, "login-email": copy.loginTitle, signup: copy.signupTitle,
    device: copy.deviceTitle, "forgot-phone": copy.forgotTitle, "forgot-code": copy.codeTitle, "forgot-new": copy.newPasswordTitle,
  })[view];
  const showBack = view !== initial && view !== "login-choice" && view !== "signup";
  const backTo: AuthView = view === "forgot-code" || view === "forgot-new" ? "forgot-phone" : "login-choice";

  const chooser = () => (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-base font-semibold">{reg.chooseChannelTitle}</p>
        <p className="text-sm text-muted-foreground">{reg.chooseChannelBody}</p>
      </div>
      {options.length === 0
        ? <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{reg.noChannels}</p>
        : <ChannelButtons options={options} labels={{ sms: reg.channelSms, whatsapp: reg.channelWhatsApp, email: reg.channelEmail }} busyChannel={pendingChannel} disabled={busy} onPick={c => void sendVia(c)} />}
    </div>
  );

  const codeBlock = (intro: string) => (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{intro}</p>
      <OtpInput value={code} onChange={setCode} onComplete={v => void verifyCode(v)} />
      <Button type="button" className="h-12 w-full gap-2 rounded-2xl" disabled={busy || code.length !== 6} onClick={() => void verifyCode()} data-testid="verify-code">
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{busy ? reg.verifying : copy.verify}
      </Button>
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" className="gap-1.5 rounded-full" disabled={left > 0 || busy} onClick={resendCode} data-testid="resend">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />{left > 0 ? reg.resendIn(left) : reg.resend}
        </Button>
        {options.length > 0 && (
          <Button type="button" variant="ghost" size="sm" className="gap-1.5 rounded-full" disabled={busy} onClick={() => { setSent(false); setCode(""); }} data-testid="change-channel">
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />{reg.changeChannel}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4" data-testid={`auth-${view}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {showBack && <Button type="button" variant="ghost" size="sm" onClick={() => go(backTo)}>{copy.back}</Button>}
      </div>
      {notice && <p role="status" className="rounded-md bg-primary/10 p-2 text-sm">{notice}</p>}
      {error && <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive" data-testid="auth-error" data-code={errorCode}>{error}</p>}

      {view === "login-choice" && (
        <div className="space-y-3">
          {google_}
          <Button type="button" variant="outline" className="h-11 w-full" data-testid="continue-email" onClick={() => go("login-email")}>{copy.continueEmail}</Button>
          <Button type="button" variant="link" className="w-full" data-testid="forgot-link" onClick={() => go("forgot-phone")}>{copy.forgot}</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => go("signup")}>{copy.noAccount}</Button>
        </div>
      )}

      {view === "signup" && (
        <div className="space-y-3">
          <SignupForm onDone={onDone} />
          <Button type="button" variant="ghost" className="w-full" onClick={() => go("login-choice")}>{copy.haveAccount}</Button>
        </div>
      )}

      {view === "login-email" && (
        <form onSubmit={submitLogin} className="space-y-3">
          {row(<><Label htmlFor="auth-identifier">{copy.emailOrUsername}</Label><Input id="auth-identifier" dir="ltr" autoComplete="username" required value={identifier} onChange={e => setIdentifier(e.target.value)} className="text-left" /></>)}
          <PasswordField id="auth-password" label={copy.password} value={password} onChange={setPassword} autoComplete="current-password" required showLabel={reg.showPassword} hideLabel={reg.hidePassword} />
          <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? copy.working : copy.submitLogin}</Button>
          <Button type="button" variant="link" className="w-full" onClick={() => go("forgot-phone")}>{copy.forgot}</Button>
        </form>
      )}

      {view === "forgot-phone" && (
        <form onSubmit={e => { e.preventDefault(); void sendForgot(); }} className="space-y-3">
          <p className="text-sm text-muted-foreground">{copy.forgotIntro}</p>
          <PhoneField id="auth-forgot-phone" dial={dial} local={local} onDial={setDial} onLocal={setLocal} label={copy.phone} codeLabel={copy.countryCode} required />
          <Button type="submit" className="h-11 w-full" disabled={busy || !phone}>{busy ? copy.working : copy.sendCode}</Button>
        </form>
      )}
      {view === "forgot-phone" && (
        <form onSubmit={e => { e.preventDefault(); void sendForgotEmail(); }} className="space-y-3 border-t pt-3">
          <p className="text-sm text-muted-foreground">{copy.forgotEmailHint}</p>
          <Label htmlFor="auth-forgot-email">{copy.email}</Label>
          <Input id="auth-forgot-email" type="email" dir="ltr" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <Button type="submit" variant="outline" className="h-11 w-full" disabled={busy || !email}>{busy ? copy.working : copy.sendLink}</Button>
        </form>
      )}

      {view === "forgot-code" && codeBlock(copy.codeSentTo(challenge?.masked ?? ""))}
      {view === "device" && (sent ? codeBlock(copy.deviceBody(challenge?.masked ?? "")) : chooser())}
      {view === "forgot-new" && (
        <form onSubmit={saveNewPassword} className="space-y-3">
          <PasswordField id="auth-reset-password" label={copy.newPassword} value={newPassword} onChange={setNewPassword} autoComplete="new-password" required minLength={8} showLabel={reg.showPassword} hideLabel={reg.hidePassword} />
          <Button type="submit" className="h-11 w-full" disabled={busy}>{busy ? copy.working : copy.savePassword}</Button>
        </form>
      )}
      {onClose && null}
    </div>
  );
}
