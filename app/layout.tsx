import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import "./controls.css";
import "./overview.css";
import "./inspections.css";

export const metadata: Metadata = {
  title: "SHEQQ | Safety workspace",
  description: "Manage project sites, safety inspections and corrective actions.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
