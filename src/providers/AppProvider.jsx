"use client";

import { ConfigProvider, App } from "antd";
import { LoadingProvider } from "@/providers/LoadingProvider";
import { theme } from "@/config/theme";

export default function AppProvider({ children }) {
  return (
    <ConfigProvider theme={theme}>
      <App>
        <LoadingProvider>{children}</LoadingProvider>
      </App>
    </ConfigProvider>
  );
}
