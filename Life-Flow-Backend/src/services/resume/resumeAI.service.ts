import { env } from "../../config/env";
import { IParsedResumeContent, IProject, ICertification } from "../../models/Resume";
import { ISkillGap, IReadinessAssessment } from "../../models/ResumeAnalysis";
import {
    IProjectedAchievement,
    IFoundationsGuide,
    IRemainingSkillsAndProjects,
    IInterviewMastery,
} from "../../models/ResumeProjection";
import {
    generateFoundationsGuide,
    generateRemainingSkillsAndProjects,
    generateInterviewMastery,
} from "./resumeHorizonGenerators";

export interface AIResumeAnalysisResult {
    strengths: string[];
    existingDemonstratedSkills: string[];
    skillsNeedingImprovement: string[];
    skillGaps: ISkillGap[];
    experienceGaps: string[];
    portfolioRecommendations: string[];
    certificationRecommendations: string[];
    readinessAssessment: IReadinessAssessment;
}

export interface AIRoadmapMilestoneInput {
    phaseNumber: number;
    phaseTitle: string;
    title: string;
    description: string;
    category: "technical" | "soft" | "project" | "certification" | "portfolio" | "interview";
    requiredSkills: string[];
    learningObjectives: string[];
    recommendedResources: Array<{
        title: string;
        url: string;
        type: "course" | "documentation" | "tutorial" | "book" | "lab";
        provider?: string;
        badge?: string;
    }>;
    practicalActivities: string[];
    expectedDeliverable: string;
    estimatedDurationWeeks: number;
    priority: "high" | "medium" | "low";
    dependencies: string[];
    completionCriteria: string;
}

export interface AIRoadmapResult {
    phases: Array<{
        phaseNumber: number;
        title: string;
        description: string;
        durationWeeks: number;
        milestoneCount: number;
    }>;
    milestones: AIRoadmapMilestoneInput[];
}

export interface AIProjectionResult {
    projectedContent: IParsedResumeContent;
    plannedAchievements: IProjectedAchievement[];
    foundationsGuide?: IFoundationsGuide;
    remainingSkillsAndProjects?: IRemainingSkillsAndProjects;
    interviewMastery?: IInterviewMastery;
}

const getAIConfig = () => {
    const apiUrl = env.AI_API_URL?.trim() || "";
    const apiKey = env.AI_API_KEY?.trim() || "";
    const model = env.AI_MODEL?.trim() || "openai/gpt-oss-20b";
    return { apiUrl, apiKey, model };
};

const RESUME_SYSTEM_PROMPT =
    "You are LifeFlow Resume Intelligence. Analyze resumes and generate career-specific development plans. " +
    "CRITICAL TRUST RULE: Never fabricate a user's experience, education, certifications, projects, skills, or achievements. " +
    "Clearly distinguish existing information, user-reported information, planned activities, and future projections. " +
    "STRICT ANTI-HALLUCINATION & DOMAIN ISOLATION RULES: " +
    "1) Judge ONLY based on the uploaded resume provided in context. Never assume the user is a software engineer unless their resume or target role explicitly states so. " +
    "2) Never recommend skills or tools the candidate already demonstrates mastery of on their uploaded resume as a 'High Priority Gap'—acknowledge them under Existing Strengths / existingDemonstratedSkills and focus the roadmap on genuine next-level gaps. " +
    "3) Every concept, tool, sprint deliverable, credential, and capstone MUST strictly match the real-world profession and seniority level of the Target Career Title. " +
    "4) STRICTLY PROHIBIT suggesting software engineering, frontend web development (e.g., Vue.js, React, Angular), Git/GitHub, or cloud infrastructure certifications (e.g., AWS, Azure, GCP) unless the user's Target Career Title is explicitly a technical/engineering/cloud role. " +
    "When information is insufficient, state it as missing or unknown rather than inventing details. Return strictly valid JSON.";

/**
 * Determines whether the target career title is a technical / software / cloud / data engineering role.
 */
export const isTechnicalEngineeringCareer = (targetCareer: string): boolean => {
    const lower = targetCareer.toLowerCase();
    return /\b(software|developer|engineer|engineering|frontend|front-end|backend|back-end|full-stack|fullstack|devops|sre|cloud|aws|azure|gcp|cyber|security|soc|penetration|infosec|data scientist|data engineer|machine learning|ml|ai engineer|mobile|flutter|ios|android|qa|automation|architect|programmer|sysadmin|platform)\b/i.test(
        lower
    );
};

const OFF_DOMAIN_TECH_PATTERN = /\b(vue\.?js|react(?:\.js)?|angular|next\.?js|aws|amazon web services|azure|gcp|google cloud|kubernetes|terraform|docker|git|github|rest api|graphql|spring boot|node\.?js|typescript)\b/i;

/**
 * Uses Groq to refine and parse raw resume text into structured fields.
 */
