import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { LanguageProvider } from "./i18n";
import { LanguageSync } from "./langSync";
import { registerServiceWorker } from "./pwa";
import { hideSplash, hideSplashAfterFirstPaint } from "./splash";
import "./styles.css";

const BASE = import.meta.env.BASE_URL;
const BASENAME = BASE.replace(/\/+$/, "");

// Apps installed before 30 Nov 2026 still launch at /mysobo?source=app. The app always opens on /sobo.
if (window.location.pathname === `${BASENAME}/mysobo` && new URLSearchParams(window.location.search).get("source") === "app") {
  window.history.replaceState(null, "", `${BASENAME}/sobo`);
}

// After a deploy, a page opened earlier can ask for a code chunk that no longer exists.
// Reload once to pick up the new build instead of showing a broken screen.
window.addEventListener("vite:preloadError", (event) => {
  const last = Number(sessionStorage.getItem("mysobo-chunk-reload") || 0);
  if (Date.now() - last > 30_000) {
    event.preventDefault();
    sessionStorage.setItem("mysobo-chunk-reload", String(Date.now()));
    window.location.reload();
  }
});

const queryClient = new QueryClient();
registerServiceWorker();

/** Runs once React has committed the first screen: hides the splash even where
    animation frames are delayed (some in-app browsers and background tabs). */
function SplashDone() {
  useEffect(() => { hideSplash(); }, []);
  return null;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <LanguageSync />
        <BrowserRouter basename={BASENAME || undefined}>
          <App />
          <SplashDone />
        </BrowserRouter>
      </LanguageProvider>
    </QueryClientProvider>
  </StrictMode>,
);

hideSplashAfterFirstPaint();
