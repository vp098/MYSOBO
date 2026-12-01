import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { LanguageProvider } from "./i18n";
import { LanguageSync } from "./langSync";
import { registerServiceWorker } from "./pwa";
import { hideSplashAfterFirstPaint } from "./splash";
import "./styles.css";

const queryClient = new QueryClient();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <LanguageSync />
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </LanguageProvider>
    </QueryClientProvider>
  </StrictMode>,
);

hideSplashAfterFirstPaint();