export const refineResumeWithAI = async (
    rawText: string,
    fallback: IParsedResumeContent
): Promise<IParsedResumeContent> => {
    const { apiUrl, apiKey, model } = getAIConfig();
    if (!apiUrl || !apiKey || rawText.trim().length < 50) return fallback;

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                temperature: 0.1,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: RESUME_SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: `Extract complete, detailed structured resume data from this raw document text without inventing or fabricating any facts.
CRITICAL INSTRUCTIONS:
- Parse the WHOLE resume thoroughly.
- Extract every work experience (company, role title, location, dates, description, and individual bullet achievements).
- Extract every project (name, detailed description, technologies used, link).
- Extract every education entry (institution, degree, field of study, start and end dates).
- Extract all certifications (name, issuer, issue date).
- Extract all skills and technical tools.
- Clean up the professional summary: it must only contain the candidate's professional bio or career summary statement. Remove any raw phone numbers, email headers, raw portfolio URLs, or document symbols (like §, #, |).

Return strictly valid JSON with exact keys:
{
  "personalInfo": { "fullName": "", "email": "", "phone": "", "location": "", "linkedin": "", "github": "", "portfolio": "" },
  "summary": "",
  "education": [{ "institution": "", "degree": "", "fieldOfStudy": "", "startDate": "", "endDate": "", "gpa": "" }],
  "experience": [{ "company": "", "role": "", "location": "", "startDate": "", "endDate": "", "current": false, "description": "", "achievements": [] }],
  "skills": [],
  "technicalTools": [],
  "projects": [{ "name": "", "description": "", "technologies": [], "link": "" }],
  "certifications": [{ "name": "", "issuer": "", "issueDate": "" }]
}

Raw resume document text:
${rawText.slice(0, 30000)}`,
                    },
                ],
            }),
            signal: AbortSignal.timeout(25_000),
        });

        if (!response.ok) return fallback;
        const data = (await response.json()) as any;
        const content = data.choices?.[0]?.message?.content;
        if (!content) return fallback;

        const parsed = JSON.parse(content);
        const cleanSummary = String(parsed.summary || fallback.summary || "")
            .replace(/^[\s§#|•\d+()\-—:]+/, "")
            .replace(/(?:email|phone|portfolio|linkedin|github)\s*[:#|]/gi, "")
            .trim();

        return {
            personalInfo: {
                fullName: parsed.personalInfo?.fullName || fallback.personalInfo.fullName,
                email: parsed.personalInfo?.email || fallback.personalInfo.email,
                phone: parsed.personalInfo?.phone || fallback.personalInfo.phone,
                location: parsed.personalInfo?.location || fallback.personalInfo.location,
                linkedin: parsed.personalInfo?.linkedin || fallback.personalInfo.linkedin,
                github: parsed.personalInfo?.github || fallback.personalInfo.github,
                portfolio: parsed.personalInfo?.portfolio || fallback.personalInfo.portfolio,
            },
            summary: cleanSummary || fallback.summary,
            education: Array.isArray(parsed.education) && parsed.education.length > 0 ? parsed.education : fallback.education,
            experience: Array.isArray(parsed.experience) && parsed.experience.length > 0 ? parsed.experience : fallback.experience,
            skills: Array.isArray(parsed.skills) && parsed.skills.length > 0 ? parsed.skills : fallback.skills,
            technicalTools: Array.isArray(parsed.technicalTools) ? parsed.technicalTools : fallback.technicalTools,
            projects: Array.isArray(parsed.projects) && parsed.projects.length > 0 ? parsed.projects : fallback.projects,
            certifications: Array.isArray(parsed.certifications) ? parsed.certifications : fallback.certifications,
            languages: Array.isArray(parsed.languages) ? parsed.languages : fallback.languages,
            achievements: Array.isArray(parsed.achievements) ? parsed.achievements : fallback.achievements,
        };
    } catch {
        return fallback;
    }
};

/**
 * Analyzes resume gaps against target career.
 */
export const analyzeResumeGapsWithAI = async (
    resume: IParsedResumeContent,
    targetCareer: string,
    targetRoleLevel: string,
    timelineMonths: number,
    weeklyHours: number,
    rawText?: string
): Promise<AIResumeAnalysisResult> => {
    const { apiUrl, apiKey, model } = getAIConfig();
    const fallback = generateDomainAnalysisFallback(resume, targetCareer, targetRoleLevel, timelineMonths);

    if (!apiUrl || !apiKey) return fallback;

    const fullExperienceText =
        resume.experience && resume.experience.length > 0
            ? resume.experience
                  .map(
                      (e) =>
                          `• ${e.role} at ${e.company} (${e.startDate || ""} - ${e.endDate || (e.current ? "Present" : "")})\n  Description: ${e.description || "N/A"}\n  Achievements: ${e.achievements?.join("; ") || "N/A"}`
                  )
                  .join("\n\n")
            : "No formal employment listed";

    const fullProjectsText =
        resume.projects && resume.projects.length > 0
            ? resume.projects
                  .map(
                      (p) =>
                          `• Project: ${p.name}\n  Description: ${p.description || "N/A"}\n  Tech Stack: ${p.technologies?.join(", ") || "N/A"}${p.link ? `\n  Link: ${p.link}` : ""}`
                  )
                  .join("\n\n")
            : "No personal projects listed";

    const fullEducationText =
        resume.education && resume.education.length > 0
            ? resume.education
                  .map(
                      (edu) =>
                          `• ${edu.degree} in ${edu.fieldOfStudy || "General Studies"} — ${edu.institution} (${edu.startDate || ""} - ${edu.endDate || ""})`
                  )
                  .join("\n")
            : "No education listed";

    const fullCertificationsText =
        resume.certifications && resume.certifications.length > 0
            ? resume.certifications
                  .map((c) => `• ${c.name} (Issued by ${c.issuer || "Accredited Provider"})`)
                  .join("\n")
            : "No certifications listed";

    try {
        const isTechRole = isTechnicalEngineeringCareer(targetCareer);
        const domainConstraintInstruction = isTechRole
            ? `STRICT DOMAIN ALIGNMENT: "${targetCareer}" (${targetRoleLevel} level) is a technical role. Keep 100% of skillGaps, experienceGaps, portfolioRecommendations, and certificationRecommendations strictly aligned with "${targetCareer}" at the "${targetRoleLevel}" seniority level. Do NOT suggest unrelated frameworks or cloud certs that do not belong to "${targetCareer}".`
            : `STRICT DOMAIN ALIGNMENT: "${targetCareer}" (${targetRoleLevel} level) is NOT a software engineering or cloud infrastructure role. You MUST STRICTLY PROHIBIT suggesting software engineering, frontend web development (e.g., Vue.js, React, Angular), Git/GitHub, or cloud infrastructure certifications (e.g., AWS, Azure, GCP, Kubernetes). Keep 100% of skillGaps, experienceGaps, portfolioRecommendations, and certificationRecommendations strictly tailored to the exact domain of "${targetCareer}" at the "${targetRoleLevel}" level.`;

        const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                temperature: 0.2,
                max_tokens: 3072,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: RESUME_SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: `Analyze this complete resume comprehensively for target career "${targetCareer}" (${targetRoleLevel} level, ${timelineMonths} months timeline, ${weeklyHours} hrs/week).

CRITICAL INSTRUCTION: Analyze the WHOLE resume comprehensively. Evaluate all their verified skills, tools, full work experience, completed projects, education, and credentials against modern market expectations for a ${targetCareer}.

${domainConstraintInstruction}

Candidate: ${resume.personalInfo?.fullName || "Candidate"}
Professional Summary: ${resume.summary || "N/A"}

Verified Skills & Tools:
${resume.skills.join(", ")}
${resume.technicalTools && resume.technicalTools.length > 0 ? `Tools: ${resume.technicalTools.join(", ")}` : ""}

Full Work Experience History:
${fullExperienceText}

Projects & Portfolio:
${fullProjectsText}

Education & Academic Background:
${fullEducationText}

Certifications & Credentials:
${fullCertificationsText}

${rawText ? `Raw Document Excerpt:\n${rawText.slice(0, 15000)}` : ""}

Generate a deep, holistic gap analysis. Return JSON with:
- strengths: string[] (Specific strengths from their actual experience, projects, tools, or education)
- existingDemonstratedSkills: string[] (Skills they genuinely possess that directly apply to ${targetCareer})
- skillsNeedingImprovement: string[] (Skills they have touched on that need deeper ${targetRoleLevel}-level mastery)
- skillGaps: Array<{ skill: string, category: "technical"|"tool"|"soft"|"domain", priority: "high"|"medium"|"low", reason: string }>
- experienceGaps: string[] (Practical gaps in real-world ${targetCareer} workflows they haven't operated yet)
- portfolioRecommendations: string[] (Exact ${targetCareer} capstone deliverables tailored to elevate their current background)
- certificationRecommendations: string[] (Target credentials strictly suited to ${targetCareer} at ${targetRoleLevel} level)
- readinessAssessment: { score: number (0-100), criteriaExplanation: string, summary: string, recommendedFocusAreas: string[] }`,
                    },
                ],
            }),
            signal: AbortSignal.timeout(25_000),
        });

        if (!response.ok) return fallback;
        const data = (await response.json()) as any;
        const rawContent = data.choices?.[0]?.message?.content;
        if (!rawContent) return fallback;

        const cleanJson = String(rawContent)
            .trim()
            .replace(/```(?:json)?\s*/gi, "")
            .replace(/```/g, "")
            .trim();
        const parsed = JSON.parse(cleanJson);
        const rawGaps = Array.isArray(parsed.skillGaps) ? parsed.skillGaps : fallback.skillGaps;
        let sanitizedGaps = rawGaps.map((g: any) => {
            const rawCat = String(g?.category || (isTechRole ? "technical" : "domain")).toLowerCase();
            const category = ["technical", "tool", "soft", "domain"].includes(rawCat) ? rawCat : "domain";
            const rawPri = String(g?.priority || "high").toLowerCase();
            const priority = ["high", "medium", "low"].includes(rawPri) ? rawPri : "medium";
            return {
                skill: String(g?.skill || "Core Domain Competency"),
                category,
                priority,
                reason: String(g?.reason || ""),
            };
        });

        let portfolioRecs: string[] = Array.isArray(parsed.portfolioRecommendations)
            ? parsed.portfolioRecommendations.map(String)
            : fallback.portfolioRecommendations;
        let certRecs: string[] = Array.isArray(parsed.certificationRecommendations)
            ? parsed.certificationRecommendations.map(String)
            : fallback.certificationRecommendations;

        // Guardrail: strip off-domain software/frontend/cloud items if targetCareer is NOT a technical/engineering role
        if (!isTechRole) {
            const filteredGaps = sanitizedGaps.filter(
                (g: any) => !OFF_DOMAIN_TECH_PATTERN.test(g.skill)
            );
            sanitizedGaps = filteredGaps.length > 0 ? filteredGaps : fallback.skillGaps;

            const filteredPortfolio = portfolioRecs.filter(
                (p) => !OFF_DOMAIN_TECH_PATTERN.test(p)
            );
            portfolioRecs = filteredPortfolio.length > 0 ? filteredPortfolio : fallback.portfolioRecommendations;

            const filteredCerts = certRecs.filter(
                (c) => !OFF_DOMAIN_TECH_PATTERN.test(c)
            );
            certRecs = filteredCerts.length > 0 ? filteredCerts : fallback.certificationRecommendations;
        }

        return {
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : fallback.strengths,
            existingDemonstratedSkills: Array.isArray(parsed.existingDemonstratedSkills) ? parsed.existingDemonstratedSkills.map(String) : fallback.existingDemonstratedSkills,
            skillsNeedingImprovement: Array.isArray(parsed.skillsNeedingImprovement) ? parsed.skillsNeedingImprovement.map(String) : fallback.skillsNeedingImprovement,
            skillGaps: sanitizedGaps,
            experienceGaps: Array.isArray(parsed.experienceGaps) ? parsed.experienceGaps.map(String) : fallback.experienceGaps,
            portfolioRecommendations: portfolioRecs,
            certificationRecommendations: certRecs,
            readinessAssessment: {
                score: typeof parsed.readinessAssessment?.score === "number" ? Math.min(100, Math.max(0, parsed.readinessAssessment.score)) : fallback.readinessAssessment.score,
                criteriaExplanation: String(parsed.readinessAssessment?.criteriaExplanation || fallback.readinessAssessment.criteriaExplanation),
                summary: String(parsed.readinessAssessment?.summary || fallback.readinessAssessment.summary),
                recommendedFocusAreas: Array.isArray(parsed.readinessAssessment?.recommendedFocusAreas) ? parsed.readinessAssessment.recommendedFocusAreas.map(String) : fallback.readinessAssessment.recommendedFocusAreas,
            },
        };
    } catch {
        return fallback;
    }
};

