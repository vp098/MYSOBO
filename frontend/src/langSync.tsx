import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiPatch, type PortalUser } from "./services/api";
import { hasSavedLanguage, isLang, useT } from "./i18n";
import { ME_KEY, useMe } from "./session";

/*
 * Keeps the language choice with the account as well as on this device.
 *
 * - A brand-new visitor sees Gujarati (DEFAULT_LANG in i18n.tsx).
 * - A signed-in person whose account already has a language gets that
 *   language on every device, so an existing choice is never overridden.
 * - When a signed-in person changes language, it is saved to their account.
 * - If the account has no language yet but this device has one, the device
 *   choice is saved to the account.
 */
export function LanguageSync() {
  const { lang, setLang } = useT();
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const syncedUser = useRef<string | null>(null);
  const pushed = useRef<string>("");

  // Signing in: adopt the account's language, or save this device's choice to it.
  useEffect(() => {
    if (!me) { syncedUser.current = null; return; }
    if (syncedUser.current === me.id) return;
    syncedUser.current = me.id;
    if (isLang(me.language)) {
      pushed.current = me.language;
      if (me.language !== lang) setLang(me.language);
    } else if (hasSavedLanguage()) {
      pushed.current = lang;
      void apiPatch("/me/preferences/", { language: lang }).catch(() => undefined);
    }
  }, [me, lang, setLang]);

  // Changing language while signed in: remember it on the account.
  useEffect(() => {
    if (!me || syncedUser.current !== me.id || pushed.current === lang || !hasSavedLanguage()) return;
    pushed.current = lang;
    apiPatch("/me/preferences/", { language: lang })
      .then(() => queryClient.setQueryData<PortalUser | null>(ME_KEY, (old) => (old ? { ...old, language: lang } : old)))
      .catch(() => { pushed.current = ""; });
  }, [lang, me, queryClient]);

  return null;
}
