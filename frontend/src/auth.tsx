import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, Eye, EyeOff, House, LockKeyhole, ShieldCheck, UserRoundX } from "lucide-react";
import { LanguageSwitch, useT } from "./i18n";
import { Logo } from "./logo";
import { GoogleSignIn, useAuthConfig } from "./google";
import { ROUTES, useMe, type LoginResult } from "./session";
import { ApiError, apiPost, type PortalUser } from "./services/api";

/*
 * /signup and /login.
 *
 * Signing up and logging in are separate on purpose: only /signup can create
 * an account. The login page sends intent "login", and the server refuses to
 * create anything for a person who has never signed up (code "no_account");
 * the page then explains that and offers the sign-up page.
 *
 * Google is the main way in. When the backend allows passwords
 * (ALLOW_PASSWORD_LOGIN), an email form is shown under the Google button.
 * After signing in, people go back to the page that asked (?next=) or to
 * their own dashboard.
 */

/** Only same-site paths are allowed as a return address. */
function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login") || value.startsWith("/signup")) return "";
  return value;
}

export function loginPath(next?: string, signup = false, owner = false) {
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (owner) params.set("as", "owner");
  const query = params.toString();
  return `${signup ? "/signup" : "/login"}${query ? `?${query}` : ""}`;
}

type AccountType = "resident" | "business_owner";
type FieldErrors = Partial<Record<"name" | "email" | "password" | "form", string>>;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function EmailAuthForm({ signup, accountType, loginHref, forgot, onSuccess, onNoAccount }: {
  signup: boolean;
  /** Show "Forgot password?" (login page, when the server can email reset links). */
  forgot?: boolean;
  accountType: AccountType;
  loginHref: string;
  onSuccess: (result: LoginResult) => void;
  onNoAccount: () => void;
}) {
  const { t } = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false); // state updates too late to stop a fast double click
  const [errors, setErrors] = useState<FieldErrors>({});
  const [exists, setExists] = useState(false);

  // A fixed field drops its error as soon as it changes; the rest stay until the next submit.
  const clear = (field: keyof FieldErrors) => setErrors((old) => (old[field] || old.form ? { ...old, [field]: undefined, form: undefined } : old));

  function validate() {
    const found: FieldErrors = {};
    if (signup && name.trim().length < 2) found.name = t("au.errName");
    if (!email.trim()) found.email = t("au.errEmailLogin");
    else if (signup && !EMAIL_RE.test(email.trim())) found.email = t("au.errEmail");
    if (!password) found.password = t("au.errPasswordLogin");
    else if (signup && password.length < 8) found.password = t("au.errPassword");
    return found;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validate();
    setErrors(found);
    setExists(false);
    if (Object.keys(found).length) return;
    inFlight.current = true;
    setPending(true);
    try {
      const result = signup
        ? await apiPost<LoginResult>("/auth/email/register/", { name: name.trim(), email: email.trim(), password, account_type: accountType })
        : await apiPost<LoginResult>("/auth/email/login/", { email: email.trim(), password, intent: "login" });
      onSuccess(result);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "no_account") onNoAccount();
      else if (cause instanceof ApiError && cause.code === "exists") { setExists(true); setErrors({ email: t("au.exists") }); }
      else if (cause instanceof ApiError && cause.code === "wrong_password") setErrors({ password: t("au.wrongPassword") });
      else if (cause instanceof ApiError && (cause.field === "name" || cause.field === "email" || cause.field === "password")) setErrors({ [cause.field]: cause.message });
      else if (cause instanceof ApiError && cause.status === 429) setErrors({ form: t("au.tooMany") });
      else if (cause instanceof ApiError && cause.status < 500) setErrors({ form: cause.message });
      else setErrors({ form: t("au.network") });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <form className="auForm" onSubmit={submit} noValidate>
      {signup && (
        <label className="auField">
          <span>{t("au.name")}</span>
          <input value={name} onChange={(e) => { setName(e.target.value); clear("name"); }} placeholder={t("au.namePh")} autoComplete="name" maxLength={150}
            aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "au-err-name" : undefined} />
          {errors.name && <small id="au-err-name" className="auErr" role="alert">{errors.name}</small>}
        </label>
      )}
      <label className="auField">
        <span>{t("au.email")}</span>
        <input type="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); clear("email"); setExists(false); }} placeholder={t("au.emailPh")} autoComplete="email" maxLength={254}
          aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "au-err-email" : undefined} />
        {errors.email && <small id="au-err-email" className="auErr" role="alert">{errors.email}{exists && <> <Link to={loginHref}>{t("auth.logIn")}</Link></>}</small>}
      </label>
      <label className="auField">
        <span>{t("au.password")}</span>
        <span className="auPassword">
          <input type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); clear("password"); }}
            placeholder={signup ? t("au.passwordPh") : ""} autoComplete={signup ? "new-password" : "current-password"} maxLength={128}
            aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "au-err-password" : signup ? "au-pw-hint" : undefined} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t("au.hidePassword") : t("au.showPassword")} aria-pressed={show}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
        {errors.password ? <small id="au-err-password" className="auErr" role="alert">{errors.password}</small>
          : signup && <small id="au-pw-hint" className="auHint">{t("au.passwordHint")}</small>}
      </label>
      {!signup && forgot && <Link className="auForgot" to="/forgot-password">{t("au.forgot")}</Link>}
      {errors.form && <p className="auErr auErrForm" role="alert">{errors.form}</p>}
      <button type="submit" className="auSubmit" disabled={pending} aria-busy={pending}>
        {pending ? t("login.signingIn") : signup ? t("au.create") : t("auth.logIn")}
      </button>
    </form>
  );
}

