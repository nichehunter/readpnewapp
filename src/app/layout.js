import { AntdRegistry } from "@ant-design/nextjs-registry";

import AppProvider from "@/providers/AppProvider";
import "bootstrap/dist/css/bootstrap-grid.min.css";
import "@/styles/components/notification.scss";
import "@/styles/digital/dictionaries.scss";
import "@/styles/components/number-input.scss";
import "@/styles/components/form-modal.scss";
import "leaflet/dist/leaflet.css";
import "./globals.scss";

export const metadata = {
  title: "GIS Energy Platform",
  description: "GIS-Based Energy Project Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AntdRegistry>
          <AppProvider>{children}</AppProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