/**
 * Generates personalized multi-phase roadmap for target career.
 */
export const generateRoadmapWithAI = async (
    resume: IParsedResumeContent,
    analysis: AIResumeAnalysisResult,
    targetCareer: string,
    timelineMonths: number,
    weeklyHours: number,
    rawText?: string
): Promise<AIRoadmapResult> => {
    const { apiUrl, apiKey, model } = getAIConfig();
    const fallback = generateDomainRoadmapFallback(targetCareer, timelineMonths, analysis);

    if (!apiUrl || !apiKey) return fallback;

    const experienceSummary = resume.experience && resume.experience.length > 0
        ? resume.experience.map((e) => `${e.role} at ${e.company} (${e.description || ""})`).join("; ")
        : "No previous formal role";

    const projectsSummary = resume.projects && resume.projects.length > 0
        ? resume.projects.map((p) => `${p.name} (${p.technologies?.join(", ") || ""})`).join("; ")
        : "No personal projects";

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                temperature: 0.25,
                max_tokens: 3500,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: RESUME_SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: `Generate a personalized ${timelineMonths}-month development roadmap for target role "${targetCareer}" (${weeklyHours} hrs/week).
Judge ONLY based on the uploaded resume provided in context. Never assume the user is a software engineer unless their resume or target role explicitly states so.
Never recommend skills or tools the candidate already demonstrates mastery of on their uploaded resume as a High Priority Gap—acknowledge their existing strengths and focus milestones on genuine next-level gaps.
Every phase, milestone, deliverable, tool, and resource MUST strictly match the real-world profession of "${targetCareer}".

Candidate Context:
- Current verified skills & tools: ${[...resume.skills, ...(resume.technicalTools || [])].join(", ") || "None listed"}
- Prior Experience: ${experienceSummary}
- Completed Projects / Deliverables: ${projectsSummary}
- Identified Gaps: ${analysis.skillGaps.map((g) => g.skill).join(", ")}
- Recommended Capstones: ${analysis.portfolioRecommendations.join("; ")}
- Recommended Credentials: ${analysis.certificationRecommendations.join("; ")}

Organize into 4 chronological phases tailored specifically to "${targetCareer}":
Phase 1: Foundations & Core Standards for ${targetCareer}
Phase 2: Applied Practice & Core Workflows for ${targetCareer}
Phase 3: Portfolio Capstones & Real-World Deliverables
Phase 4: Industry Readiness, Credentials & Interview Mastery

Return JSON with:
- phases: Array<{ phaseNumber, title, description, durationWeeks, milestoneCount }>
- milestones: Array<{ phaseNumber, phaseTitle, title, description, category ("technical"|"soft"|"project"|"certification"|"portfolio"|"interview"), requiredSkills[], learningObjectives[], recommendedResources: Array<{ title, url, type, provider }>, practicalActivities[], expectedDeliverable, estimatedDurationWeeks, priority ("high"|"medium"|"low"), dependencies[], completionCriteria }>`,
                    },
                ],
            }),
            signal: AbortSignal.timeout(25_000),
        });

        if (!response.ok) return fallback;
        const data = (await response.json()) as any;
        const content = data.choices?.[0]?.message?.content;
        if (!content) return fallback;

        const parsed = JSON.parse(content);
        if (Array.isArray(parsed.milestones) && parsed.milestones.length >= 4) {
            const sanitizedMilestones: AIRoadmapMilestoneInput[] = parsed.milestones.map((m: any, idx: number) => {
                const rawCat = String(m?.category || "technical").toLowerCase();
                const category = ["technical", "soft", "project", "certification", "portfolio", "interview"].includes(rawCat)
                    ? (rawCat as any)
                    : "technical";
                const rawPri = String(m?.priority || "medium").toLowerCase();
                const priority = ["high", "medium", "low"].includes(rawPri) ? (rawPri as any) : "medium";
                const duration = parseInt(String(m?.estimatedDurationWeeks), 10);
                const estimatedDurationWeeks = isNaN(duration) || duration <= 0 ? 2 : duration;
                const phaseNum = parseInt(String(m?.phaseNumber), 10) || Math.min(4, Math.floor(idx / 2) + 1);

                const resources = Array.isArray(m?.recommendedResources)
                    ? m.recommendedResources.map((r: any) => {
                          const rawType = String(r?.type || "course").toLowerCase();
                          const type = ["course", "documentation", "tutorial", "book", "lab"].includes(rawType)
                              ? (rawType as any)
                              : "course";
                          return {
                              title: String(r?.title || "Curated Guide"),
                              url: String(r?.url || ""),
                              type,
                              provider: String(r?.provider || ""),
                              badge: String(r?.badge || ""),
                          };
                      })
                    : [];

                return {
                    phaseNumber: phaseNum,
                    phaseTitle: String(m?.phaseTitle || `Phase ${phaseNum}`),
                    title: String(m?.title || "Career Milestone"),
                    description: String(m?.description || "Milestone description"),
                    category,
                    requiredSkills: Array.isArray(m?.requiredSkills) ? m.requiredSkills.map(String) : [],
                    learningObjectives: Array.isArray(m?.learningObjectives) ? m.learningObjectives.map(String) : [],
                    recommendedResources: resources,
                    practicalActivities: Array.isArray(m?.practicalActivities) ? m.practicalActivities.map(String) : [],
                    expectedDeliverable: String(m?.expectedDeliverable || "Milestone deliverable"),
                    estimatedDurationWeeks,
                    priority,
                    dependencies: Array.isArray(m?.dependencies) ? m.dependencies.map(String) : [],
                    completionCriteria: String(m?.completionCriteria || "Complete deliverable successfully"),
                };
            });

            return {
                phases: Array.isArray(parsed.phases) && parsed.phases.length > 0 ? parsed.phases : fallback.phases,
                milestones: sanitizedMilestones,
            };
        }
        return fallback;
    } catch {
        return fallback;
    }
};

