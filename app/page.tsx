import Link from "next/link";

export default function Home() {
  return (
    <>
      <h1>Share with your Circles</h1>
      <p>Posts, reels and chat for the people you choose.</p>
      <p><Link href="/signup">Create account</Link> · <Link href="/login">Log in</Link></p>
    </>
  );
}
