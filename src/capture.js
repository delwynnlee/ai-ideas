/** A short first line can name an idea. Long prose remains intact in its notes. */
export function splitCapture(text) {
  const content = text.trim();
  const [firstLine, ...rest] = content.split(/\r?\n/);
  if (firstLine.length <= 140 && rest.some((line) => line.trim())) {
    return { title: firstLine.trim(), description: rest.join("\n").trim() };
  }
  const lead = firstLine.split(/(?<=[.!?])\s+/u)[0].trim();
  if (lead.length <= 140) {
    return { title: lead, description: lead === content ? "" : content };
  }
  const prefix = Array.from(lead.slice(0, 120))
    .join("")
    .replace(/\s+\S*$/u, "")
    .trimEnd();
  const title =
    (prefix || Array.from(lead).slice(0, 100).join("")).replace(
      /[\uD800-\uDBFF]$/u,
      "",
    ) + "…";
  return { title, description: content };
}
