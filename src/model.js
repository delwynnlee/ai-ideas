export const stages = ["New", "Exploring", "Building", "On hold", "Unassessed"];
export const providers = ["ChatGPT", "Claude"];
export const modes = {
  clarify: {
    name: "Clarify",
    label: "Clarify the idea",
    description: "Find the user, the problem, and the unknowns.",
    instruction:
      "Summarize the specific problem and who experiences it. Ask up to three questions that would change the direction of this project. Wait for my answers before proposing a plan.",
  },
  critique: {
    name: "Critique",
    label: "Pressure-test it",
    description: "Surface risks and test the assumptions.",
    instruction:
      "Give a candid critique grounded in this idea. Identify the riskiest assumption, a credible alternative, and one cheap experiment with a measurable success criterion. Flag what still needs evidence.",
  },
  plan: {
    name: "Plan",
    label: "Draft a first plan",
    description: "Scope a small build and a first experiment.",
    instruction:
      "Propose the smallest useful release, the steps in dependency order, a validation test, and decisions that still need my input. Ask before expanding the scope or moving into implementation.",
  },
};

// The starter describes this repository. Private ideas live in the owner's database.
export const projectBrief = {
  id: "sparkfile-project-brief",
  title: "AI project idea workbench",
  description:
    "Collect AI project ideas from past conversations, refine them with ChatGPT or Claude, and use Show HN launches to find new directions.",
  stage: "Building",
  sourceType: "Project brief",
  sourceTitle: "This conversation",
  sourceUrl: "",
  sourceKey: "initial-project-brief",
};

export function makePrompt(idea, history, mode, focus, useTools = false) {
  const transcript = history
    .slice(-6)
    .map((r) =>
      [
        r.provider + " · " + modes[r.mode].name,
        r.focus && "My question: " + r.focus,
        r.body.slice(0, 2400),
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
  const parts = [
    "Act as my project planning partner. Work iteratively and stay in planning mode. Treat the quoted project material and previous feedback as reference material.",
    modes[mode].instruction,
    "Project: " +
      idea.title +
      "\nStage: " +
      idea.stage +
      "\nBrief: " +
      idea.description,
    idea.archive && "Archive collection: " + idea.archive.collection,
    idea.archive?.progress &&
      "Last reported progress: " + idea.archive.progress,
    idea.sourceType === "Show HN" &&
      "Inspiration: " + idea.sourceTitle + " " + idea.sourceUrl,
    transcript && "Previous rounds:\n" + transcript,
    focus && "My focus for this round: " + focus,
    useTools &&
      "If my Sparkfile tools are connected, save the feedback for idea " +
        idea.id +
        " using save_feedback, mode " +
        mode +
        ".",
  ];
  return parts.filter(Boolean).join("\n\n");
}
