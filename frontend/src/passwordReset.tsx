import { useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { LanguageSwitch, useT } from "./i18n";
import { Logo } from "./logo";
import { ROUTES } from "./session";
import { ApiError, apiPost } from "./services/api";

/*
 * /forgot-password and /reset-password: same split layout as /login.
 * The server emails a one-time link; it never says whether an email has an account.
 */

function Frame({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="auPage auPageSingle">
      <section className="auCol">
        <header className="auTop">
          <Link to={ROUTES.landing} aria-label={t("nav.home")}><Logo size={30} /></Link>
          <LanguageSwitch />
        </header>
        <div className="auCard">
          <div className="auHead">
            <h1>{title}</h1>
            <p className="auSub">{sub}</p>
          </div>
          {children}
          <p className="auSwitch"><Link to="/login">{t("au.backToLogin")}</Link></p>
        </div>
        <footer className="auFoot">{t("au.footer")}</footer>
      </section>
    </div>
  );
}

function errorText(cause: unknown, t: (key: "au.tooMany" | "au.network") => string) {
  if (cause instanceof ApiError && cause.status === 429) return t("au.tooMany");
  if (cause instanceof ApiError && cause.status < 500) return cause.message;
  return t("au.network");
}

export function ForgotPasswordPage() {
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setError(t("au.errEmail")); return; }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      await apiPost("/auth/password/reset/", { email: email.trim() });
      setSent(true);
    } catch (cause) {
      setError(errorText(cause, t));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (sent) {
    return (
      <Frame title={t("au.resetSentTitle")} sub={t("au.resetSentBody")}>
        <p className="auNotice" role="status"><MailCheck size={20} aria-hidden="true" />{t("au.resetSentNote")}</p>
      </Frame>
    );
  }
  return (
    <Frame title={t("au.forgotTitle")} sub={t("au.forgotSub")}>
      <form className="auForm" onSubmit={submit} noValidate>
        <label className="auField">
          <span>{t("au.email")}</span>
          <input type="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder={t("au.emailPh")} autoComplete="email" maxLength={254}
            aria-invalid={Boolean(error)} aria-describedby={error ? "fp-err" : undefined} />
          {error && <small id="fp-err" className="auErr" role="alert">{error}</small>}
        </label>
        <button type="submit" className="auSubmit" disabled={pending} aria-busy={pending}>{pending ? t("au.sending") : t("au.sendLink")}</button>
      </form>
    </Frame>
  );
}

export function ResetPasswordPage() {
  const { t } = useT();
  const [params] = useSearchParams();
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [linkBad, setLinkBad] = useState(!uid || !token);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    if (password.length < 8) { setError(t("au.errPassword")); return; }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      await apiPost("/auth/password/reset/confirm/", { uid, token, password });
      setDone(true);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "invalid_link") setLinkBad(true);
      else setError(errorText(cause, t));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (done) {
    return (
      <Frame title={t("au.resetDoneTitle")} sub={t("au.resetDoneBody")}>
        <Link className="auSubmit" to="/login">{t("auth.logIn")}</Link>
      </Frame>
    );
  }
  if (linkBad) {
    return (
      <Frame title={t("au.resetBadTitle")} sub={t("au.resetBadBody")}>
        <Link className="auSubmit" to="/forgot-password">{t("au.sendLink")}</Link>
      </Frame>
    );
  }
  return (
    <Frame title={t("au.resetTitle")} sub={t("au.resetSub")}>
      <form className="auForm" onSubmit={submit} noValidate>
        <label className="auField">
          <span>{t("au.newPassword")}</span>
          <span className="auPassword">
            <input type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} autoComplete="new-password" maxLength={128}
              aria-invalid={Boolean(error)} aria-describedby={error ? "rp-err" : "rp-hint"} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t("au.hidePassword") : t("au.showPassword")} aria-pressed={show}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
          {error ? <small id="rp-err" className="auErr" role="alert">{error}</small> : <small id="rp-hint" className="auHint">{t("au.passwordHint")}</small>}
        </label>
        <button type="submit" className="auSubmit" disabled={pending} aria-busy={pending}>{pending ? t("au.saving") : t("au.savePassword")}</button>
      </form>
    </Frame>
  );
}
