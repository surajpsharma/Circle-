import { asMp3, chatImage, chatPoster, MediaType } from "@/lib/chatMedia";

export default function ChatMedia({ url, type }: { url: string; type: MediaType }) {
  if (type === "audio") return <audio className="chat-audio" src={asMp3(url)} controls preload="none" />;
  if (type === "video") return <video className="chat-file" src={url} poster={chatPoster(url)} controls playsInline preload="none" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img className="chat-file" src={chatImage(url)} alt="Photo" />
    </a>
  );
}
