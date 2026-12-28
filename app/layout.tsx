import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Circle", description: "Share with the circles you choose" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav>
          <Link href="/" className="logo">Circle</Link>
          <div className="links">
            <Link href="/feed">Feed</Link>
            <Link href="/reels">Reels</Link>
            <Link href="/new">Post</Link>
            <Link href="/chat">Chat</Link>
            <Link href="/people">People</Link>
            <Link href="/profile">Profile</Link>
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
