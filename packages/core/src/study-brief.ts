/** Host-pasted brief. Long enough to be a real brief, short enough to send. */
export const STUDY_INSTRUCTION_MIN = 20;
export const STUDY_INSTRUCTION_MAX = 4000;

/**
 * Text the host pastes into ChatGPT or Claude. That model writes the brief;
 * SpeakGround then builds the study pack from the brief the host pastes back.
 */
export function hostStudyBriefPrompt(meetup: {
  title: string;
  topic: string;
  description: string;
}): string {
  const title = meetup.title.trim() || "(no title)";
  const topic = meetup.topic.trim() || "(no topic)";
  const description = meetup.description.trim() || "(no extra notes)";
  return [
    "Write instructions for an English meetup study pack. Do not write the study pack itself.",
    "",
    "The pack is for Korean adults around B1–B2 who will talk in person. Another system will turn your instructions into vocabulary, idioms, discussion questions, and a short quiz on those words and idioms.",
    "",
    "Read the meetup contents below and write a brief that says what the pack must include. Name the situations, ideas, words, and phrases that belong. The same brief also shapes a spoken AI conversation, so include what they should talk about, how they might say it, and any sounds to practice. Stay inside these contents. Do not switch to a different topic.",
    "",
    `Meetup title: ${title}`,
    `Topic: ${topic}`,
    "Contents:",
    description,
    "",
    "Reply with the instructions only, in English, so the host can paste them into the meetup app.",
  ].join("\n");
}
