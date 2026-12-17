import type { Metadata, Viewport } from "next";
import "@fontsource/rubik/400.css";
import "@fontsource/rubik/500.css";
import "@fontsource/rubik/600.css";
import "@fontsource/rubik/700.css";
import "@fontsource/rubik/800.css";
import "@fontsource/bagel-fat-one/400.css";
import "./globals.css";
import { getUser } from "@/lib/auth";
import { ToastProvider } from "@/components/ui/Toast";
import TabBar from "@/components/TabBar";

export const metadata: Metadata = {
  title: "Bulk Board",
  description: "Log your weight. Out-bulk your friends.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e6eeff",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="en">
      <body>
        <ToastProvider>
          <TabBar username={user?.username ?? null} />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
