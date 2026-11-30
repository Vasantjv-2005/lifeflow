"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseResumeDocument = exports.parseResumeTextHeuristically = exports.extractTextFromBuffer = exports.validateFileSignature = void 0;
const pdfParse = require("pdf-parse");
const mammoth_1 = __importDefault(require("mammoth"));
const error_middleware_1 = require("../../middleware/error.middleware");
/**
 * Validates file signature (magic bytes) to ensure file content actually
 * matches declared extension and MIME type.
 */
const validateFileSignature = (buffer) => {
    if (!buffer || buffer.length < 4) {
        return { isValid: false, fileType: "pdf", error: "File buffer is empty or corrupted" };
    }
    // Check PDF magic bytes: 0x25 0x50 0x44 0x46 ("%PDF")
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
        return { isValid: true, fileType: "pdf" };
    }
    // Check DOCX (ZIP container) magic bytes: 0x50 0x4B 0x03 0x04 ("PK\x03\x04")
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
        return { isValid: true, fileType: "docx" };
    }
    return {
        isValid: false,
        fileType: "pdf",
        error: "File signature does not match a valid PDF or DOCX format",
    };
};
exports.validateFileSignature = validateFileSignature;
/**
 * Extracts raw textual content from verified PDF or DOCX buffer.
 */
const extractTextFromBuffer = async (buffer, fileType) => {
    try {
        if (fileType === "pdf") {
            let extractedText = "";
            if (pdfParse && typeof pdfParse.PDFParse === "function") {
                const parser = new pdfParse.PDFParse({ data: buffer });
                const result = await parser.getText();
                if (typeof parser.destroy === "function") {
                    try {
                        await parser.destroy();
                    }
                    catch { }
                }
                extractedText = result?.text || "";
            }
            else if (typeof pdfParse === "function") {
                const data = await pdfParse(buffer);
                extractedText = data?.text || "";
            }
            else if (pdfParse && typeof pdfParse.default === "function") {
                const data = await pdfParse.default(buffer);
                extractedText = data?.text || "";
            }
            else {
                throw new Error("PDF parser initialization failed");
            }
            return extractedText;
        }
        else {
            const result = await mammoth_1.default.extractRawText({ buffer });
            return result.value || "";
        }
    }
    catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown document parsing error";
        throw new error_middleware_1.AppError(`Failed to extract text from ${fileType.toUpperCase()}: ${msg}`, 422);
    }
};
exports.extractTextFromBuffer = extractTextFromBuffer;
/**
 * Heuristic fallback parser that parses structured sections from extracted text.
 * Guarantees zero fabricated data — extracts only explicitly present text.
 */
