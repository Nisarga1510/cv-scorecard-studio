import { z } from "zod";

const scoreSchema = z.number().int().min(0).max(100);

export const analysisSchema = z
  .object({
    atsScore: scoreSchema,
    summary: z.string().min(1),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    technicalSkills: z.array(z.string()),
    softSkills: z.array(z.string()),
    missingSkills: z.array(z.string()),
    scoreBreakdown: z.object({
      keywords: scoreSchema,
      structure: scoreSchema,
      impact: scoreSchema,
      readability: scoreSchema,
    }),
    educationAnalysis: z.string().min(1),
    experienceAnalysis: z.string().min(1),
    formattingSuggestions: z.array(z.string()),
    jobMatch: z.object({
      score: scoreSchema,
      matchingSkills: z.array(z.string()),
      missingSkills: z.array(z.string()),
      keywords: z.array(z.string()),
      recommendations: z.array(z.string()),
    }),
    recommendations: z.array(
      z.object({
        category: z.enum(["Summary", "Experience", "Projects", "Keywords", "Formatting"]),
        title: z.string().min(1),
        currentIssue: z.string().min(1),
        rewrite: z.string().min(1),
      }),
    ),
  })
  .strict();

export type ResumeAnalysis = z.infer<typeof analysisSchema>;

export const analysisJsonSchema = {
  type: "object",
  properties: {
    atsScore: { type: "integer", minimum: 0, maximum: 100 },
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    weaknesses: { type: "array", items: { type: "string" } },
    technicalSkills: { type: "array", items: { type: "string" } },
    softSkills: { type: "array", items: { type: "string" } },
    missingSkills: { type: "array", items: { type: "string" } },
    scoreBreakdown: {
      type: "object",
      properties: {
        keywords: { type: "integer", minimum: 0, maximum: 100 },
        structure: { type: "integer", minimum: 0, maximum: 100 },
        impact: { type: "integer", minimum: 0, maximum: 100 },
        readability: { type: "integer", minimum: 0, maximum: 100 },
      },
      required: ["keywords", "structure", "impact", "readability"],
      additionalProperties: false,
    },
    educationAnalysis: { type: "string" },
    experienceAnalysis: { type: "string" },
    formattingSuggestions: { type: "array", items: { type: "string" } },
    jobMatch: {
      type: "object",
      properties: {
        score: { type: "integer", minimum: 0, maximum: 100 },
        matchingSkills: { type: "array", items: { type: "string" } },
        missingSkills: { type: "array", items: { type: "string" } },
        keywords: { type: "array", items: { type: "string" } },
        recommendations: { type: "array", items: { type: "string" } },
      },
      required: ["score", "matchingSkills", "missingSkills", "keywords", "recommendations"],
      additionalProperties: false,
    },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          category: { type: "string", enum: ["Summary", "Experience", "Projects", "Keywords", "Formatting"] },
          title: { type: "string" },
          currentIssue: { type: "string" },
          rewrite: { type: "string" },
        },
        required: ["category", "title", "currentIssue", "rewrite"],
        additionalProperties: false,
      },
    },
  },
  required: [
    "atsScore",
    "summary",
    "strengths",
    "weaknesses",
    "technicalSkills",
    "softSkills",
    "missingSkills",
    "scoreBreakdown",
    "educationAnalysis",
    "experienceAnalysis",
    "formattingSuggestions",
    "jobMatch",
    "recommendations",
  ],
  additionalProperties: false,
} as const;