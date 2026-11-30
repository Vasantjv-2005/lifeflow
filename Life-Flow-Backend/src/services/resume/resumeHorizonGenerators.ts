import { IParsedResumeContent } from "../../models/Resume";
import {
    IFoundationsGuide,
    IRemainingSkillsAndProjects,
    IInterviewMastery,
    ISolidProject,
    ITechnicalQuestion,
    ITakeHomeChallenge,
} from "../../models/ResumeProjection";

export interface IHorizonMilestoneInput {
    title: string;
    description: string;
    requiredSkills?: string[];
    category?: string;
    expectedDeliverable?: string;
    recommendedResources?: Array<{
        title: string;
        url: string;
        type: "course" | "documentation" | "tutorial" | "book" | "lab";
        provider?: string;
    }>;
}

const getMasteredSkillSet = (resume: IParsedResumeContent): Set<string> => {
    return new Set(
        [...(resume.skills || []), ...(resume.technicalTools || [])]
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
    );
};

// ==================== 1. FOUNDATIONS GUIDE GENERATOR (+3 MONTHS) ====================

export const generateFoundationsGuide = (
    targetCareer: string,
    currentResume: IParsedResumeContent,
    milestones: IHorizonMilestoneInput[] = []
): IFoundationsGuide => {
    const mastered = getMasteredSkillSet(currentResume);
    const milestoneSkills = Array.from(
        new Set(
            milestones
                .flatMap((m) => m.requiredSkills || [])
                .map((s) => s.trim())
                .filter((s) => s && !mastered.has(s.toLowerCase()))
        )
    );

    const coreConcepts = [
        `Core Principles & Industry Standards for ${targetCareer}`,
        `Foundational Workflows & Methodologies in ${targetCareer}`,
        `Quality Assurance, Compliance & Best Practices for ${targetCareer}`,
        `Stakeholder Communication & Reporting Standards`,
        `Problem Diagnosis, Metrics & Continuous Improvement`,
        `Applied Tooling & Operational Execution for ${targetCareer}`,
        `Portfolio Documentation & Measurable Outcome Tracking`,
    ];

    const toolsAndLanguages =
        milestoneSkills.length > 0
            ? milestoneSkills.slice(0, 7)
            : [
                  `${targetCareer} Core Toolkit`,
                  `${targetCareer} Documentation Standards`,
                  "Analytics & Reporting Templates",
                  "Project & Workflow Management",
              ];

    const sprintWeeks = [
        "Weeks 1–2",
        "Weeks 3–4",
        "Weeks 5–6",
        "Weeks 7–8",
        "Weeks 9–10",
        "Weeks 11–12",
    ];

    const weeklyFocusPlan = sprintWeeks.map((week, idx) => {
        const ms = milestones[idx];
        return {
            week,
            focus: ms ? ms.title : `Phase ${idx + 1}: ${targetCareer} Core Foundations`,
            outcome: ms
                ? ms.expectedDeliverable || ms.description
                : `Complete a structured, verifiable ${targetCareer} deliverable demonstrating foundational proficiency.`,
        };
    });

    const foundationMilestones = (milestones.slice(0, 3).length > 0
        ? milestones.slice(0, 3)
        : [
              {
                  title: `${targetCareer} Core Methodology & Foundations`,
                  description: `Master the essential concepts, terminology, and foundational workflows required for ${targetCareer}.`,
                  expectedDeliverable: `Verified ${targetCareer} foundation brief`,
                  recommendedResources: [],
              },
          ]
    ).map((m) => ({
        title: m.title,
        description: m.description,
        whyImportant: `Builds the core competency required to progress toward ${targetCareer} deliverables.`,
        learningLinks: (m.recommendedResources || []).map((r) => ({
            title: r.title,
            url: r.url,
            type: r.type,
        })),
    }));

    return {
        coreConcepts,
        toolsAndLanguages,
        weeklyFocusPlan,
        milestones: foundationMilestones,
    };
};

// ==================== 2. REMAINING SKILLS & PROJECTS GENERATOR (+6 MONTHS) ====================