export interface AIHorizonGuidesResult {
    foundationsGuide?: IFoundationsGuide;
    remainingSkillsAndProjects?: IRemainingSkillsAndProjects;
    interviewMastery?: IInterviewMastery;
}

/**
 * Generates dynamic, resume-agnostic +3M, +6M, and +12M horizon guides via LLM
 * strictly tailored to the user's uploaded resume and target career.
 */
export const generateHorizonGuidesWithAI = async (
    currentResume: IParsedResumeContent,
    analysis: AIResumeAnalysisResult,
    targetCareer: string,
    targetRoleLevel: string,
    timelineMonths: number,
    weeklyHours: number,
    milestones: AIRoadmapMilestoneInput[]
): Promise<AIHorizonGuidesResult> => {
    const { apiUrl, apiKey, model } = getAIConfig();
    const fallback3M = generateFoundationsGuide(targetCareer, currentResume, milestones);
    const fallback6M = generateRemainingSkillsAndProjects(targetCareer, currentResume, milestones);
    const fallback12M = generateInterviewMastery(targetCareer, currentResume, milestones);

    if (!apiUrl || !apiKey) {
        return {
            foundationsGuide: fallback3M,
            remainingSkillsAndProjects: fallback6M,
            interviewMastery: fallback12M,
        };
    }

    const masteredToolsAndSkills = Array.from(
        new Set([...(currentResume.skills || []), ...(currentResume.technicalTools || [])])
    );

    try {
        const response = await fetch(apiUrl, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model,
                temperature: 0.25,
                max_tokens: 4096,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: RESUME_SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: `Generate 3 horizon guides (+3M Foundations, +6M Remaining Skills & Projects, +12M Interview Mastery) for target career "${targetCareer}" (${targetRoleLevel} level, ${timelineMonths}M horizon, ${weeklyHours} hrs/week).

STRICT RULES:
- Judge ONLY based on the uploaded resume provided below. Never assume the user is a software engineer unless their resume or target role explicitly states so.
- Every concept, tool, sprint deliverable, project/case-study, and interview question MUST strictly match the real-world profession of "${targetCareer}".
- In essentialTooling / toolsAndLanguages, list real software, equipment, frameworks, or standards used in "${targetCareer}" and EXCLUDE tools the candidate already mastered (${masteredToolsAndSkills.join(", ") || "none"}).

Candidate's Verified Skills & Tools: ${masteredToolsAndSkills.join(", ") || "None listed"}
Identified Skill Gaps: ${analysis.skillGaps.map((g) => g.skill).join(", ")}
Recommended Capstones: ${analysis.portfolioRecommendations.join("; ")}
Roadmap Milestones: ${milestones.map((m) => `${m.title}: ${m.expectedDeliverable}`).join("; ")}

Return strictly valid JSON with:
{
  "foundationsGuide": {
    "coreConcepts": ["7 foundational concepts (01-07) specific to ${targetCareer}"],
    "toolsAndLanguages": ["6-7 real tools/software/standards for ${targetCareer} NOT already mastered"],
    "weeklyFocusPlan": [
      { "week": "Weeks 1–2", "focus": "...", "outcome": "..." },
      { "week": "Weeks 3–4", "focus": "...", "outcome": "..." },
      { "week": "Weeks 5–6", "focus": "...", "outcome": "..." },
      { "week": "Weeks 7–8", "focus": "...", "outcome": "..." },
      { "week": "Weeks 9–10", "focus": "...", "outcome": "..." },
      { "week": "Weeks 11–12", "focus": "...", "outcome": "..." }
    ],
    "milestones": [
      { "title": "...", "description": "...", "whyImportant": "...", "learningLinks": [{ "title": "...", "url": "https://...", "type": "course"|"documentation"|"tutorial"|"book" }] }
    ]
  },
  "remainingSkillsAndProjects": {
    "remainingSkills": ["5-7 next-level competencies for ${targetCareer}"],
    "solidProjects": [
      {
        "title": "...",
        "tagline": "...",
        "difficulty": "Production-Ready",
        "technologies": ["tools/methods authentic to ${targetCareer}"],
        "fullStackDocumentation": {
          "architectureOverview": "Domain workflow & structure overview",
          "frontendSpec": "Client/deliverable presentation spec",
          "backendSpec": "Operational process/execution spec",
          "databaseSchema": "Data/metrics/records tracking structure",
          "apiEndpoints": [{ "method": "STEP", "path": "Phase 1", "description": "..." }],
          "deploymentAndDevOps": "Delivery, QA & rollout checklist",
          "stepByStepGuide": ["Step 1: ...", "Step 2: ...", "Step 3: ...", "Step 4: ..."],
          "keyResumeBullets": ["Quantified STAR resume bullet 1", "Quantified STAR resume bullet 2"]
        }
      }
    ]
  },
  "interviewMastery": {
    "targetRoleOverview": "2-3 sentence overview of what hiring managers evaluate for ${targetRoleLevel} ${targetCareer}",
    "technicalQuestions": [
      {
        "category": "Domain Category",
        "question": "Realistic interview question for ${targetCareer}",
        "idealAnswer": "Detailed model answer",
        "keyTalkingPoints": ["Point 1", "Point 2", "Point 3"]
      }
    ],
    "takeHomeChallenges": [
      { "title": "...", "prompt": "...", "evaluationCriteria": ["...", "..."] }
    ],
    "interviewCheatSheet": ["5-6 readiness checks"]
  }
}`,
                    },
                ],
            }),
            signal: AbortSignal.timeout(30_000),
        });

        if (!response.ok) {
            return {
                foundationsGuide: fallback3M,
                remainingSkillsAndProjects: fallback6M,
                interviewMastery: fallback12M,
            };
        }

        const data = (await response.json()) as any;
        const rawContent = data.choices?.[0]?.message?.content;
        if (!rawContent) {
            return {
                foundationsGuide: fallback3M,
                remainingSkillsAndProjects: fallback6M,
                interviewMastery: fallback12M,
            };
        }

        const cleanJson = String(rawContent)
            .trim()
            .replace(/```(?:json)?\s*/gi, "")
            .replace(/```/g, "")
            .trim();
        const parsed = JSON.parse(cleanJson);

        const fg = parsed.foundationsGuide;
        const foundationsGuide: IFoundationsGuide =
            fg && Array.isArray(fg.coreConcepts) && fg.coreConcepts.length > 0
                ? {
                      coreConcepts: fg.coreConcepts.map(String),
                      toolsAndLanguages: Array.isArray(fg.toolsAndLanguages)
                          ? fg.toolsAndLanguages.map(String)
                          : fallback3M.toolsAndLanguages,
                      weeklyFocusPlan:
                          Array.isArray(fg.weeklyFocusPlan) && fg.weeklyFocusPlan.length > 0
                              ? fg.weeklyFocusPlan
                              : fallback3M.weeklyFocusPlan,
                      milestones:
                          Array.isArray(fg.milestones) && fg.milestones.length > 0
                              ? fg.milestones
                              : fallback3M.milestones,
                  }
                : fallback3M;

        const rsq = parsed.remainingSkillsAndProjects;
        const remainingSkillsAndProjects: IRemainingSkillsAndProjects =
            rsq && Array.isArray(rsq.remainingSkills) && rsq.remainingSkills.length > 0
                ? {
                      remainingSkills: rsq.remainingSkills.map(String),
                      solidProjects:
                          Array.isArray(rsq.solidProjects) && rsq.solidProjects.length > 0
                              ? rsq.solidProjects
                              : fallback6M.solidProjects,
                  }
                : fallback6M;

        const im = parsed.interviewMastery;
        const interviewMastery: IInterviewMastery =
            im && Array.isArray(im.technicalQuestions) && im.technicalQuestions.length > 0
                ? {
                      targetRoleOverview: String(im.targetRoleOverview || fallback12M.targetRoleOverview),
                      technicalQuestions: im.technicalQuestions,
                      takeHomeChallenges:
                          Array.isArray(im.takeHomeChallenges) && im.takeHomeChallenges.length > 0
                              ? im.takeHomeChallenges
                              : fallback12M.takeHomeChallenges,
                      interviewCheatSheet:
                          Array.isArray(im.interviewCheatSheet) && im.interviewCheatSheet.length > 0
                              ? im.interviewCheatSheet.map(String)
                              : fallback12M.interviewCheatSheet,
                  }
                : fallback12M;

        return { foundationsGuide, remainingSkillsAndProjects, interviewMastery };
    } catch {
        return {
            foundationsGuide: fallback3M,
            remainingSkillsAndProjects: fallback6M,
            interviewMastery: fallback12M,
        };
    }
};

