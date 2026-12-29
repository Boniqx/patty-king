import type { Metadata } from "next";
import "@fontsource/anton/latin-400.css";
import "@fontsource/yesteryear/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "./style.css";
import "./details.css";
import "./reservation.css";

export const metadata: Metadata = {
  title: "Patty King — West Texas Burger Joint",
  description:
    "Walk into Patty King, a roadside diner in West Texas. Meet four signature burgers, browse the menu and plan a visit.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
