import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: {
    default: "The Daily Psalmist | Stories Beyond Headlines",
    template: "%s | The Daily Psalmist",
  },
  description:
    "Timely, credible and engaging coverage of Kenya, Africa and the world.",
  applicationName: "The Daily Psalmist",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
