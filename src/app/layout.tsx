import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Context Migrator",
  description:
    "Migrate custom instructions, memories, and rule files across ChatGPT, Claude, and Cursor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