/**
 * Builds projected future resume (3m, 6m, 12m) by combining current verified data
 * with planned roadmap deliverables and tagging them strictly as planned.
 */
export const projectFutureResume = (
    currentResume: IParsedResumeContent,
    targetCareer: string,
    timelineMonths: number,
    milestones: AIRoadmapMilestoneInput[],
    aiHorizons?: AIHorizonGuidesResult
): AIProjectionResult => {
    const plannedAchievements: IProjectedAchievement[] = [];

    // Filter milestones belonging to this timeline window
    const targetWeeks = timelineMonths * 4.3;
    let accumulatedWeeks = 0;
    const applicableMilestones = milestones.filter((m) => {
        accumulatedWeeks += m.estimatedDurationWeeks || 2;
        return accumulatedWeeks <= targetWeeks;
    });

    // Planned skills to integrate
    const plannedSkills = new Set<string>();
    applicableMilestones.forEach((m) => {
        m.requiredSkills.forEach((s) => plannedSkills.add(s));
    });

    // Planned projects to integrate
    const plannedProjects: IProject[] = [];
    applicableMilestones
        .filter((m) => m.category === "project" || m.category === "portfolio")
        .slice(0, timelineMonths === 3 ? 1 : timelineMonths === 6 ? 2 : 3)
        .forEach((m) => {
            plannedProjects.push({
                name: `${m.title} (Planned Project)`,
                description: `Planned ${targetCareer} project deliverable: ${m.expectedDeliverable}`,
                technologies: m.requiredSkills,
                isPlanned: true,
                highlights: m.practicalActivities.slice(0, 2),
            });

            plannedAchievements.push({
                title: m.title,
                category: "Project",
                plannedOrAchieved: "planned",
                monthTarget: Math.min(timelineMonths, Math.ceil((m.phaseNumber / 4) * timelineMonths)),
                description: m.expectedDeliverable,
            });
        });

    // Planned certifications to integrate
    const plannedCertifications: ICertification[] = [];
    applicableMilestones
        .filter((m) => m.category === "certification")
        .forEach((m) => {
            plannedCertifications.push({
                name: `${m.title} (Planned)`,
                issuer: "Industry Standard Certification",
                isPlanned: true,
            });

            plannedAchievements.push({
                title: m.title,
                category: "Certification",
                plannedOrAchieved: "planned",
                monthTarget: timelineMonths,
                description: m.description,
            });
        });

    // Ensure all applicable milestones for this horizon are tracked as planned achievements
    applicableMilestones.forEach((m) => {
        const exists = plannedAchievements.some((a) => a.title === m.title);
        if (!exists) {
            plannedAchievements.push({
                title: m.title,
                category: m.category ? m.category.charAt(0).toUpperCase() + m.category.slice(1) : "Technical Skill",
                plannedOrAchieved: "planned",
                monthTarget: Math.min(timelineMonths, Math.max(1, Math.ceil((m.phaseNumber / 4) * timelineMonths))),
                description: m.description,
            });
        }
    });

    const projectedSkills = Array.from(new Set([...currentResume.skills, ...Array.from(plannedSkills)]));
    const projectedTools = Array.from(new Set([...currentResume.technicalTools, ...Array.from(plannedSkills).filter((s) => s.length < 15)]));

    const verifiedSkillsSummary = currentResume.skills.slice(0, 3).join(", ") || "existing domain experience";
    const plannedSkillsSummary = Array.from(plannedSkills).slice(0, 3).join(", ") || targetCareer;

    const projectedContent: IParsedResumeContent = {
        personalInfo: { ...currentResume.personalInfo },
        summary: `Targeted ${targetCareer} building on verified background in ${verifiedSkillsSummary}. Projected with planned proficiency in ${plannedSkillsSummary} and completed ${targetCareer} deliverables. (Projected +${timelineMonths} Months Profile).`,
        education: [...currentResume.education],
        experience: [...currentResume.experience],
        skills: projectedSkills,
        technicalTools: projectedTools,
        projects: [...currentResume.projects, ...plannedProjects],
        certifications: [...currentResume.certifications, ...plannedCertifications],
        languages: currentResume.languages || ["English"],
        achievements: currentResume.achievements || [],
    };

    let foundationsGuide: IFoundationsGuide | undefined;
    let remainingSkillsAndProjects: IRemainingSkillsAndProjects | undefined;
    let interviewMastery: IInterviewMastery | undefined;

    if (timelineMonths === 3) {
        foundationsGuide =
            aiHorizons?.foundationsGuide ||
            generateFoundationsGuide(targetCareer, currentResume, milestones);
    } else if (timelineMonths === 6) {
        remainingSkillsAndProjects =
            aiHorizons?.remainingSkillsAndProjects ||
            generateRemainingSkillsAndProjects(targetCareer, currentResume, milestones);
    } else if (timelineMonths === 12) {
        interviewMastery =
            aiHorizons?.interviewMastery ||
            generateInterviewMastery(targetCareer, currentResume, milestones);
    }

    return {
        projectedContent,
        plannedAchievements,
        foundationsGuide,
        remainingSkillsAndProjects,
        interviewMastery,
    };
};

