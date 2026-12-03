import { unzip, strFromU8 } from "fflate";
const fileLimit = 180 * 1024 * 1024;
const aiTerms =
  /\b(ai|llms?|gpt[-\w]*|chat\s?gpt|claude|artificial intelligence|machine learning|deep learning|generative|language models?|agents?|copilot|embeddings?|rag|voice assistant|computer vision|image generation|neural|transcri(?:be|ption)|fine[- ]tun\w*)\b/i;
const intent =
  /\b(build|create|make|design|automate|prototype|what if|i wish|could we|i want|project|idea|develop|launch|tool|assistant|app|platform|notebook|bot|dashboard|service|system|generator)\b/i;
const command =
  /^(?:please\s+)?(?:fix|debug|explain|summari[sz]e|translate|review this|rewrite|give me (?:a list|ideas))\b/i;
const clean = (text) =>
  String(text || "")
    .replace(/\r/g, "")
    .trim();

function parts(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((p) =>
      typeof p === "string"
        ? p
        : p?.type === "text" || p?.content_type === "text"
          ? p.text || ""
          : "",
    )
    .filter(Boolean)
    .join("\n");
}
function userTurns(c) {
  if (c.mapping) {
    let nodes = Object.values(c.mapping);
    if (c.current_node && c.mapping[c.current_node]) {
      const path = [],
        seen = new Set();
      let id = c.current_node;
      while (id && c.mapping[id] && !seen.has(id)) {
        seen.add(id);
        path.push(c.mapping[id]);
        id = c.mapping[id].parent;
      }
      nodes = path.reverse();
    }
    return nodes
      .map((n) => n?.message)
      .filter((m) => m?.author?.role === "user")
      .map((m) => parts(m.content?.parts));
  }
  return (c.chat_messages || c.messages || [])
    .filter((m) =>
      ["human", "user"].includes(m.sender || m.role || m.author?.role),
    )
    .map((m) => m.text || parts(m.content?.parts || m.content));
}

function titleFrom(text) {
  const first = text
    .split(/\n|(?<=[.!?])\s/)[0]
    .replace(/^(?:[-*•#]+\s*|\d+[.)]\s+)+/, "")
    .replace(/^(?:project\s+idea|idea)\s*[:–-]\s*/i, "")
    .replace(
      /^(?:i(?:'d like| want| am thinking| was thinking) (?:of |to |about )?|(?:let['’]s|can (?:you|we)|could (?:you|we))\s+)?(?:build(?:ing)?|creat(?:e|ing)|mak(?:e|ing)|design(?:ing)?|develop(?:ing)?)\s+(?:(?:an?|the)\s+)?/i,
      "",
    )
    .replace(/[.?!:]+$/, "")
    .trim();
  let s = first || text;
  if (s.length > 100) s = s.slice(0, 97).replace(/\s+\S*$/, "") + "…";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function fingerprint(text) {
  const canonical = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical),
  );
  return (
    "chat-" +
    Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}

export async function extractChats(chats) {
  const found = new Map();
  let chatCount = 0,
    userTurnCount = 0;
  for (const c of chats) {
    if (
      !c ||
      !(
        c.mapping ||
        Array.isArray(c.chat_messages) ||
        Array.isArray(c.messages)
      )
    )
      continue;
    chatCount++;
    const sourceType = c.mapping
      ? "ChatGPT"
      : c.chat_messages
        ? "Claude"
        : "Chat";
    const sourceTitle = clean(c.title || c.name || "Untitled chat").slice(
      0,
      300,
    );
    const turns = userTurns(c).map(clean).filter(Boolean);
    const inContext =
      aiTerms.test(sourceTitle) || turns.some((t) => aiTerms.test(t));
    userTurnCount += turns.length;
    for (const turn of turns) {
      // Separate list items and clearly separated project paragraphs, preserving multiline descriptions.
      const blocks = turn.split(
        /\n(?=\s*(?:[-*•]|\d+[.)])\s+)|\n\s*\n(?=(?:idea\b|(?:i want to |let['’]s )?(?:build|create|make)\b))/i,
      );
      for (const raw of blocks) {
        const text = clean(raw).replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "");
        if (text.length < 14) continue;
        const suggested =
          (aiTerms.test(text) || inContext) &&
          intent.test(text) &&
          !command.test(text);
        const sourceKey = await fingerprint(text);
        if (found.has(sourceKey)) {
          if (suggested) found.get(sourceKey).suggested = true;
          continue;
        }
        found.set(sourceKey, {
          sourceKey,
          title: titleFrom(text),
          description: text.slice(0, 12000),
          sourceTitle,
          sourceType,
          suggested,
        });
      }
    }
  }
  if (!chatCount)
    throw new Error(
      "No ChatGPT or Claude conversations were recognized. Choose conversations.json from your export.",
    );
  return {
    candidates: [...found.values()].sort(
      (a, b) => Number(b.suggested) - Number(a.suggested),
    ),
    chatCount,
    userTurnCount,
  };
}

function decode(text) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      "The file is not valid JSON. Choose a ChatGPT or Claude conversation export.",
    );
  }
  return Array.isArray(data)
    ? data
    : Array.isArray(data?.conversations)
      ? data.conversations
      : [data];
}

export async function readFiles(files) {
  const chats = [];
  for (const file of files) {
    if (file.size > fileLimit)
      throw new Error(
        "This file is over 180 MB. Unzip the archive first and choose individual conversation JSON files.",
      );
    if (/\.zip$/i.test(file.name)) {
      let extracted = 0;
      const entries = await new Promise((resolve, reject) => {
        file.arrayBuffer().then(
          (buffer) =>
            unzip(
              new Uint8Array(buffer),
              {
                filter: (entry) => {
                  if (
                    !/(?:^|\/)conversations(?:[-_]\d+)?\.json$/i.test(
                      entry.name,
                    )
                  )
                    return false;
                  extracted += entry.originalSize;
                  return extracted <= fileLimit;
                },
              },
              (error, result) =>
                error
                  ? reject(
                      new Error(
                        "This ZIP could not be read. Extract it and select conversations.json.",
                      ),
                    )
                  : resolve(result),
            ),
          reject,
        );
      });
      if (extracted > fileLimit)
        throw new Error(
          "The conversation files exceed 180 MB. Import individual JSON parts.",
        );
      if (!Object.keys(entries).length)
        throw new Error("No conversations.json was found in this ZIP.");
      for (const bytes of Object.values(entries))
        chats.push(...decode(strFromU8(bytes)));
    } else chats.push(...decode(await file.text()));
  }
  return extractChats(chats);
}

export function readPasted(text) {
  if (/^\s*[\[{]/.test(text)) return extractChats(decode(text));
  const turns = [];
  let role = "user",
    lines = [];
  const flush = () => {
    if (lines.length) turns.push({ role, content: lines.join("\n") });
    lines = [];
  };
  for (const line of text.split("\n")) {
    const match = line.match(
      /^\s*(user|you|me|human|assistant|chatgpt|claude)\s*:\s*(.*)/i,
    );
    if (match) {
      flush();
      role = /^(?:user|you|me|human)$/i.test(match[1]) ? "user" : "assistant";
      lines.push(match[2]);
    } else lines.push(line);
  }
  flush();
  return extractChats([{ title: "Pasted conversation", messages: turns }]);
}
