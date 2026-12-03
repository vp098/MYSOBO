import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LayoutDashboard, LogOut, Settings, UserRound } from "lucide-react";
import { useT } from "./i18n";
import type { PortalUser } from "./services/api";

/** Admins have a Settings section; everyone else keeps settings on the Profile page. */
export function settingsPathFor(userHome: string) {
  const home = userHome.replace(/\/$/, "");
  return home.endsWith("/admin") ? `${home}/settings` : `${home}/profile`;
}

/** Avatar button in the top bar: who is signed in, dashboard, profile (photo, name,
 *  language, theme) or admin settings, and log out. On a phone this is the first
 *  place people look for their photo, so the profile is one tap away here. */
export function AccountMenu({ user, onLogout }: { user: PortalUser; onLogout: () => void }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", key); };
  }, [open]);
  const name = user.name || user.email || user.username;
  const settingsPath = settingsPathFor(user.home);
  const isAdmin = settingsPath.endsWith("/settings");
  const avatar = user.avatar ? <img src={user.avatar} alt="" /> : name.charAt(0).toUpperCase();
  return (
    <div className="acctMenu" ref={box}>
      <button type="button" className="acctButton" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="acctAvatar">{avatar}</span>
        <span className="acctName">{name.split(" ")[0]}</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="acctDrop" role="menu">
          <div className="acctWho"><span className="acctAvatar">{avatar}</span><p><b>{name}</b>{user.email && <small>{user.email}</small>}</p></div>
          <Link role="menuitem" to={user.home} onClick={() => setOpen(false)}><LayoutDashboard size={16} />{t("nav.dashboard")}</Link>
          {isAdmin
            ? <Link role="menuitem" to={settingsPath} onClick={() => setOpen(false)}><Settings size={16} />{t("cd.settings")}</Link>
            : <Link role="menuitem" to={settingsPath} onClick={() => setOpen(false)}><UserRound size={16} />{t("od.nav.profile")}</Link>}
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onLogout(); }}><LogOut size={16} />{t("nav.logout")}</button>
        </div>
      )}
    </div>
  );
}
