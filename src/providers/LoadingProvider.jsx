"use client";

import { createContext, useContext, useState, useCallback } from "react";

import GlobalLoading from "@/components/common/GlobalLoading";

const LoadingContext = createContext(null);

export function LoadingProvider({ children }) {
  const [loading, setLoading] = useState(false);

  const [loadingContent, setLoadingContent] = useState({
    title: "Processing Request",
    description: "Please wait while we complete your request.",
  });

  const showLoading = useCallback((options = {}) => {
    setLoadingContent({
      title: options.title || "Processing Request",
      description:
        options.description || "Please wait while we complete your request.",
    });

    setLoading(true);
  }, []);

  const hideLoading = useCallback(() => {
    setLoading(false);
  }, []);

  return (
    <LoadingContext.Provider value={{ showLoading, hideLoading }}>
      {children}

      <GlobalLoading
        loading={loading}
        title={loadingContent.title}
        description={loadingContent.description}
      />
    </LoadingContext.Provider>
  );
}

export function useGlobalLoading() {
  const context = useContext(LoadingContext);

  if (!context) {
    throw new Error("useGlobalLoading must be used within LoadingProvider");
  }

  return context;
}
