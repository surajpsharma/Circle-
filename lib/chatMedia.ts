import { photo, posterOf } from "./media";

/** Stored as the text of a file message, so chat lists have something to show. */
export const MEDIA_LABEL = { image: "📷 Photo", video: "🎥 Video", audio: "🎤 Voice message" } as const;
export type MediaType = keyof typeof MEDIA_LABEL;

export const REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];
export const EMOJIS = "😀 😂 🤣 😊 😍 🥰 😘 😎 🤩 🥳 😅 😉 🤔 🙄 😴 😢 😭 😡 🤯 😱 👍 👎 👏 🙏 💪 🤝 👌 ✌️ ❤️ 💔 🔥 ✨ 🎉 🎂 🌹 ☕ 🍕 🏏 ✅ 💯".split(" ");

/** Voice notes are recorded in different formats; everyone receives MP3. */
export const asMp3 = (url: string) => url.replace(/\.\w+$/, ".mp3");
export const chatImage = (url: string) => photo(url, 600);
export const chatPoster = (url: string) => posterOf(url, 600);
