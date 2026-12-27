import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Circle", description: "Share with the circles you choose" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav>
          <Link href="/" className="logo">Circle</Link>
          <Link href="/profile">Profile</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