export function AuthPage({ mode }: { mode: "signup" | "login" }) {
  const { t } = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const { data: me } = useMe();
  const config = useAuthConfig();
  const [accountType, setAccountType] = useState<AccountType>(params.get("as") === "owner" ? "business_owner" : "resident");
  const [noAccount, setNoAccount] = useState(false);
  const next = safeNext(params.get("next"));
  const signup = mode === "signup";

  if (me) return <Navigate to={next || me.home} replace />;

  async function done(result: LoginResult) {
    await queryClient.invalidateQueries();
    navigate(next || result.home || ROUTES.discover, { replace: true });
  }

  const owner = accountType === "business_owner";
  const signupHref = loginPath(next || undefined, true, owner);
  const loginHref = loginPath(next || undefined, false, owner);

  return (
    <div className="auPage">
      <section className="auCol">
        <header className="auTop">
          <Link to={ROUTES.landing} aria-label={t("nav.home")}><Logo size={30} /></Link>
          <LanguageSwitch />
        </header>

        <div className="auCard" key={mode}>
          <nav className="auTabs" aria-label={t("au.chooseMode")}>
            <span className={`auTabsPill ${signup ? "left" : "right"}`} aria-hidden="true" />
            <Link to={signupHref} className={signup ? "on" : ""} aria-current={signup ? "page" : undefined} replace>{t("auth.signUp")}</Link>
            <Link to={loginHref} className={!signup ? "on" : ""} aria-current={!signup ? "page" : undefined} replace>{t("auth.logIn")}</Link>
          </nav>

          <div className="auHead">
            <h1>{signup ? t("au.signupTitle") : t("au.loginTitle")}</h1>
            <p className="auSub">{signup ? t("au.signupSubG") : t("au.loginSubG")}</p>
          </div>

          {signup && (
            <div className="auRoles" role="radiogroup" aria-label={t("au.typeLabel")}>
              {([
                ["resident", House, "au.typeResident", "au.typeResidentHint"],
                ["business_owner", Building2, "au.typeOwner", "au.typeOwnerHint"],
              ] as const).map(([value, Icon, label, hint]) => (
                <button key={value} type="button" role="radio" aria-checked={accountType === value}
                  className={accountType === value ? "on" : ""} onClick={() => setAccountType(value)}>
                  <span className="auRoleIcon"><Icon size={20} /></span>
                  <span className="auRoleText"><b>{t(label)}</b><small>{t(hint)}</small></span>
                  <span className="auRoleCheck" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          {!signup && noAccount && (
            <div className="auNoAccount" role="alert">
              <span className="auNoAccountIcon"><UserRoundX size={20} /></span>
              <div>
                <b>{t("au.noAccountTitle")}</b>
                <p>{t("au.noAccountBody")}</p>
                <Link className="auNoAccountCta" to={signupHref}>{t("au.goSignup")}</Link>
              </div>
            </div>
          )}

          <GoogleSignIn key={`${mode}-${accountType}`} signup={signup} accountType={signup ? accountType : undefined}
            onSuccess={(result) => void done(result)} onNoAccount={() => setNoAccount(true)} />

          {config.data?.password_login && (
            <>
              <div className="auDivider"><span>{t("au.orEmail")}</span></div>
              <EmailAuthForm signup={signup} accountType={accountType} loginHref={loginHref} forgot={Boolean(config.data?.password_reset)}
                onSuccess={(result) => void done(result)} onNoAccount={() => setNoAccount(true)} />
            </>
          )}

          <p className="auFine"><LockKeyhole size={14} aria-hidden="true" />{t("login.googleConsent")}</p>
          <p className="auSwitch">
            {signup ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
            <Link to={signup ? loginHref : signupHref} replace>{signup ? t("auth.logIn") : t("au.createFree")}</Link>
          </p>
        </div>
        <footer className="auFoot">{t("au.footer")}</footer>
      </section>

      <aside className="auAside" aria-hidden="true">
        <div className="auAsideInner">
          <h2>{t("au.asideTitle")}</h2>
          <ul>
            <li><BadgeCheck size={18} />{t("au.perk5")}</li>
            <li><ShieldCheck size={18} />{t("au.perkGoogle")}</li>
            <li><House size={18} />{t("auth.perk1")}</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

/** Old links used ?dialog=login / ?dialog=signup. Send them to the new pages, coming back here afterwards. */
export function useLegacyLoginRedirect(user?: PortalUser) {
  const location = useLocation();
  const [params] = useSearchParams();
  const dialog = params.get("dialog");
  if (user || (dialog !== "login" && dialog !== "signup")) return null;
  const rest = new URLSearchParams(params);
  rest.delete("dialog");
  const goHome = rest.get("go") === "home";
  rest.delete("go");
  const owner = rest.get("as") === "owner";
  rest.delete("as");
  const here = `${location.pathname}${rest.toString() ? `?${rest}` : ""}`;
  return loginPath(goHome ? undefined : here, dialog === "signup", owner);
}
