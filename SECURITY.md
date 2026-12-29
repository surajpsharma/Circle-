# Security

Please do not open a public issue for a security problem. Use GitHub's **Security > Report a vulnerability**, or write to Support inside the app.

## How data is protected

- Every table has row level security. The browser only holds the publishable key.
- Circle-only posts and locked Time Capsules are filtered by the database, not the screen.
- Uploads are signed by the server, and each person can write only to their own folder.
- Admin actions are checked in the database. Opening a chat is written to an admin log.

## Known limits

- Chats are not end-to-end encrypted. The admin can read them.
- Media links are unguessable but not private: anyone who is given a link can open the file.
- Signed-in users can query the list of usernames.
