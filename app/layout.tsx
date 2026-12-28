import "./globals.css";
import Shell from "@/components/Shell";

export const metadata = { title: "Circle", description: "Share with the circles you choose" };
export const viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" as const };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
