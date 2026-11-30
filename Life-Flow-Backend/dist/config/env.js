"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveOAuthCallbackUrl = exports.getPrimaryClientUrl = exports.getAllowedClientOrigins = exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
// Load environment variables before validation
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    PORT: zod_1.z
        .string()
        .default("5000")
        .transform((val) => {
        const parsed = parseInt(val, 10);
        return isNaN(parsed) ? 5000 : parsed;
    }),
    NODE_ENV: zod_1.z
        .enum(["development", "production", "test"])
        .default("development"),
    MONGODB_URI: zod_1.z
        .string()
        .min(1, "MONGODB_URI is required and cannot be empty"),
    JWT_SECRET: zod_1.z
        .string()
        .min(8, "JWT_SECRET must be at least 8 characters long"),
    JWT_EXPIRES_IN: zod_1.z
        .string()
        .default("7d"),
    CLIENT_URL: zod_1.z
        .string()
        .default("http://localhost:3000"),
    AI_API_URL: zod_1.z
        .string()
        .url("AI_API_URL must be a valid URL")
        .optional()
        .default("https://api.openai.com/v1/chat/completions"),
    AI_API_KEY: zod_1.z
        .string()
        .optional()
        .default(""),
    AI_MODEL: zod_1.z
        .string()
        .optional()
        .default("gpt-4o-mini"),
    GOOGLE_CLIENT_ID: zod_1.z
        .string()
        .optional()
        .default(""),
    GOOGLE_CLIENT_SECRET: zod_1.z
        .string()
        .optional()
        .default(""),
    GOOGLE_CALLBACK_URL: zod_1.z
        .string()
        .default("http://localhost:5000/api/auth/google/callback"),
    GITHUB_CLIENT_ID: zod_1.z
        .string()
        .optional()
        .default(""),
    GITHUB_CLIENT_SECRET: zod_1.z
        .string()
        .optional()
        .default(""),
    GITHUB_CALLBACK_URL: zod_1.z
        .string()
        .default("http://localhost:5000/api/auth/github/callback"),
});
const parseEnv = () => {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        console.error("❌ Invalid environment variables:", parsed.error.format());
        // For development fallback or runtime clarity, throw an informative error
        const issues = parsed.error.issues
            .map((issue) => `[${issue.path.join(".")}] ${issue.message}`)
            .join("; ");
        throw new Error(`Environment configuration error: ${issues}`);
    }
    if (parsed.data.NODE_ENV === "production") {
        const rawGoogleCallback = process.env.GOOGLE_CALLBACK_URL?.trim();
        if (!rawGoogleCallback) {
            throw new Error("Environment configuration error: [GOOGLE_CALLBACK_URL] GOOGLE_CALLBACK_URL must be explicitly set in production (e.g. https://lifeflow-1-qzfb.onrender.com/api/auth/google/callback).");
        }
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(rawGoogleCallback)) {
            throw new Error("Environment configuration error: [GOOGLE_CALLBACK_URL] GOOGLE_CALLBACK_URL cannot point to localhost in production.");
        }
    }
    return parsed.data;
};
exports.env = parseEnv();
/**
 * Parses comma-separated CLIENT_URL values into normalized origin strings.
 */
const getAllowedClientOrigins = () => {
    return exports.env.CLIENT_URL.split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean);
};
exports.getAllowedClientOrigins = getAllowedClientOrigins;
/**
 * Returns the primary frontend URL (first entry in CLIENT_URL).
 */
const getPrimaryClientUrl = () => {
    return (0, exports.getAllowedClientOrigins)()[0] || "http://localhost:3000";
};
exports.getPrimaryClientUrl = getPrimaryClientUrl;
const isLocalhostUrl = (url) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url.trim());
/**
 * Resolves the OAuth callback URL for Google or GitHub.
 * Uses explicit non-localhost env configuration when present, otherwise derives
 * the deployed Render URL in production while preserving localhost for local dev.
 */
const resolveOAuthCallbackUrl = (provider, requestOrigin) => {
    const configured = provider === "google" ? exports.env.GOOGLE_CALLBACK_URL : exports.env.GITHUB_CALLBACK_URL;
    const callbackPath = `/api/auth/${provider}/callback`;
    if (configured && !isLocalhostUrl(configured)) {
        return configured.trim();
    }
    const renderExternalUrl = process.env.RENDER_EXTERNAL_URL?.trim().replace(/\/+$/, "");
    const runningOnProduction = exports.env.NODE_ENV === "production" ||
        process.env.RENDER === "true" ||
        Boolean(renderExternalUrl);
    if (requestOrigin && !isLocalhostUrl(requestOrigin)) {
        return `${requestOrigin.replace(/\/+$/, "")}${callbackPath}`;
    }
    if (runningOnProduction) {
        const prodBase = renderExternalUrl || "https://lifeflow-1-qzfb.onrender.com";
        return `${prodBase}${callbackPath}`;
    }
    return configured || `http://localhost:${exports.env.PORT}${callbackPath}`;
};
exports.resolveOAuthCallbackUrl = resolveOAuthCallbackUrl;
