import "./globals.css";
import type { Metadata } from "next";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Deadline Conqueror",
  description: "Deadline Conqueror - Mission Control",
  icons: {
    icon: "/logo/Gemini_Generated_Image_f00do5f00do5f00d-removebg-preview.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}