export const generateRemainingSkillsAndProjects = (
    targetCareer: string,
    currentResume: IParsedResumeContent,
    milestones: IHorizonMilestoneInput[] = []
): IRemainingSkillsAndProjects => {
    const mastered = getMasteredSkillSet(currentResume);
    const remainingSkills = Array.from(
        new Set(
            milestones
                .flatMap((m) => m.requiredSkills || [])
                .map((s) => s.trim())
                .filter((s) => s && !mastered.has(s.toLowerCase()))
        )
    );

    const projectMilestones = milestones.filter(
        (m) => m.category === "project" || m.category === "portfolio"
    );
    const sourceProjects =
        projectMilestones.length > 0 ? projectMilestones.slice(0, 2) : milestones.slice(0, 2);

    const solidProjects: ISolidProject[] = sourceProjects.map((m, idx) => {
        const tools = (m.requiredSkills || []).length > 0 ? m.requiredSkills! : [`${targetCareer} Core Methods`];
        return {
            title: m.title || `${targetCareer} Capstone Deliverable ${idx + 1}`,
            tagline: m.description || `Applied ${targetCareer} portfolio deliverable demonstrating measurable impact.`,
            difficulty: "Production-Ready",
            technologies: tools,
            fullStackDocumentation: {
                architectureOverview: `Structured ${targetCareer} workflow for "${m.title}": ${m.description}`,
                frontendSpec: `Clear stakeholder-ready presentation and executive summary of ${m.expectedDeliverable || m.title}.`,
                backendSpec: `Step-by-step operational execution applying ${tools.join(", ")}.`,
                databaseSchema: `Tracked KPIs, baseline metrics, and verification criteria for ${targetCareer}.`,
                apiEndpoints: [
                    { method: "STEP 1", path: "Discovery & Scope", description: `Define goals and constraints for ${m.title}` },
                    { method: "STEP 2", path: "Execution", description: `Produce ${m.expectedDeliverable || "primary deliverable"}` },
                    { method: "STEP 3", path: "Validation", description: `Review outcomes against ${targetCareer} standards` },
                ],
                deploymentAndDevOps: `Document methodology, deliverables, and measurable results for portfolio review.`,
                stepByStepGuide: [
                    `Step 1: Define clear scope and success metrics for ${m.title}.`,
                    `Step 2: Apply ${tools.join(", ")} to build the core deliverable.`,
                    `Step 3: Review quality against real-world ${targetCareer} benchmarks.`,
                    `Step 4: Package findings and quantified outcomes into your portfolio.`,
                ],
                keyResumeBullets: [
                    `Executed ${m.title} for ${targetCareer}, delivering ${m.expectedDeliverable || "verified domain outcomes"}.`,
                    `Applied ${tools.slice(0, 3).join(", ")} to solve real-world ${targetCareer} challenges with measurable results.`,
                ],
            },
        };
    });

    return {
        remainingSkills:
            remainingSkills.length > 0
                ? remainingSkills
                : [`Advanced ${targetCareer} Execution`, `Stakeholder & Outcome Reporting`],
        solidProjects,
    };
};

// ==================== 3. INTERVIEW MASTERY GENERATOR (+12 MONTHS) ====================

export const generateInterviewMastery = (
    targetCareer: string,
    currentResume: IParsedResumeContent,
    milestones: IHorizonMilestoneInput[] = []
): IInterviewMastery => {
    const verifiedHighlights = currentResume.skills.slice(0, 4).join(", ") || "your verified background";
    const targetSkills = Array.from(
        new Set(milestones.flatMap((m) => m.requiredSkills || []))
    ).slice(0, 4);

    const technicalQuestions: ITechnicalQuestion[] = [
        {
            category: `${targetCareer} Core Competency`,
            question: `Walk us through a complex ${targetCareer} challenge you solved or simulated. What methodology did you follow and how did you measure success?`,
            idealAnswer: `Use the STAR method (Situation, Task, Action, Result): clearly state the business or operational goal, explain how you applied ${targetSkills[0] || targetCareer + " best practices"} alongside your background in ${verifiedHighlights}, and conclude with concrete, verifiable metrics.`,
            keyTalkingPoints: [
                "Clear problem framing and constraints",
                "Structured methodology and decision rationale",
                "Quantifiable outcome and lessons learned",
            ],
        },
        {
            category: "Practical Execution & Trade-Offs",
            question: `When resources or timelines are tight in a ${targetCareer} role, how do you prioritize deliverables without compromising quality?`,
            idealAnswer: `Identify the highest-impact deliverables tied to core stakeholder goals, validate assumptions early with small pilot checks, communicate trade-offs transparently, and establish clear quality gates before final sign-off.`,
            keyTalkingPoints: [
                "Impact-vs-effort prioritization",
                "Early risk identification and mitigation",
                "Proactive stakeholder communication",
            ],
        },
        {
            category: "Cross-Functional Collaboration",
            question: `Describe how you translate specialized ${targetCareer} insights into actionable recommendations for non-specialist stakeholders or leadership.`,
            idealAnswer: `Lead with the business/user outcome first, avoid unnecessary jargon, support recommendations with concise evidence or metrics, and propose clear next steps with owners and timelines.`,
            keyTalkingPoints: [
                "Audience-tailored communication",
                "Evidence-backed recommendations",
                "Clear action plan and accountability",
            ],
        },
    ];

    const takeHomeChallenges: ITakeHomeChallenge[] = [
        {
            title: `${targetCareer} Practical Case Study & Action Plan`,
            prompt: `Prepare a concise 1–2 page case study demonstrating how you would approach a core ${targetCareer} problem from discovery through measurable delivery, incorporating ${targetSkills.join(", ") || "industry best practices"}.`,
            evaluationCriteria: [
                `Clear alignment with real-world ${targetCareer} standards`,
                "Structured reasoning, trade-offs, and risk mitigation",
                "Realistic, measurable success metrics",
            ],
        },
    ];

    return {
        targetRoleOverview: `As a career-ready ${targetCareer}, hiring panels evaluate how effectively you combine your verified strengths (${verifiedHighlights}) with ${targetSkills.join(", ") || "core domain execution"} to deliver measurable outcomes.`,
        technicalQuestions,
        takeHomeChallenges,
        interviewCheatSheet: [
            `Prepare 3 STAR stories grounded strictly in your verified experience and completed ${targetCareer} capstones`,
            `Review core ${targetCareer} terminology, workflows, and quality benchmarks`,
            "Prepare thoughtful questions for the hiring manager about team goals and success metrics",
            "Verify every bullet on your resume reflects genuine, completed work",
        ],
    };
};
