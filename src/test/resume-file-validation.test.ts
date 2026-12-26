import { describe, expect, it } from "vitest";

import { MAX_RESUME_FILE_BYTES, validateResumeFile } from "@/lib/resume-parser";

describe("ResumeIQ file validation", () => {
  it("accepts PDF and DOCX resumes within the 10 MB limit", () => {
    expect(validateResumeFile({ name: "resume.pdf", type: "application/pdf", size: 2_000 })).toBeNull();
    expect(
      validateResumeFile({
        name: "resume.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: MAX_RESUME_FILE_BYTES,
      }),
    ).toBeNull();
  });

  it("rejects unsupported, empty, oversized, and mismatched files", () => {
    expect(validateResumeFile({ name: "resume.doc", type: "application/msword", size: 100 })).toContain("PDF or DOCX");
    expect(validateResumeFile({ name: "resume.pdf", type: "application/pdf", size: 0 })).toContain("empty");
    expect(validateResumeFile({ name: "resume.pdf", type: "application/pdf", size: MAX_RESUME_FILE_BYTES + 1 })).toContain("10 MB");
    expect(validateResumeFile({ name: "resume.pdf", type: "text/plain", size: 100 })).toContain("match");
  });
});