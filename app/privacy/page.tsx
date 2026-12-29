export default function Privacy() {
  return (
    <>
      <h1>Privacy and safety</h1>
      <div className="card">
        <p><strong>Chats are not end-to-end encrypted.</strong> Circle&apos;s admin can read chats, posts (including Circle-only and locked Time Capsules) and replies to handle abuse, reports and support.</p>
        <p>Each time the admin opens a chat, it is recorded in an admin log.</p>
        <p>The admin can remove content, block an account or delete it.</p>
        <p>We store your email, profile, posts and messages. Photos and videos are stored with Cloudinary.</p>
        <p>To ask a question or have your account deleted, write to Support.</p>
      </div>
    </>
  );
}
