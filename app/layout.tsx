import type { Metadata } from "next";
import "./globals.css";
import "./feedback.css";
import FeedbackProvider from "@/components/feedback/FeedbackProvider";

export const metadata: Metadata = {
  title: "Admin Sign In | Victoria Apparel",
  description: "Secure administrator access to the Victoria Apparel workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body><FeedbackProvider>{children}</FeedbackProvider></body>
    </html>
  );
}
