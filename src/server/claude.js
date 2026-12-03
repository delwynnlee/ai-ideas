import { Problem } from "./repository.js";

export async function askClaude(prompt, key, model, load = fetch) {
  const response = await load("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(55000),
    headers: {
      "content-type": "application/json",
      "anthropic-version": "2023-06-01",
      "x-api-key": key,
    },
    body: JSON.stringify({
      model: model || "claude-sonnet-4-6",
      max_tokens: 1600,
      system:
        "You are a thoughtful product planning partner. Use the project as context, focus on the requested planning mode, and distinguish assumptions from evidence. Be concise.",
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) {
    if ([401, 403].includes(response.status))
      throw new Problem(
        403,
        "Claude could not use this API key. Check its permissions or continue in Claude.",
      );
    if (response.status === 429)
      throw new Problem(429, "Claude is rate limited. Try again in a moment.");
    throw new Problem(
      502,
      "Claude could not complete this round. Check the account's model access and credits, or continue in Claude.",
    );
  }
  const result = await response.json();
  const answer = result.content
    ?.filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n\n")
    .trim();
  if (!answer)
    throw new Problem(502, "Claude returned no text for this round.");
  return answer;
}
