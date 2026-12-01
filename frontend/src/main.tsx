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
        <BrowserRouter>
          <App />
          <SplashDone />
        </BrowserRouter>
      </LanguageProvider>
    </QueryClientProvider>
  </StrictMode>,
);

hideSplashAfterFirstPaint();
