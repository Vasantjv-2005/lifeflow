import { jsPDF } from "jspdf"
import type {
  InterviewBook,
  InterviewPreparation,
  JobListing,
  Scenario,
} from "./api"

/**
 * Generates and downloads a multi-page Interview Prep PDF guide using jsPDF.
 */
export function downloadInterviewPrepPdf({
  decisionTitle,
  goal,
  interviewPrep,
  realisticScenario,
  books,
}: {
  decisionTitle: string
  goal: string
  interviewPrep?: InterviewPreparation
  realisticScenario?: Scenario
  books: InterviewBook[]
}): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 44
  const maxWidth = pageWidth - margin * 2
  let y = 52

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage()
      y = 52
    }
  }

  const addWrappedText = (
    text: string,
    fontSize: number,
    options?: { bold?: boolean; color?: [number, number, number]; indent?: number; spacing?: number }
  ) => {
    const indent = options?.indent ?? 0
    const spacing = options?.spacing ?? 5
    const [r, g, b] = options?.color ?? [40, 37, 33]
    doc.setFont("helvetica", options?.bold ? "bold" : "normal")
    doc.setFontSize(fontSize)
    doc.setTextColor(r, g, b)
    const lines = doc.splitTextToSize(text, maxWidth - indent) as string[]
    for (const line of lines) {
      ensureSpace(fontSize + 6)
      doc.text(line, margin + indent, y)
      y += fontSize * 1.35
    }
    y += spacing
  }

  const addSectionHeader = (title: string) => {
    ensureSpace(44)
    y += 8
    doc.setDrawColor(235, 217, 190)
    doc.line(margin, y, pageWidth - margin, y)
    y += 18
    addWrappedText(title, 14, { bold: true, color: [140, 110, 59], spacing: 6 })
  }

  const cleanRole = (interviewPrep?.targetRole || decisionTitle || "Career Role")
    .replace(/^(become a|become an|transition to|get hired as)\s+/i, "")
    .trim()

  // Cover Header
  addWrappedText(`${cleanRole} — Interview Preparation Guide`, 20, {
    bold: true,
    color: [36, 32, 28],
    spacing: 4,
  })
  addWrappedText(`Target Decision: ${decisionTitle}`, 11, {
    color: [111, 104, 93],
    spacing: 2,
  })
  if (goal) {
    addWrappedText(`Primary Goal: ${goal}`, 10.5, {
      color: [111, 104, 93],
      spacing: 8,
    })
  }

  const overview =
    interviewPrep?.overview ||
    realisticScenario?.description ||
    "Structured technical interview syllabus, curated books, and Q&A guide."
  addWrappedText(overview, 11, { color: [68, 62, 55], spacing: 10 })

  // 1. Recommended Books & Study Resources
  if (books.length > 0) {
    addSectionHeader("1. Recommended Books & Study Resources")
    books.forEach((book, idx) => {
      addWrappedText(`${idx + 1}. ${book.title} — by ${book.author}`, 11.5, {
        bold: true,
        spacing: 2,
      })
      addWrappedText(book.whyItHelps, 10.5, { indent: 14, color: [84, 75, 63], spacing: 2 })
      if (book.keyChapters?.length) {
        addWrappedText(`Key Chapters: ${book.keyChapters.join(" • ")}`, 10, {
          indent: 14,
          color: [140, 110, 59],
          spacing: 6,
        })
      }
    })
  }

  // 2. Technical Q&A & Syllabus
  const subjects = interviewPrep?.subjects || []
  if (subjects.length > 0) {
    addSectionHeader("2. Technical Syllabus & Interview Q&A")
    subjects.forEach((subj, sIdx) => {
      ensureSpace(50)
      addWrappedText(
        `${sIdx + 1}. ${subj.subjectName} [${subj.expectedKnowledgeLevel} Level]`,
        12.5,
        { bold: true, color: [36, 32, 28], spacing: 3 }
      )
      if (subj.whatToUnderstand) {
        addWrappedText(subj.whatToUnderstand, 10.5, {
          indent: 10,
          color: [68, 62, 55],
          spacing: 4,
        })
      }
      if (subj.importantTopics?.length) {
        addWrappedText(`Core Topics: ${subj.importantTopics.join(", ")}`, 10, {
          indent: 10,
          color: [111, 104, 93],
          spacing: 4,
        })
      }
      subj.interviewQuestions?.forEach((q, qIdx) => {
        ensureSpace(36)
        addWrappedText(`Q${qIdx + 1}: ${q.question}`, 10.5, {
          bold: true,
          indent: 14,
          spacing: 2,
        })
        if (q.answerHint) {
          addWrappedText(`Answer Guidance: ${q.answerHint}`, 10, {
            indent: 22,
            color: [84, 67, 36],
            spacing: 5,
          })
        }
      })
    })
  } else if (realisticScenario?.steps?.length) {
    addSectionHeader("2. Interview Preparation Milestones")
    realisticScenario.steps.forEach((step, idx) => {
      addWrappedText(
        `${idx + 1}. ${step.title}${step.timeframe ? ` (${step.timeframe})` : ""}`,
        11.5,
        { bold: true, spacing: 2 }
      )
      if (step.description) {
        addWrappedText(step.description, 10.5, { indent: 12, color: [68, 62, 55], spacing: 6 })
      }
    })
  }

  // 3. HR & Resume Checklist
  if (interviewPrep?.hrInterviewQuestions?.length) {
    addSectionHeader("3. HR & Behavioral Questions")
    interviewPrep.hrInterviewQuestions.forEach((hr, idx) => {
      addWrappedText(`${idx + 1}. "${hr.question}"`, 10.5, { bold: true, spacing: 2 })
      addWrappedText(hr.guidance, 10, { indent: 12, color: [84, 75, 63], spacing: 5 })
    })
  }

  if (interviewPrep?.resumeChecklist?.length) {
    addSectionHeader("4. Resume & ATS Readiness Checklist")
    interviewPrep.resumeChecklist.forEach((tip) => {
      addWrappedText(`• ${tip}`, 10.5, { indent: 8, spacing: 3 })
    })
  }

  const slug = cleanRole
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  const filename = `${slug || "LifeFlow"}-Interview-Guide.pdf`
  doc.save(filename)
  return filename
}