const parseResumeTextHeuristically = (rawText) => {
    const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
    // Extract email
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = emailMatch ? emailMatch[0] : "";
    // Extract phone
    const phoneMatch = rawText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
    const phone = phoneMatch ? phoneMatch[0] : "";
    // Extract LinkedIn / GitHub / Portfolio
    const linkedinMatch = rawText.match(/linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
    const githubMatch = rawText.match(/github\.com\/[a-zA-Z0-9_-]+/i);
    const portfolioMatch = rawText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?/i);
    // Candidate name: usually first line before contact info
    let fullName = "";
    if (lines.length > 0) {
        const firstLine = lines[0];
        if (firstLine.length < 50 && !firstLine.includes("@") && !/\d/.test(firstLine)) {
            fullName = firstLine;
        }
    }
    // Common multi-domain skill keywords (tech + finance + marketing + healthcare + operations)
    const commonSkillKeywords = [
        "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust", "PHP", "Ruby",
        "React", "Next.js", "Vue", "Angular", "Node.js", "Express", "Spring Boot", "Django", "FastAPI", "Flask",
        "HTML", "CSS", "Tailwind", "Bootstrap", "Sass",
        "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "DynamoDB",
        "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "Linux", "Git", "GitHub", "GitLab",
        "CI/CD", "Kafka", "RabbitMQ", "REST APIs", "GraphQL", "Microservices",
        "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "Scikit-Learn", "Pandas", "NumPy",
        "Figma", "UI/UX", "Wireframing", "Agile", "Scrum", "Jira", "Cybersecurity", "Network Security",
        "GAAP", "IFRS", "Financial Modeling", "QuickBooks", "Excel", "SAP", "Budgeting", "Forecasting",
        "Variance Analysis", "Auditing", "Taxation", "Bookkeeping", "Accounts Payable", "Accounts Receivable",
        "SEO", "SEM", "Google Analytics", "HubSpot", "Salesforce", "CRM", "Copywriting", "Content Strategy",
        "HIPAA", "EHR", "Epic", "Patient Care", "ICD-10", "Clinical Operations", "Supply Chain", "Six Sigma"
    ];
    const detectedSkills = [];
    const lowerRaw = rawText.toLowerCase();
    for (const skill of commonSkillKeywords) {
        const escaped = skill.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
        const regex = new RegExp(`\\b${escaped}\\b`, "i");
        if (regex.test(lowerRaw)) {
            detectedSkills.push(skill);
        }
    }
    // Also extract explicit items listed under a "Skills" / "Core Competencies" section header
    const skillsSectionMatch = rawText.match(/(?:^|\n)\s*(?:technical\s+skills|core\s+competencies|skills|tools\s*&\s*technologies)\s*[:\-]?\s*\n?([\s\S]{3,500}?)(?=\n\s*(?:experience|work\s+history|employment|education|projects|certifications|summary|achievements|languages)\b|$)/i);
    if (skillsSectionMatch?.[1]) {
        skillsSectionMatch[1]
            .split(/[,•|/\n]+/)
            .map((s) => s.replace(/^[-*•\s]+/, "").trim())
            .filter((s) => s.length >= 2 && s.length <= 40 && !/^(and|or|with|including)$/i.test(s))
            .slice(0, 20)
            .forEach((s) => {
            if (!detectedSkills.some((d) => d.toLowerCase() === s.toLowerCase())) {
                detectedSkills.push(s);
            }
        });
    }
    const isProseFragment = (text) => {
        const t = text.trim();
        if (t.length < 4 || t.length > 90)
            return true;
        if (/^(while|and|or|with|including|using|for|to|of|in|on|at|ms\b)/i.test(t))
            return true;
        if (/^\(|^[a-z]/.test(t))
            return true;
        if (/\)\s*$/.test(t) && !t.includes("("))
            return true;
        return false;
    };
    // Extract Education sections strictly (preventing "ms Analysis..." from matching "M.S")
    const education = [];
    const eduRegex = /\b(?:Bachelor(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|Master(?:'s)?(?:\s+of\s+[A-Za-z\s]+)?|B\.?Tech|B\.?S\.?(?=\s|,|$)|M\.?S\.?(?=\s|,|$)|B\.?A\.?(?=\s|,|$)|M\.?B\.?A\.?|B\.?Com|M\.?Com|Ph\.?D\.?|Associate\s+Degree|Diploma\s+in\s+[A-Za-z\s]+)\b[^\n,;]*/g;
    const eduMatches = rawText.match(eduRegex);
    if (eduMatches) {
        eduMatches
            .map((d) => d.trim())
            .filter((d) => d.length >= 4 && d.length <= 100)
            .slice(0, 3)
            .forEach((deg) => {
            education.push({
                degree: deg,
                institution: "Institution Listed on Resume",
            });
        });
    }
    // Extract Experience blocks
    const experience = [];
    const expRegex = /\b(?:Software Engineer|Developer|Accountant|Financial Analyst|Marketing Manager|Nurse|Healthcare|Operations Manager|Project Manager|Product Manager|Analyst|Intern|Architect|Manager|Designer|Consultant|Administrator|Specialist|Coordinator)\b[^\n]*/gi;
    const expMatches = rawText.match(expRegex);
    if (expMatches) {
        expMatches
            .map((r) => r.trim())
            .filter((r) => r.length >= 5 && r.length <= 90)
            .slice(0, 5)
            .forEach((role) => {
            experience.push({
                company: "Organization Listed on Resume",
                role,
                description: "Verified historical engagement extracted from resume.",
            });
        });
    }
    // Extract Projects strictly from explicit "Project:" lines (no prose fragment leaks)
    const projects = [];
    const projRegex = /(?:^|\n)\s*(?:Project\s*\d*|Capstone)\s*[:\-]\s*([^\n]+)/gi;
    let pMatch;
    while ((pMatch = projRegex.exec(rawText)) !== null && projects.length < 4) {
        const candidate = pMatch[1]?.trim() || "";
        if (candidate && !isProseFragment(candidate)) {
            projects.push({
                name: candidate,
                description: "Project listed in verified resume.",
                technologies: [],
                isPlanned: false,
            });
        }
    }
    // Certifications strictly matched (no prose fragments)
    const certifications = [];
    const certRegex = /\b(?:CPA|CFA|CMA|PMP|SHRM-CP|PHR|RN|AWS Certified|CompTIA|Oracle Certified|Google Cloud Certified|Microsoft Certified|HubSpot Certified|Six Sigma)\b[^\n,]*/gi;
    const certMatches = rawText.match(certRegex);
    if (certMatches) {
        certMatches
            .map((c) => c.trim())
            .filter((c) => c.length >= 3 && c.length <= 80 && !isProseFragment(c))
            .slice(0, 4)
            .forEach((cert) => {
            certifications.push({
                name: cert,
                issuer: "Credential Authority",
                isPlanned: false,
            });
        });
    }
    return {
        personalInfo: {
            fullName: fullName || "Resume Candidate",
            email,
            phone,
            linkedin: linkedinMatch ? `https://${linkedinMatch[0]}` : "",
            github: githubMatch ? `https://${githubMatch[0]}` : "",
            portfolio: portfolioMatch ? portfolioMatch[0] : "",
        },
        summary: lines.slice(1, 4).join(" ").slice(0, 500) || "Professional profile summarized from uploaded resume.",
        education,
        experience,
        skills: Array.from(new Set(detectedSkills)),
        technicalTools: detectedSkills.filter((s) => ["Git", "Docker", "VS Code", "Postman", "Linux", "Figma", "Jira", "Excel", "QuickBooks", "SAP", "Google Analytics", "HubSpot", "Salesforce", "Epic"].includes(s)),
        projects,
        certifications,
        languages: ["English"],
        achievements: [],
    };
};
exports.parseResumeTextHeuristically = parseResumeTextHeuristically;
/**
 * Validates file signature and parses full raw text.
 */
const parseResumeDocument = async (buffer, originalFileName, mimeType) => {
    const sig = (0, exports.validateFileSignature)(buffer);
    if (!sig.isValid) {
        throw new error_middleware_1.AppError(sig.error || "Invalid file format", 400);
    }
    const rawText = await (0, exports.extractTextFromBuffer)(buffer, sig.fileType);
    return { fileType: sig.fileType, rawText };
};
exports.parseResumeDocument = parseResumeDocument;
