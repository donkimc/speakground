/** One related file on a meetup. Pictures use the photo album instead. */
export const EVENT_FILE_MAX_BYTES = 8 * 1024 * 1024;
export const EVENT_FILE_MAX_COUNT = 5;
export const EVENT_PICTURE_MAX_COUNT = 10;

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};

/** A safe display name and type, or null when the file is not an allowed kind. */
export function eventFileKind(filename: string): { name: string; contentType: string } | null {
  const base = filename.split(/[/\\]/).pop()?.trim() ?? "";
  const name = [...base]
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join("")
    .slice(0, 120);
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext];
  if (!name || !contentType || !name.includes(".")) return null;
  return { name, contentType };
}