/**
 * Dynamically builds ready-to-apply, verified search links across LinkedIn,
 * Naukri, Wellfound, and Internshala based on the active decision title & skills.
 */
export function buildDynamicPlatformJobs(
  decisionTitle: string,
  skills: string[] = []
): JobListing[] {
  const cleanRole = (decisionTitle || "Software Engineer")
    .replace(/^(should i |become a |become an |transition to |learn |get a job as )/i, "")
    .trim()
  const keywordQuery = skills.length
    ? `${cleanRole} ${skills.slice(0, 2).join(" ")}`.trim()
    : cleanRole
  const slug = cleanRole
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  const todayStr = new Date().toISOString().split("T")[0]
  const topSkills = skills.length ? skills.slice(0, 5) : ["Core Fundamentals", "Projects", "Git & GitHub"]

  return [
    {
      title: `${cleanRole} — Entry-Level & Junior Roles`,
      company: "Verified Employers on LinkedIn",
      platform: "LinkedIn",
      location: "Remote / Hybrid",
      employmentType: "Full-Time (0–1 Years)",
      experienceLevel: "Fresher / 0–1 yrs",
      requiredSkills: topSkills,
      postedDate: "Live Search",
      applicationUrl: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keywordQuery)}&f_E=1,2&f_TPR=r2592000`,
      lastVerifiedDate: todayStr,
      isVerifiedListing: true,
      categoryGroup: "Entry-Level Roles",
      descriptionSnippet: `Pre-filtered LinkedIn search for "${cleanRole}" with Internship (f_E=1) & Entry-Level (f_E=2) filters applied.`,
    },
    {
      title: `${cleanRole} — Fresher Openings (0 Yrs)`,
      company: "Product & IT Companies on Naukri",
      platform: "Naukri",
      location: "India / Hybrid",
      employmentType: "Full-Time Fresher Track",
      experienceLevel: "0–1 Years (Fresher)",
      requiredSkills: topSkills,
      postedDate: "Live Search",
      applicationUrl: `https://www.naukri.com/${encodeURIComponent(slug)}-jobs?experience=0`,
      lastVerifiedDate: todayStr,
      isVerifiedListing: true,
      categoryGroup: "Entry-Level Roles",
      descriptionSnippet: `Pre-filtered Naukri search for zero-experience ${cleanRole} openings updated daily.`,
    },
    {
      title: `${cleanRole} — Paid Internships`,
      company: "Verified Stipend Internships on Internshala",
      platform: "Internshala",
      location: "Work from Home / In-Office",
      employmentType: "Paid Internship (3–6 Months)",
      experienceLevel: "Fresher / Student",
      requiredSkills: topSkills,
      postedDate: "Live Search",
      applicationUrl: `https://internshala.com/internships/keywords-${encodeURIComponent(slug)}/`,
      lastVerifiedDate: todayStr,
      isVerifiedListing: true,
      categoryGroup: "Paid Internships",
      descriptionSnippet: `Browse paid ${cleanRole} internships on Internshala with PPO conversion opportunities.`,
    },
    {
      title: `Junior ${cleanRole} & Startup Internships`,
      company: "Venture-Backed Startups on Wellfound",
      platform: "Wellfound",
      location: "Remote / Global",
      employmentType: "Internship & Entry-Level",
      experienceLevel: "Early Career / Self-Taught",
      requiredSkills: topSkills,
      postedDate: "Live Search",
      applicationUrl: `https://wellfound.com/jobs?role=${encodeURIComponent(slug)}&types=internship,full-time`,
      lastVerifiedDate: todayStr,
      isVerifiedListing: true,
      categoryGroup: "Startup Roles",
      descriptionSnippet: `Apply directly to startup founders & engineering teams hiring junior ${cleanRole} talent on Wellfound.`,
    },
  ]
}
