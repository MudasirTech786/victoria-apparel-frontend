import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Admin Sign In | Victoria Apparel",
  description: "Secure administrator access to the Victoria Apparel workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