// ==================== DOMAIN FALLBACK GENERATORS ====================

export const generateDomainAnalysisFallback = (
    resume: IParsedResumeContent,
    targetCareer: string,
    roleLevel: string,
    timelineMonths: number
): AIResumeAnalysisResult => {
    const lowerCareer = targetCareer.toLowerCase();
    const isTechRole = isTechnicalEngineeringCareer(targetCareer);

    let domainSkills: string[] = [
        `${targetCareer} Core Methodology`,
        "Stakeholder Communication",
        "Strategic Planning & KPI Analysis",
        "Domain Case Studies & Execution",
        "Cross-Functional Collaboration",
    ];
    let expGaps: string[] = [
        `End-to-end ownership of ${roleLevel}-level ${targetCareer} initiatives`,
        `Quantified business impact and measurable ${targetCareer} deliverables`,
    ];
    let certRecs: string[] = [`Recognized ${targetCareer} Professional Credential`];
    let portfolioRecs: string[] = [
        `Create 2 comprehensive ${targetCareer} case studies demonstrating end-to-end problem solving and measurable outcomes.`,
        `Assemble a structured portfolio deck showcasing your ${targetCareer} methodology, metrics, and executive summaries.`,
    ];

    if (lowerCareer.includes("cloud") || lowerCareer.includes("devops")) {
        domainSkills = ["Docker", "Kubernetes", "Terraform", "AWS (EC2, S3, IAM, VPC)", "CI/CD", "Linux", "Prometheus"];
        expGaps = ["Multi-environment infrastructure automation", "Kubernetes cluster management"];
        certRecs = ["AWS Certified Solutions Architect", "CKA (Certified Kubernetes Administrator)", "HashiCorp Terraform Associate"];
    } else if (lowerCareer.includes("cyber") || lowerCareer.includes("security")) {
        domainSkills = ["Network Protocols (TCP/IP)", "Wireshark", "Burp Suite", "OWASP Top 10", "SIEM (Splunk)", "Linux Hardening"];
        expGaps = ["Hands-on vulnerability remediation reports", "SOC incident triage simulation"];
        certRecs = ["CompTIA Security+", "eJPT (eLearnSecurity Junior Penetration Tester)", "BTL1"];
    } else if (lowerCareer.includes("java")) {
        domainSkills = ["Core Java 21", "Spring Boot 3", "Spring Security", "Hibernate/JPA", "PostgreSQL", "Kafka", "Docker", "JUnit/Mockito"];
        expGaps = ["Distributed microservices transaction handling", "Virtual Threads concurrency tuning"];
        certRecs = ["Oracle Certified Professional: Java SE 21 Developer", "Spring Professional Certification"];
    } else if (lowerCareer.includes("data analyst")) {
        domainSkills = ["SQL (Joins, Window Functions)", "Excel / Power Query", "Tableau / Power BI", "Data Cleaning & Modeling", "KPI & Funnel Analysis"];
        expGaps = ["Executive-ready BI dashboards tied to business KPIs", "End-to-end exploratory analysis on real datasets"];
        certRecs = ["Google Data Analytics Professional Certificate", "Microsoft Certified: Power BI Data Analyst Associate"];
    } else if (lowerCareer.includes("data") || lowerCareer.includes("ai") || lowerCareer.includes("machine learning")) {
        domainSkills = ["Python (NumPy, Pandas)", "SQL", "Scikit-Learn", "PyTorch", "FastAPI", "RAG with Vector DBs", "Docker"];
        expGaps = ["End-to-end model serving pipeline", "Quantitative evaluation metrics in production"];
        certRecs = ["DeepLearning.AI Machine Learning Specialization", "TensorFlow / PyTorch Applied ML Certificate"];
    } else if (lowerCareer.includes("mobile") || lowerCareer.includes("flutter")) {
        domainSkills = ["Flutter", "Dart", "BLoC/Provider", "REST Integration", "Offline SQLite", "Push Notifications", "App Store Publishing"];
        expGaps = ["Live production apps published on Google Play or Apple App Store", "Native platform channel integration"];
        certRecs = ["Google Associate Android Developer", "Flutter Certified Application Developer"];
    } else if (lowerCareer.includes("design") || lowerCareer.includes("ui") || lowerCareer.includes("ux")) {
        domainSkills = ["Figma (Auto-layout, Components)", "Design Systems", "User Research", "Wireframing", "Clickable Prototypes", "Usability Testing"];
        expGaps = ["Documented case study with before/after user validation data", "Developer design tokens handoff"];
        certRecs = ["Google UX Design Professional Certificate", "Nielsen Norman Group UX Master"];
        portfolioRecs = [
            "Publish 2–3 end-to-end UX case studies detailing user research, wireframes, usability testing, and measurable design outcomes.",
            "Build a documented Figma component library and interactive prototype showcasing accessible design systems.",
        ];
    } else if (lowerCareer.includes("product manager") || lowerCareer.includes("product management")) {
        domainSkills = ["Product Strategy & Roadmapping", "User Discovery & PRDs", "Prioritization Frameworks (RICE, MoSCoW)", "Product Analytics & A/B Testing", "Go-To-Market Alignment"];
        expGaps = ["0-to-1 product specification and cross-functional launch ownership", "Metric-driven feature prioritization backed by user research"];
        certRecs = ["Pragmatic Institute Product Management (PMC)", "Product School / Reforge Product Strategy"];
        portfolioRecs = [
            "Write 2 detailed Product Requirements Documents (PRDs) with user personas, success metrics (North Star & guardrails), and launch plans.",
            "Publish a product teardown and roadmap prioritization case study for a real-world B2B or B2C product.",
        ];
    } else if (lowerCareer.includes("finance") || lowerCareer.includes("financial") || lowerCareer.includes("account")) {
        domainSkills = ["Financial Modeling (DCF, 3-Statement)", "Excel (Pivot Tables, VBA/Power Query)", "Valuation & Variance Analysis", "GAAP / IFRS Principles", "Risk & Portfolio Reporting"];
        expGaps = ["Full 3-statement financial model and sensitivity analysis", "Executive variance reporting and forecasting accuracy"];
        certRecs = ["CFA Level I / CFA Investment Foundations", "FMVA (Financial Modeling & Valuation Analyst)"];
    } else if (lowerCareer.includes("marketing") || lowerCareer.includes("growth") || lowerCareer.includes("brand")) {
        domainSkills = ["Campaign Strategy & Positioning", "SEO / SEM & Paid Acquisition", "Conversion Rate Optimization", "Google Analytics / Attribution", "Lifecycle & Content Marketing"];
        expGaps = ["Full-funnel campaign execution with CAC/ROAS tracking", "Multi-channel growth experimentation"];
        certRecs = ["HubSpot Inbound & Content Marketing Certification", "Google Analytics (GA4) Certification"];
    } else if (isTechRole) {
        domainSkills = ["Git", "REST APIs", "System Design", "Automated Testing", "CI/CD"];
        expGaps = ["Production deployment experience", "Scalable architecture and observability"];
        certRecs = [`${targetCareer} Industry Standard Certification`];
        portfolioRecs = [
            `Build 2 production-grade, deployed capstones demonstrating end-to-end ${targetCareer} workflows.`,
            `Publish clean GitHub repositories with architecture diagrams and live demo links.`,
        ];
    }

    const demonstrated = resume.skills.filter((s) => domainSkills.some((ds) => ds.toLowerCase().includes(s.toLowerCase())));
    const missing = domainSkills.filter((ds) => !resume.skills.some((s) => s.toLowerCase().includes(ds.toLowerCase())));

    const skillGaps: ISkillGap[] = missing.map((s, idx) => ({
        skill: s,
        category: isTechRole ? "technical" : "domain",
        priority: idx < 3 ? "high" : idx < 6 ? "medium" : "low",
        reason: `Essential prerequisite competency for ${roleLevel} ${targetCareer} candidates.`,
    }));

    return {
        strengths: [
            `Demonstrated foundational knowledge in ${resume.skills.slice(0, 3).join(", ") || "core academic concepts"}.`,
            `Documented education and background aligned with structured growth.`,
            `Clear commitment to upskilling toward ${targetCareer}.`,
        ],
        existingDemonstratedSkills: demonstrated.length > 0 ? demonstrated : [resume.skills[0] || "Foundational Problem Solving"],
        skillsNeedingImprovement: demonstrated.slice(0, 2),
        skillGaps,
        experienceGaps: expGaps,
        portfolioRecommendations: portfolioRecs,
        certificationRecommendations: certRecs,
        readinessAssessment: {
            score: Math.min(85, Math.max(35, 40 + demonstrated.length * 8)),
            criteriaExplanation: `Readiness is evaluated across 4 pillars: Verified Core Skills (${demonstrated.length}/${domainSkills.length}), Documented Project Deliverables, Target Career Alignment, and Market Assessment standards.`,
            summary: `Candidate has strong baseline capabilities. Reaching target readiness in ${timelineMonths} months requires executing focused technical milestones and building verifiable proof of work.`,
            recommendedFocusAreas: missing.slice(0, 3),
        },
    };
};

