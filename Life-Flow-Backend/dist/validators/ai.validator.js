"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateScenariosRequestSchema = void 0;
const zod_1 = require("zod");
/**
 * Validation schema for incoming AI scenario generation requests.
 */
exports.generateScenariosRequestSchema = zod_1.z.preprocess((raw) => {
    if (typeof raw !== "object" || raw === null)
        return raw;
    const obj = raw;
    return {
        ...obj,
        decisionTitle: obj.decisionTitle ?? obj.decisionUnderConsideration,
        goal: obj.goal ?? obj.primaryGoal,
    };
}, zod_1.z.object({
    decisionId: zod_1.z
        .string()
        .trim()
        .min(1)
        .nullable()
        .optional(),
    decisionTitle: zod_1.z
        .string()
        .trim()
        .min(1, "Decision title is required and cannot be empty")
        .max(200, "Decision title cannot exceed 200 characters"),
    category: zod_1.z
        .string()
        .trim()
        .min(1, "Category is required and cannot be empty")
        .max(100, "Category cannot exceed 100 characters"),
    goal: zod_1.z
        .string()
        .trim()
        .min(1, "Goal is required and cannot be empty")
        .max(1000, "Goal cannot exceed 1000 characters"),
    currentSituation: zod_1.z
        .string()
        .trim()
        .max(2000, "Current situation cannot exceed 2000 characters")
        .optional(),
    timeAvailable: zod_1.z
        .number()
        .min(0, "Time available must be a valid non-negative number")
        .optional(),
    budget: zod_1.z
        .number()
        .min(0, "Budget must be a valid non-negative number")
        .optional(),
    skills: zod_1.z
        .string()
        .trim()
        .max(2000, "Skills cannot exceed 2000 characters")
        .optional(),
    experience: zod_1.z
        .string()
        .trim()
        .max(2000, "Experience cannot exceed 2000 characters")
        .optional(),
    challenges: zod_1.z
        .string()
        .trim()
        .max(2000, "Challenges cannot exceed 2000 characters")
        .optional(),
    additionalContext: zod_1.z
        .string()
        .trim()
        .max(2000, "Additional context cannot exceed 2000 characters")
        .optional(),
}));
