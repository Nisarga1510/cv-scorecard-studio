import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export const MAX_RESUME_FILE_BYTES = 10 * 1024 * 1024;
const MAX_RESUME_CHARACTERS = 30_000;
const MAX_PDF_PAGES = 45;

export type ResumeFileMetadata = Pick<File, "name" | "size" | "type">;

export function validateResumeFile(file: ResumeFileMetadata): string | null {
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension !== "pdf" && extension !== "docx") {
    return "Please choose a PDF or DOCX file.";
  }
  if (file.size <= 0) return "This file is empty. Choose another resume.";
  if (file.size > MAX_RESUME_FILE_BYTES) return "This file is larger than 10 MB. Choose a smaller resume.";

  const allowedTypes = new Set([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ]);
  if (file.type && !allowedTypes.has(file.type)) return "The file contents don't match a PDF or DOCX resume.";
  if (extension === "pdf" && file.type && file.type !== "application/pdf" && file.type !== "application/octet-stream") {
    return "The file contents don't match a PDF resume.";
  }
  if (extension === "docx" && file.type && file.type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document" && file.type !== "application/octet-stream") {
    return "The file contents don't match a DOCX resume.";
  }
  return null;
}

function prepareText(value: string) {
  return value
    .replace(/\u0000/g, " ")
    .replace(/[\t\u00a0 ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_RESUME_CHARACTERS);
}

export async function extractResumeText(file: File): Promise<string> {
  const validationMessage = validateResumeFile(file);
  if (validationMessage) throw new Error(validationMessage);

  const extension = file.name.toLowerCase().split(".").pop();
  let extracted = "";

  if (extension === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    if (pdf.numPages > MAX_PDF_PAGES) {
      pdf.cleanup();
      throw new Error("This resume has more than 45 pages. Choose a shorter document.");
    }
    const pages: string[] = [];
    try {
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
      }
    } finally {
      pdf.cleanup();
    }
    extracted = pages.join("\n");
  } else {
    const module = await import("mammoth/mammoth.browser.js");
    const mammoth = module.default;
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    extracted = result.value;
  }

  const text = prepareText(extracted);
  if (text.length < 60) {
    throw new Error("We couldn't find readable text in this file. Try a text-based PDF or DOCX instead of a scanned image.");
  }
  return text;
}