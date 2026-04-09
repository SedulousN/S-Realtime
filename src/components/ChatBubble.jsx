import ReactMarkdown from "react-markdown";

function formatTimestamp(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ChatBubble({ message, isUser, timestamp }) {
  const time = formatTimestamp(timestamp);

  return (
    <article className={isUser ? "chat-row chat-row-user" : "chat-row chat-row-assistant"}>
      <div className={isUser ? "chat-bubble bubble-user" : "chat-bubble bubble-assistant"}>
        <div className="message-markdown">
          <ReactMarkdown>{message || ""}</ReactMarkdown>
        </div>
        {time ? <span className="chat-time">{time}</span> : null}
      </div>
    </article>
  );
}