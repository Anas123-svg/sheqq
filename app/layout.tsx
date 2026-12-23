import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import "./controls.css";
import "./overview.css";
import "./inspections.css";
import "./sites.css";
import "./site-detail.css";
import "./inspection-detail.css";
import "./inspection-editor.css";
import "./observations.css";
import "./notices.css";
import "./reports.css";
import "./rams.css";

export const metadata: Metadata = {
  title: "SHEQ | Safety workspace",
  description: "Manage project sites, safety inspections and corrective actions.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
