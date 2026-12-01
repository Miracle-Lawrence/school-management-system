import { z } from "zod";

export const createAssessmentSchema = z.object({
  classId: z.coerce.number().int().positive("Please select a valid class."),

  subjectId: z.coerce.number().int().positive("Please select a valid subject."),

  termId: z.coerce
    .number()
    .int()
    .positive("Please select a valid academic term."),

  title: z
    .string()
    .trim()
    .min(2, "Assessment title must be at least 2 characters.")
    .max(100, "Assessment title is too long."),

  type: z.enum([
    "ASSIGNMENT",
    "TEST",
    "CA",
    "EXAM",
    "PROJECT",
    "PRACTICAL",
    "OTHER",
  ]),

  assessmentCategoryId: z
    .union([z.coerce.number().int().positive(), z.null()])
    .optional(),

  maxScore: z.coerce
    .number()
    .positive("Maximum score must be greater than zero."),

  weight: z.coerce
    .number()
    .positive("Assessment weight must be greater than zero."),

  date: z.string().optional().or(z.literal("")),

  description: z
    .string()
    .trim()
    .max(500, "Description is too long.")
    .optional()
    .or(z.literal("")),
});

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;

export const updateAssessmentSchema = createAssessmentSchema;

export type UpdateAssessmentInput = z.infer<typeof updateAssessmentSchema>;
export const bulkCreateAssessmentsSchema = z.object({
  classId: z.coerce
    .number()
    .int()
    .positive("Please select a valid class."),

  subjectIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "Select at least one subject.")
    .max(100, "You can select at most 100 subjects.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "A subject can only be selected once.",
    }),

  termId: z.coerce
    .number()
    .int()
    .positive("Please select a valid academic term."),

  type: z.enum([
    "ASSIGNMENT",
    "TEST",
    "CA",
    "EXAM",
    "PROJECT",
    "PRACTICAL",
    "OTHER",
  ]),

  categories: z
    .array(
      z.object({
        assessmentCategoryId: z.coerce.number().int().positive(),
        title: z
          .string()
          .trim()
          .min(2, "Assessment title must be at least 2 characters.")
          .max(100, "Assessment title is too long."),
        maxScore: z.coerce
          .number()
          .positive("Maximum score must be greater than zero."),
        weight: z.coerce
          .number()
          .positive("Assessment weight must be greater than zero."),
      }),
    )
    .min(1, "Select at least one assessment category.")
    .max(20, "You can select at most 20 assessment categories.")
    .refine(
      (categories) =>
        new Set(categories.map((category) => category.assessmentCategoryId))
          .size === categories.length,
      { message: "An assessment category can only be selected once." },
    ),

  date: z.string().optional().or(z.literal("")),

  description: z
    .string()
    .trim()
    .max(500, "Description is too long.")
    .optional()
    .or(z.literal("")),
});

export type BulkCreateAssessmentsInput = z.infer<
  typeof bulkCreateAssessmentsSchema
>;