export const generateDomainRoadmapFallback = (
    targetCareer: string,
    timelineMonths: number,
    analysis?: AIResumeAnalysisResult
): AIRoadmapResult => {
    const totalWeeks = timelineMonths * 4;
    const weeksPerPhase = Math.max(2, Math.floor(totalWeeks / 4));
    const gaps = analysis?.skillGaps?.map((g) => g.skill) || [];
    const gap1 = gaps[0] || `${targetCareer} Core Methodology`;
    const gap2 = gaps[1] || `${targetCareer} Applied Tools & Standards`;
    const gap3 = gaps[2] || `${targetCareer} Quality & Reporting`;
    const gap4 = gaps[3] || `${targetCareer} Stakeholder Communication`;
    const capstone1 =
        analysis?.portfolioRecommendations?.[0] ||
        `End-to-end ${targetCareer} Case Study & Deliverable 1`;
    const capstone2 =
        analysis?.portfolioRecommendations?.[1] ||
        `Applied ${targetCareer} Portfolio Project & Impact Audit 2`;
    const targetCert =
        analysis?.certificationRecommendations?.[0] ||
        `${targetCareer} Recognized Professional Credential`;

    return {
        phases: [
            {
                phaseNumber: 1,
                title: `Phase 1: Foundations & Core Standards for ${targetCareer}`,
                description: `Build a solid foundation in ${gap1} and ${gap2} tailored to ${targetCareer}.`,
                durationWeeks: weeksPerPhase,
                milestoneCount: 2,
            },
            {
                phaseNumber: 2,
                title: `Phase 2: Applied ${targetCareer} Workflows`,
                description: `Apply ${gap3} and ${gap4} to realistic ${targetCareer} scenarios.`,
                durationWeeks: weeksPerPhase,
                milestoneCount: 2,
            },
            {
                phaseNumber: 3,
                title: `Phase 3: Portfolio Capstones & Proof of Work`,
                description: `Complete verifiable ${targetCareer} capstones demonstrating measurable outcomes.`,
                durationWeeks: weeksPerPhase,
                milestoneCount: 2,
            },
            {
                phaseNumber: 4,
                title: `Phase 4: Credentials & ${targetCareer} Interview Mastery`,
                description: `Prepare for ${targetCert}, optimize your resume, and practice role-specific interviews.`,
                durationWeeks: weeksPerPhase,
                milestoneCount: 2,
            },
        ],
        milestones: [
            {
                phaseNumber: 1,
                phaseTitle: `Phase 1: Foundations & Core Standards for ${targetCareer}`,
                title: `Master ${gap1}`,
                description: `Develop foundational fluency in ${gap1} and industry standards expected of a ${targetCareer}.`,
                category: "technical",
                requiredSkills: [gap1],
                learningObjectives: [`Explain and apply ${gap1} in day-to-day ${targetCareer} workflows`],
                recommendedResources: [],
                practicalActivities: [`Complete structured exercises and notes covering ${gap1}`],
                expectedDeliverable: `Completed study summary and applied workbook for ${gap1}`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [],
                completionCriteria: `Demonstrate accurate application of ${gap1} on a sample ${targetCareer} brief.`,
            },
            {
                phaseNumber: 1,
                phaseTitle: `Phase 1: Foundations & Core Standards for ${targetCareer}`,
                title: `Hands-On Proficiency in ${gap2}`,
                description: `Practice using ${gap2} on realistic ${targetCareer} tasks.`,
                category: "technical",
                requiredSkills: [gap2],
                learningObjectives: [`Operate ${gap2} confidently for core ${targetCareer} deliverables`],
                recommendedResources: [],
                practicalActivities: [`Execute a guided practical assignment using ${gap2}`],
                expectedDeliverable: `Verified work sample produced with ${gap2}`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [`Master ${gap1}`],
                completionCriteria: `Deliverable meets ${targetCareer} quality benchmarks.`,
            },
            {
                phaseNumber: 2,
                phaseTitle: `Phase 2: Applied ${targetCareer} Workflows`,
                title: `Applied ${gap3} Execution`,
                description: `Integrate ${gap3} into end-to-end ${targetCareer} workflows and evaluate measurable quality.`,
                category: "technical",
                requiredSkills: [gap3],
                learningObjectives: [`Diagnose bottlenecks and improve outcomes using ${gap3}`],
                recommendedResources: [],
                practicalActivities: [`Run a full ${targetCareer} audit or simulation applying ${gap3}`],
                expectedDeliverable: `Documented ${gap3} evaluation report`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [`Hands-On Proficiency in ${gap2}`],
                completionCriteria: `Report documents clear before/after improvements.`,
            },
            {
                phaseNumber: 2,
                phaseTitle: `Phase 2: Applied ${targetCareer} Workflows`,
                title: `Cross-Functional ${gap4} Practice`,
                description: `Strengthen ${gap4} to collaborate effectively with stakeholders as a ${targetCareer}.`,
                category: "soft",
                requiredSkills: [gap4],
                learningObjectives: [`Present ${targetCareer} findings clearly to stakeholders`],
                recommendedResources: [],
                practicalActivities: [`Draft an executive brief or presentation for a ${targetCareer} initiative`],
                expectedDeliverable: `Executive summary & stakeholder deck`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "medium",
                dependencies: [`Applied ${gap3} Execution`],
                completionCriteria: `Presentation clearly communicates problem, methodology, and measurable impact.`,
            },
            {
                phaseNumber: 3,
                phaseTitle: `Phase 3: Portfolio Capstones & Proof of Work`,
                title: `Capstone 1: ${capstone1.slice(0, 75)}`,
                description: capstone1,
                category: "portfolio",
                requiredSkills: [gap1, gap2].filter(Boolean),
                learningObjectives: [`Produce a flagship ${targetCareer} portfolio piece from scratch`],
                recommendedResources: [],
                practicalActivities: [`Execute and document ${capstone1}`],
                expectedDeliverable: `Published ${targetCareer} case study / portfolio deliverable`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [`Cross-Functional ${gap4} Practice`],
                completionCriteria: `Portfolio deliverable is documented with clear scope, process, and results.`,
            },
            {
                phaseNumber: 3,
                phaseTitle: `Phase 3: Portfolio Capstones & Proof of Work`,
                title: `Capstone 2: ${capstone2.slice(0, 75)}`,
                description: capstone2,
                category: "project",
                requiredSkills: [gap3, gap4].filter(Boolean),
                learningObjectives: [`Demonstrate independent ${targetCareer} problem solving at target seniority`],
                recommendedResources: [],
                practicalActivities: [`Execute and document ${capstone2}`],
                expectedDeliverable: `Second verified ${targetCareer} portfolio artifact`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [`Capstone 1: ${capstone1.slice(0, 75)}`],
                completionCriteria: `Deliverable is ready to walk through in interviews.`,
            },
            {
                phaseNumber: 4,
                phaseTitle: `Phase 4: Credentials & ${targetCareer} Interview Mastery`,
                title: `Prepare for ${targetCert}`,
                description: `Complete structured preparation and practice assessments for ${targetCert}.`,
                category: "certification",
                requiredSkills: [targetCert],
                learningObjectives: [`Validate ${targetCareer} readiness against industry credential standards`],
                recommendedResources: [],
                practicalActivities: [`Complete practice exams or coursework for ${targetCert}`],
                expectedDeliverable: `Credential readiness assessment or completed certificate`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "medium",
                dependencies: [`Capstone 2: ${capstone2.slice(0, 75)}`],
                completionCriteria: `Score >80% on practice assessments for ${targetCert}.`,
            },
            {
                phaseNumber: 4,
                phaseTitle: `Phase 4: Credentials & ${targetCareer} Interview Mastery`,
                title: `${targetCareer} Mock Interviews & Resume Alignment`,
                description: `Practice behavioral STAR stories and domain-specific scenario questions for ${targetCareer}.`,
                category: "interview",
                requiredSkills: [`${targetCareer} Interviewing`, "STAR Storytelling"],
                learningObjectives: [`Articulate verified resume achievements and capstone outcomes clearly`],
                recommendedResources: [],
                practicalActivities: [`Conduct 3 timed mock interviews focused on ${targetCareer} scenarios`],
                expectedDeliverable: `Polished ${targetCareer} resume and interview prep notes`,
                estimatedDurationWeeks: Math.ceil(weeksPerPhase / 2),
                priority: "high",
                dependencies: [`Prepare for ${targetCert}`],
                completionCriteria: `Confidently answer core ${targetCareer} scenario and behavioral questions.`,
            },
        ],
    };
};
