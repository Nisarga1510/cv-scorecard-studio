import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  CloudUpload,
  FileCheck2,
  FileText,
  Gauge,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  LogIn,
  LogOut,
  Menu,
  Rocket,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Session } from "@supabase/supabase-js";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { analysisSchema, type ResumeAnalysis } from "@/lib/resume-analysis";
import { extractResumeText, validateResumeFile } from "@/lib/resume-parser";
import { analyzeResume } from "@/lib/resume-analysis.functions";
import type { Tables } from "@/integrations/supabase/types";

type SavedAnalysis = Tables<"resume_analyses">;
type ResumeReport = {
  id?: string;
  fileName: string;
  targetRole: string;
  createdAt: string;
  hasJobDescription: boolean;
  analysis: ResumeAnalysis;
};
type WorkspaceTab = "overview" | "history";
type AnalysisStage = "idle" | "reading" | "analyzing";

const MAX_FILE_SIZE_LABEL = "10 MB";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ResumeIQ — AI Resume Intelligence" },
      {
        name: "description",
        content:
          "Make your resume stand out with thoughtful AI feedback, ATS insights, skill analysis, and private report history.",
      },
      { property: "og:title", content: "ResumeIQ — AI Resume Intelligence" },
      {
        property: "og:description",
        content: "Understand your resume and make your next application stronger with AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [showJobDescription, setShowJobDescription] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>("idle");
  const [analysisError, setAnalysisError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [report, setReport] = useState<ResumeReport | null>(null);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("overview");
  const [historyFilter, setHistoryFilter] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analysisMutation = useMutation({ mutationFn: useServerFn(analyzeResume) });

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        setAuthReady(true);
      }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError("We couldn't check your sign-in. Please refresh and try again.");
      setSession(data.session);
      setAuthReady(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setSavedAnalyses([]);
      setHistoryError("");
      setHistoryBusy(false);
      return;
    }
    let active = true;
    setHistoryBusy(true);
    setHistoryError("");
    void supabase
      .from("resume_analyses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setHistoryError("Your history couldn't load. Check your connection and try again.");
        } else {
          setSavedAnalyses(data ?? []);
        }
        setHistoryBusy(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  function openAuth(mode: "signin" | "signup" = "signin") {
    setAuthMode(mode);
    setAuthMessage("");
    setAuthError("");
    setAuthOpen(true);
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    setAuthMessage("");
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setAuthMessage("Check your inbox to confirm your email, then come back to sign in.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setAuthOpen(false);
        setPassword("");
      }
    } catch {
      setAuthError(
        authMode === "signup"
          ? "We couldn't create your account. Check your email and password, then try again."
          : "Those details didn't work. Check your email and password, then try again.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setAuthBusy(true);
    setAuthError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
        ...(provider === "google" ? { extraParams: { prompt: "select_account" } } : {}),
      });
      if (result.error) setAuthError("Sign-in couldn't be completed. Please try again.");
    } catch {
      setAuthError("Sign-in couldn't be completed. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setAuthError("We couldn't sign you out. Please try again.");
    else {
      setReport(null);
      setWorkspaceTab("overview");
    }
  }

  function acceptFile(nextFile: File | undefined) {
    if (!nextFile) return;
    const error = validateResumeFile(nextFile);
    setFileError(error ?? "");
    setFile(error ? null : nextFile);
    setAnalysisError("");
    setSaveNotice("");
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    acceptFile(event.dataTransfer.files.item(0) ?? undefined);
  }

  function handleUploadKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInputRef.current?.click();
    }
  }

  function scrollToAnalyzer() {
    setMobileMenuOpen(false);
    document.getElementById("analyze")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleAnalyze() {
    setAnalysisError("");
    setSaveNotice("");
    if (!file) {
      setFileError("Choose a PDF or DOCX resume before starting your analysis.");
      return;
    }
    const validationMessage = validateResumeFile(file);
    if (validationMessage) {
      setFileError(validationMessage);
      return;
    }
    if (!session) {
      openAuth("signup");
      setAuthMessage("Create a free account to analyze your resume and keep your private report history.");
      return;
    }
    if (targetRole.trim().length > 120) {
      setAnalysisError("Keep the target role under 120 characters.");
      return;
    }
    if (jobDescription.length > 12_000) {
      setAnalysisError("Keep the job description under 12,000 characters.");
      return;
    }

    setAnalysisStage("reading");
    try {
      const resumeText = await extractResumeText(file);
      setAnalysisStage("analyzing");
      const analysis = await analysisMutation.mutateAsync({
        data: {
          resumeText,
          targetRole: targetRole.trim(),
          jobDescription: jobDescription.trim(),
        },
      });
      const nextReport: ResumeReport = {
        fileName: file.name,
        targetRole: targetRole.trim(),
        createdAt: new Date().toISOString(),
        hasJobDescription: Boolean(jobDescription.trim()),
        analysis,
      };
      setReport(nextReport);
      setWorkspaceTab("overview");

      const { data: savedRow, error: saveError } = await supabase
        .from("resume_analyses")
        .insert({
          user_id: session.user.id,
          file_name: file.name,
          target_role: targetRole.trim() || null,
          ats_score: analysis.atsScore,
          job_match_score: jobDescription.trim() ? analysis.jobMatch.score : null,
          summary: analysis.summary,
          analysis,
        })
        .select("*")
        .single();

      if (saveError || !savedRow) {
        setSaveNotice("Your report is ready, but couldn't be added to history. Download the PDF to keep a copy.");
      } else {
        setSavedAnalyses((current) => [savedRow, ...current.filter((item) => item.id !== savedRow.id)]);
        setReport({ ...nextReport, id: savedRow.id, createdAt: savedRow.created_at });
        setSaveNotice("Your analysis is saved in your private history.");
      }
      setFile(null);
      setTargetRole("");
      setJobDescription("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      window.setTimeout(() => {
        document.getElementById("analysis-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setAnalysisError(
        message.includes("sign in")
          ? "Your session expired. Sign in again to continue."
          : message || "We couldn't read this resume. Try another PDF or DOCX file.",
      );
      if (message.includes("session expired") || message.includes("sign in")) openAuth("signin");
    } finally {
      setAnalysisStage("idle");
    }
  }

  async function openSavedAnalysis(item: SavedAnalysis) {
    const parsed = analysisSchema.safeParse(item.analysis);
    if (!parsed.success) {
      setHistoryError("This saved report couldn't be opened. You can still remove it from your history.");
      return;
    }
    setReport({
      id: item.id,
      fileName: item.file_name,
      targetRole: item.target_role ?? "",
      createdAt: item.created_at,
      hasJobDescription: item.job_match_score !== null,
      analysis: parsed.data,
    });
    setWorkspaceTab("overview");
    setHistoryError("");
    window.setTimeout(() => {
      document.getElementById("analysis-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  async function deleteSavedAnalysis(id: string) {
    setHistoryError("");
    const { error } = await supabase.from("resume_analyses").delete().eq("id", id);
    if (error) {
      setHistoryError("This report couldn't be removed. Please try again.");
      return;
    }
    setSavedAnalyses((current) => current.filter((item) => item.id !== id));
    if (report?.id === id) setReport(null);
  }

  async function downloadReport() {
    if (!report || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const document = new jsPDF();
      const margin = 17;
      const pageWidth = document.internal.pageSize.getWidth();
      const pageHeight = document.internal.pageSize.getHeight();
      let y = margin;

      function ensureRoom(height: number) {
        if (y + height > pageHeight - margin) {
          document.addPage();
          y = margin;
        }
      }

      function addSection(title: string, lines: string[]) {
        ensureRoom(16);
        document.setFont("helvetica", "bold");
        document.setFontSize(12);
        document.text(title, margin, y);
        y += 7;
        document.setFont("helvetica", "normal");
        document.setFontSize(10);
        for (const line of lines) {
          const wrappedLines = document.splitTextToSize(`• ${line}`, pageWidth - margin * 2) as string[];
          ensureRoom(wrappedLines.length * 5 + 2);
          document.text(wrappedLines, margin, y);
          y += wrappedLines.length * 5 + 2;
        }
        y += 4;
      }

      document.setFont("helvetica", "bold");
      document.setFontSize(22);
      document.text("ResumeIQ analysis", margin, y);
      y += 10;
      document.setFont("helvetica", "normal");
      document.setFontSize(10);
      document.text(report.fileName, margin, y);
      y += 6;
      document.text(new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(report.createdAt)), margin, y);
      y += 12;
      document.setFont("helvetica", "bold");
      document.setFontSize(15);
      document.text(`ATS score: ${report.analysis.atsScore} / 100`, margin, y);
      if (report.targetRole) document.text(`Target role: ${report.targetRole}`, pageWidth / 2, y);
      y += 11;

      addSection("Executive summary", [report.analysis.summary]);
      addSection("Strengths", report.analysis.strengths);
      addSection("Opportunities to improve", report.analysis.weaknesses);
      addSection("Technical skills", report.analysis.technicalSkills);
      addSection("Soft skills", report.analysis.softSkills);
      if (report.analysis.missingSkills.length) addSection("Relevant missing skills", report.analysis.missingSkills);
      addSection("Education", [report.analysis.educationAnalysis]);
      addSection("Experience and projects", [report.analysis.experienceAnalysis]);
      addSection("Formatting and readability", report.analysis.formattingSuggestions);
      if (report.hasJobDescription) {
        addSection("Job description match", [
          `Compatibility score: ${report.analysis.jobMatch.score} / 100`,
          ...report.analysis.jobMatch.recommendations,
        ]);
      }
      for (const recommendation of report.analysis.recommendations) {
        addSection(recommendation.category, [recommendation.title, recommendation.rewrite]);
      }
      const safeName = report.fileName.replace(/\.[^.]+$/, "").replace(/[^a-z0-9-]+/gi, "-");
      document.save(`ResumeIQ-${safeName || "analysis"}.pdf`);
    } catch {
      setAnalysisError("The report couldn't be downloaded. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  }

  const filteredHistory = savedAnalyses.filter((item) => {
    const query = historyFilter.trim().toLowerCase();
    return !query || item.file_name.toLowerCase().includes(query) || (item.target_role ?? "").toLowerCase().includes(query);
  });
  const historyVisible = workspaceTab === "history";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="page-shell flex h-[76px] items-center justify-between gap-5">
          <a className="brand-lockup" href="#home" aria-label="ResumeIQ home">
            <span className="brand-mark" aria-hidden="true">R</span>
            <span className="brand-name">Resume<span>IQ</span></span>
          </a>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            <a className="nav-link" href="#features">Features</a>
            <a className="nav-link" href="#how-it-works">How it works</a>
            <a className="nav-link" href="#about">About</a>
            {session && (
              <button
                className={`nav-link ${historyVisible ? "nav-link-active" : ""}`}
                type="button"
                onClick={() => {
                  setWorkspaceTab("history");
                  document.getElementById("analysis-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                History
              </button>
            )}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {session ? (
              <>
                <span className="max-w-[170px] truncate text-sm text-muted-foreground" title={session.user.email ?? undefined}>
                  {session.user.email}
                </span>
                <Button className="rounded-full px-4" variant="outline" size="sm" onClick={handleSignOut}>
                  <LogOut aria-hidden="true" /> Sign out
                </Button>
              </>
            ) : (
              <>
                <Button className="rounded-full px-4" variant="ghost" onClick={() => openAuth("signin")}>
                  Log in
                </Button>
                <Button className="rounded-full px-5" onClick={scrollToAnalyzer}>
                  Get started <ArrowRight aria-hidden="true" />
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            {session && <Button aria-label="Sign out" size="icon" variant="ghost" onClick={handleSignOut}><LogOut aria-hidden="true" /></Button>}
            <Button
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
              size="icon"
              variant="outline"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </Button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav aria-label="Mobile navigation" className="mobile-nav md:hidden">
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How it works</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
            {!session && <button className="mobile-nav-link" type="button" onClick={() => { setMobileMenuOpen(false); openAuth("signin"); }}>Log in</button>}
            {session && <button className="mobile-nav-link" type="button" onClick={() => { setWorkspaceTab("history"); setMobileMenuOpen(false); document.getElementById("analysis-results")?.scrollIntoView({ behavior: "smooth" }); }}>My history</button>}
            <Button className="mt-2 w-full rounded-full" onClick={scrollToAnalyzer}>Analyze a resume <ArrowRight aria-hidden="true" /></Button>
          </nav>
        )}
      </header>

      <main>
        <section id="home" className="hero-section">
          <div className="hero-orb hero-orb-one" aria-hidden="true" />
          <div className="hero-orb hero-orb-two" aria-hidden="true" />
          <div className="page-shell hero-grid">
            <div className="hero-copy">
              <div className="eyebrow-pill"><Sparkles size={15} aria-hidden="true" /> YOUR CAREER, WITH CLARITY</div>
              <h1>Make your resume <span>stand out</span> with AI.</h1>
              <p className="hero-description">
                Turn a good resume into a confident next step. Get thoughtful feedback, an ATS score, and a clearer match to the roles you want.
              </p>
              <div className="hero-actions">
                <Button className="h-12 rounded-full px-6 text-[15px]" onClick={scrollToAnalyzer}>
                  Analyze my resume <ArrowRight aria-hidden="true" />
                </Button>
                <a className="hero-secondary-link" href="#how-it-works"><span className="play-mark"><ChevronRight size={14} aria-hidden="true" /></span> See how it works</a>
              </div>
              <div className="hero-assurance">
                <span><ShieldCheck size={16} aria-hidden="true" /> Private report history</span>
                <span><FileCheck2 size={16} aria-hidden="true" /> PDF and DOCX</span>
              </div>
            </div>

            <div className="hero-visual" aria-label="Resume analysis workflow illustration">
              <div className="visual-grid" aria-hidden="true" />
              <div className="floating-label label-top"><span className="label-icon label-icon-purple"><Sparkles size={16} aria-hidden="true" /></span><span><b>AI insight</b><small>Made for your next role</small></span></div>
              <div className="resume-card-visual">
                <div className="resume-card-top"><span className="document-icon"><FileText size={19} aria-hidden="true" /></span><span className="document-type">RESUME REVIEW</span><span className="document-more">•••</span></div>
                <div className="resume-lines" aria-hidden="true"><i className="line line-long" /><i className="line line-medium" /><i className="line line-short" /></div>
                <div className="insight-chip"><span className="insight-dot" /><span>Clear, specific feedback</span><ArrowUpRight size={15} aria-hidden="true" /></div>
                <div className="resume-section-label">YOUR NEXT STEP</div>
                <div className="next-step-card"><span className="next-step-icon"><Target size={17} aria-hidden="true" /></span><span><b>Find your fit</b><small>Compare with any job post</small></span><ChevronRight size={16} aria-hidden="true" /></div>
              </div>
              <div className="floating-label label-bottom"><span className="label-icon label-icon-green"><Check size={17} aria-hidden="true" /></span><span><b>One clear next step</b><small>Not just another score</small></span></div>
              <div className="visual-decoration visual-decoration-a" aria-hidden="true">✳</div>
              <div className="visual-decoration visual-decoration-b" aria-hidden="true">✧</div>
            </div>
          </div>
          <div className="page-shell hero-footnote">
            <span>BUILT FOR THE NEXT APPLICATION</span>
            <div><span>Resume analysis</span><i /> <span>Role matching</span><i /> <span>Actionable feedback</span></div>
          </div>
        </section>

        {session && (
          <section className="page-shell workspace-section" aria-labelledby="workspace-heading">
            <div className="workspace-heading-row">
              <div>
                <div className="section-kicker">YOUR WORKSPACE</div>
                <h2 id="workspace-heading">Welcome back<span className="heading-period">.</span></h2>
                <p className="text-muted-foreground">Your latest insight and saved reports, all in one place.</p>
              </div>
              <div className="workspace-tabs" role="tablist" aria-label="Workspace view">
                <button className={workspaceTab === "overview" ? "workspace-tab active" : "workspace-tab"} type="button" role="tab" aria-selected={workspaceTab === "overview"} onClick={() => setWorkspaceTab("overview")}><Activity size={16} aria-hidden="true" /> Overview</button>
                <button className={workspaceTab === "history" ? "workspace-tab active" : "workspace-tab"} type="button" role="tab" aria-selected={workspaceTab === "history"} onClick={() => setWorkspaceTab("history")}><Clock3 size={16} aria-hidden="true" /> History <span className="tab-count">{savedAnalyses.length}</span></button>
              </div>
            </div>

            {historyVisible ? (
              <div id="analysis-results" className="history-panel">
                <div className="history-panel-heading">
                  <div><h3>Your analysis history</h3><p>Only you can see reports saved to this account.</p></div>
                  <div className="history-search"><SearchCheck size={17} aria-hidden="true" /><Input aria-label="Search analysis history" placeholder="Search files or roles" value={historyFilter} onChange={(event) => setHistoryFilter(event.target.value)} /></div>
                </div>
                {historyError && <p className="inline-error" role="alert">{historyError}</p>}
                {historyBusy ? <div className="history-empty"><LoaderCircle className="animate-spin" aria-hidden="true" /> Loading your private history…</div> : filteredHistory.length ? (
                  <div className="history-list">
                    {filteredHistory.map((item) => (
                      <article className="history-row" key={item.id}>
                        <div className="history-file-icon"><FileText size={19} aria-hidden="true" /></div>
                        <div className="history-file-copy"><strong title={item.file_name}>{item.file_name}</strong><span>{item.target_role || "General resume review"} · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(item.created_at))}</span></div>
                        <div className="history-score"><strong>{item.ats_score}</strong><span>ATS</span></div>
                        {item.job_match_score !== null && <div className="history-match"><strong>{item.job_match_score}%</strong><span>match</span></div>}
                        <Button aria-label={`Open ${item.file_name}`} className="rounded-full" size="sm" variant="outline" onClick={() => void openSavedAnalysis(item)}>Open <ChevronRight aria-hidden="true" /></Button>
                        <Button aria-label={`Delete ${item.file_name}`} className="rounded-full" size="icon" variant="ghost" onClick={() => void deleteSavedAnalysis(item.id)}><Trash2 aria-hidden="true" /></Button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="history-empty"><div className="empty-icon"><Clock3 aria-hidden="true" /></div><h4>{historyFilter ? "No reports match that search" : "Your history starts here"}</h4><p>{historyFilter ? "Try a different file name or role." : "When you analyze a resume, its score and recommendations will appear here."}</p>{!historyFilter && <Button variant="outline" className="mt-3 rounded-full" onClick={scrollToAnalyzer}>Analyze a resume <ArrowRight aria-hidden="true" /></Button>}</div>
                )}
              </div>
            ) : (
              <div id="analysis-results" className="overview-grid">
                <div className="latest-report-card">
                  <div className="report-card-top"><div><span className="report-kicker"><span className="status-dot" /> LATEST ANALYSIS</span><h3>{report?.fileName ?? "Your first report is waiting"}</h3><p>{report ? report.targetRole || "Resume review" : "Upload a resume to get your first personalized review."}</p></div><div className="latest-icon"><FileCheck2 size={22} aria-hidden="true" /></div></div>
                  {report ? (
                    <div className="latest-report-content">
                      <div className="score-summary"><ScoreRing score={report.analysis.atsScore} /><div><strong>ATS readiness</strong><p>{report.analysis.summary}</p></div></div>
                      <div className="latest-strengths"><span><CheckCircle2 size={16} aria-hidden="true" /> {report.analysis.strengths.length} strengths</span><span><Lightbulb size={16} aria-hidden="true" /> {report.analysis.recommendations.length} tailored ideas</span></div>
                      {saveNotice && <p className="save-notice" role="status">{saveNotice}</p>}
                      <div className="flex flex-wrap gap-2 pt-2"><Button size="sm" className="rounded-full" onClick={() => setWorkspaceTab("overview")}>View report <ArrowRight aria-hidden="true" /></Button><Button size="sm" variant="outline" className="rounded-full" onClick={() => void downloadReport()} disabled={pdfBusy}>{pdfBusy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} Download PDF</Button></div>
                    </div>
                  ) : (
                    <div className="empty-report-content"><div className="empty-score-placeholder"><Gauge size={24} aria-hidden="true" /></div><div className="empty-report-copy"><strong>No resume analyzed yet</strong><p>Get a clear baseline, then build on it with practical improvements.</p></div><Button variant="outline" className="rounded-full" onClick={scrollToAnalyzer}>Start an analysis <ArrowRight aria-hidden="true" /></Button></div>
                  )}
                </div>
                <div className="history-snapshot-card">
                  <div className="snapshot-title"><span className="snapshot-icon"><Clock3 size={18} aria-hidden="true" /></span><div><h3>Recent reports</h3><p>Private to your account</p></div><button aria-label="View all analysis history" type="button" className="snapshot-arrow" onClick={() => setWorkspaceTab("history")}><ArrowUpRight size={19} aria-hidden="true" /></button></div>
                  {savedAnalyses.length ? <div className="snapshot-list">{savedAnalyses.slice(0, 3).map((item) => <button className="snapshot-row" key={item.id} type="button" onClick={() => void openSavedAnalysis(item)}><span className="snapshot-file-icon"><FileText size={16} aria-hidden="true" /></span><span className="snapshot-row-copy"><strong>{item.target_role || item.file_name}</strong><small>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(item.created_at))}</small></span><span className="snapshot-score">{item.ats_score}</span><ChevronRight size={15} aria-hidden="true" /></button>)}</div> : <div className="snapshot-empty"><p>Each review you save will be easy to find here.</p><span><LockKeyhole size={15} aria-hidden="true" /> Only you can access your reports</span></div>}
                </div>
              </div>
            )}

            {!historyVisible && report && (
              <ReportDetails report={report} onDownload={() => void downloadReport()} pdfBusy={pdfBusy} />
            )}
          </section>
        )}

        <section id="features" className="page-shell feature-section">
          <div className="section-intro">
            <div className="section-kicker">A SMARTER SECOND LOOK</div>
            <h2>More than a score.<br /><span>A plan to move forward.</span></h2>
            <p>ResumeIQ looks at the details that help your experience read clearly — to both people and hiring software.</p>
          </div>
          <div className="feature-grid">
            <FeatureCard icon={<Gauge aria-hidden="true" />} number="01" title="Know your ATS readiness" text="See how clearly your resume communicates its experience, structure, and role-relevant language." accent="blue" />
            <FeatureCard icon={<SearchCheck aria-hidden="true" />} number="02" title="See your skill signals" text="Understand the technical and people skills already present — and what a target role may still expect." accent="purple" />
            <FeatureCard icon={<Target aria-hidden="true" />} number="03" title="Match the role" text="Paste a job description to uncover overlap, missing keywords, and tailored ways to strengthen your fit." accent="green" />
          </div>
        </section>

        <section id="how-it-works" className="how-section">
          <div className="page-shell how-grid">
            <div className="how-copy">
              <div className="section-kicker">SIMPLE BY DESIGN</div>
              <h2>From upload to<br /><span>your next edit.</span></h2>
              <p>No complicated setup. Just a few clear steps from your current resume to a stronger application.</p>
              <Button className="mt-6 rounded-full px-5" onClick={scrollToAnalyzer}>Start with your resume <ArrowRight aria-hidden="true" /></Button>
            </div>
            <div className="steps-list">
              <StepItem number="01" icon={<CloudUpload aria-hidden="true" />} title="Add your resume" text="Choose a text-based PDF or DOCX. Your file is read in your browser." />
              <StepItem number="02" icon={<Sparkles aria-hidden="true" />} title="Get your AI review" text="See strengths, gaps, role fit, and practical suggestions grounded in your resume." />
              <StepItem number="03" icon={<Rocket aria-hidden="true" />} title="Make your next move" text="Download a report, keep it in your private history, and improve with purpose." />
            </div>
          </div>
        </section>

        <section id="analyze" className="page-shell analyzer-section">
          <div className="analyzer-heading">
            <div className="section-kicker">YOUR NEXT STEP STARTS HERE</div>
            <h2>Let’s look at your resume<span className="heading-period">.</span></h2>
            <p>Choose a resume to get a real, personalized review — no sample scores, just insights from your document.</p>
          </div>
          <div className="analyzer-card">
            <div className="analyzer-card-main">
              <div className="analyzer-step-heading"><span className="step-number">1</span><div><h3>Upload your resume</h3><p>PDF or DOCX · up to {MAX_FILE_SIZE_LABEL}</p></div></div>
              <input
                ref={fileInputRef}
                id="resume-file"
                className="sr-only"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                aria-label="Choose a PDF or DOCX resume"
                onChange={(event) => acceptFile(event.target.files?.item(0) ?? undefined)}
              />
              <div
                className={`drop-zone ${isDragging ? "drop-zone-active" : ""} ${file ? "drop-zone-has-file" : ""}`}
                role="button"
                tabIndex={0}
                aria-label={file ? `Selected file: ${file.name}. Choose another resume` : "Choose or drop a PDF or DOCX resume"}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={handleUploadKey}
                onDragEnter={(event) => { event.preventDefault(); setIsDragging(true); }}
                onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragging(false); }}
                onDrop={handleDrop}
              >
                {file ? (
                  <div className="selected-file-row">
                    <div className="upload-icon upload-icon-success"><FileCheck2 size={21} aria-hidden="true" /></div>
                    <div className="selected-file-copy"><strong>{file.name}</strong><span>{(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to analyze</span></div>
                    <Button className="rounded-full" size="icon" variant="ghost" aria-label="Remove selected file" onClick={(event) => { event.stopPropagation(); setFile(null); setFileError(""); if (fileInputRef.current) fileInputRef.current.value = ""; }}><X aria-hidden="true" /></Button>
                  </div>
                ) : (
                  <>
                    <div className="upload-icon"><CloudUpload size={24} aria-hidden="true" /></div>
                    <strong>Drop your resume here, or <span>browse files</span></strong>
                    <span className="drop-supporting">PDF or DOCX · Max {MAX_FILE_SIZE_LABEL}</span>
                  </>
                )}
              </div>
              {fileError && <p className="inline-error" role="alert">{fileError}</p>}

              <div className="analyzer-step-heading role-step-heading"><span className="step-number">2</span><div><h3>Tell us what you’re aiming for <span className="optional-label">OPTIONAL</span></h3><p>A target title helps us make suggestions more relevant.</p></div></div>
              <Input aria-label="Target role or job title" className="field-input" maxLength={120} placeholder="e.g. Junior product designer" value={targetRole} onChange={(event) => setTargetRole(event.target.value)} />
              <button className="job-description-toggle" type="button" aria-expanded={showJobDescription} onClick={() => setShowJobDescription((visible) => !visible)}>
                <span><span className="toggle-icon"><BriefcaseBusinessIcon /></span> Add a job description for a match score</span><ChevronDown className={showJobDescription ? "rotate-180 transition-transform" : "transition-transform"} size={18} aria-hidden="true" />
              </button>
              {showJobDescription && <div className="job-description-area"><Textarea aria-label="Job description" className="field-textarea" maxLength={12000} placeholder="Paste the job description here…" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} /><span>{jobDescription.length.toLocaleString()} / 12,000 characters</span></div>}
              {analysisError && <p className="inline-error analysis-error" role="alert">{analysisError}</p>}
              <Button className="analyze-button w-full rounded-full" size="lg" disabled={analysisStage !== "idle" || !authReady} onClick={() => void handleAnalyze()}>
                {analysisStage === "reading" ? <><LoaderCircle className="animate-spin" aria-hidden="true" /> Reading your resume…</> : analysisStage === "analyzing" ? <><Sparkles className="animate-pulse" aria-hidden="true" /> Analyzing with AI…</> : <><Sparkles aria-hidden="true" /> Analyze my resume <ArrowRight aria-hidden="true" /></>}
              </Button>
              <p className="privacy-note"><LockKeyhole size={15} aria-hidden="true" /> Your file is read in this tab. Extracted text is sent for AI analysis; only your report is saved to private account history.</p>
            </div>
            <aside className="analyzer-aside">
              <div className="aside-orbit aside-orbit-one" aria-hidden="true" /><div className="aside-orbit aside-orbit-two" aria-hidden="true" />
              <div className="aside-eyebrow"><BadgeCheck size={15} aria-hidden="true" /> WHAT YOU’LL GET</div>
              <h3>A clearer picture of what’s working.</h3>
              <p>Every report is based on the resume you upload — not a template or made-up score.</p>
              <div className="aside-list">
                <span><CheckCircle2 aria-hidden="true" /> ATS score and score breakdown</span>
                <span><CheckCircle2 aria-hidden="true" /> Strengths, gaps, and skill signals</span>
                <span><CheckCircle2 aria-hidden="true" /> Role match and relevant keywords</span>
                <span><CheckCircle2 aria-hidden="true" /> Practical rewrite suggestions</span>
              </div>
              <div className="aside-report-note"><ShieldCheck size={18} aria-hidden="true" /><span><b>Private by default</b><small>Your uploaded file isn’t saved to your account.</small></span></div>
            </aside>
          </div>
        </section>

        <section id="about" className="page-shell about-section">
          <div className="about-card">
            <div className="about-mark"><BookOpenCheck aria-hidden="true" /></div>
            <div><div className="section-kicker">ABOUT RESUMEIQ</div><h2>Good work deserves to be easy to see.</h2><p>ResumeIQ helps students, fresh graduates, and job seekers express their experience with more confidence. It gives you a thoughtful starting point — while your story and your choices stay yours.</p></div>
            <a className="about-link" href="#analyze">Take a closer look <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-shell footer-main">
          <div className="footer-brand"><a className="brand-lockup" href="#home" aria-label="ResumeIQ home"><span className="brand-mark" aria-hidden="true">R</span><span className="brand-name">Resume<span>IQ</span></span></a><p>A little more clarity for your next big step.</p></div>
          <div className="footer-links"><div><strong>Explore</strong><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#about">About</a></div><div><strong>Say hello</strong><a href="mailto:hello@resumeiq.app">Email the ResumeIQ team</a><a href="https://www.linkedin.com" rel="noreferrer" target="_blank">LinkedIn <ArrowUpRight size={13} aria-hidden="true" /></a><a href="https://x.com" rel="noreferrer" target="_blank">X <ArrowUpRight size={13} aria-hidden="true" /></a></div></div>
        </div>
        <div className="page-shell footer-bottom"><span>© {new Date().getFullYear()} ResumeIQ. Built for your next move.</span><span><LockKeyhole size={14} aria-hidden="true" /> Your resume stays yours.</span></div>
      </footer>

      <Dialog open={authOpen} onOpenChange={setAuthOpen}>
        <DialogContent className="auth-dialog">
          <DialogHeader className="auth-dialog-header">
            <div className="auth-dialog-mark"><Sparkles aria-hidden="true" /></div>
            <DialogTitle>{authMode === "signup" ? "Start your next step" : "Welcome back"}</DialogTitle>
            <DialogDescription>{authMode === "signup" ? "Create an account to analyze resumes and keep your private report history." : "Sign in to pick up where you left off."}</DialogDescription>
          </DialogHeader>
          {authError && <p className="inline-error" role="alert">{authError}</p>}
          {authMessage && <p className="auth-message" role="status">{authMessage}</p>}
          <div className="social-buttons">
            <Button className="social-button google-auth-button" variant="outline" disabled={authBusy} onClick={() => void handleSocialSignIn("google")}>
              <GoogleMark /> Continue with Google
            </Button>
            <Button className="social-button lovable-auth-button" variant="outline" disabled={authBusy} onClick={() => void handleSocialSignIn("lovable")}>
              <LovableMark className="size-[18px]" /> Continue with Lovable
            </Button>
          </div>
          <div className="auth-divider"><span>or continue with email</span></div>
          <form className="auth-form" onSubmit={(event) => void handleAuthSubmit(event)}>
            <label htmlFor="auth-email">Email address</label>
            <Input autoComplete="email" id="auth-email" name="email" placeholder="you@example.com" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            <label htmlFor="auth-password">Password</label>
            <Input autoComplete={authMode === "signup" ? "new-password" : "current-password"} id="auth-password" minLength={8} name="password" placeholder="At least 8 characters" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <Button className="auth-submit w-full rounded-full" disabled={authBusy} type="submit">{authBusy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <LogIn aria-hidden="true" />}{authMode === "signup" ? "Create account" : "Sign in"}</Button>
          </form>
          <p className="auth-switch">{authMode === "signup" ? "Already have an account?" : "New to ResumeIQ?"} <button type="button" onClick={() => { setAuthMode(authMode === "signup" ? "signin" : "signup"); setAuthError(""); setAuthMessage(""); }}>{authMode === "signup" ? "Sign in" : "Create an account"}</button></p>
          <p className="auth-privacy"><ShieldCheck size={14} aria-hidden="true" /> No profile fields. Just your login and private analysis history.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 26;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="score-ring-wrap" aria-label={`ATS score ${score} out of 100`}>
      <svg className="score-ring-svg" viewBox="0 0 64 64" aria-hidden="true">
        <circle className="score-ring-track" cx="32" cy="32" r="26" />
        <circle className="score-ring-value" cx="32" cy="32" r="26" strokeDasharray={circumference} strokeDashoffset={offset} />
      </svg>
      <span>{score}<small>/100</small></span>
    </div>
  );
}

function FeatureCard({ icon, number, title, text, accent }: { icon: React.ReactNode; number: string; title: string; text: string; accent: "blue" | "purple" | "green" }) {
  return <article className="feature-card"><div className={`feature-icon feature-icon-${accent}`}>{icon}</div><span className="feature-number">{number}</span><h3>{title}</h3><p>{text}</p><a href="#analyze" aria-label={`Learn about ${title}`}><ArrowUpRight size={18} aria-hidden="true" /></a></article>;
}

function StepItem({ number, icon, title, text }: { number: string; icon: React.ReactNode; title: string; text: string }) {
  return <article className="how-step"><span className="how-step-number">{number}</span><span className="how-step-icon">{icon}</span><div><h3>{title}</h3><p>{text}</p></div><ChevronRight className="how-step-arrow" size={18} aria-hidden="true" /></article>;
}

function ReportDetails({ report, onDownload, pdfBusy }: { report: ResumeReport; onDownload: () => void; pdfBusy: boolean }) {
  const analysis = report.analysis;
  const groups = [
    { label: "Technical", skills: analysis.technicalSkills, color: "skill-bar-blue" },
    { label: "People skills", skills: analysis.softSkills, color: "skill-bar-purple" },
    { label: "Role gaps", skills: analysis.missingSkills, color: "skill-bar-amber" },
  ];
  const maxSkills = Math.max(1, ...groups.map((group) => group.skills.length));

  return (
    <section className="report-details" aria-labelledby="report-details-title">
      <div className="report-details-header"><div><span className="section-kicker">YOUR PERSONALIZED REVIEW</span><h3 id="report-details-title">A closer look<span className="heading-period">.</span></h3><p>{report.fileName} · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(report.createdAt))}</p></div><Button className="rounded-full" variant="outline" onClick={onDownload} disabled={pdfBusy}>{pdfBusy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />} Download PDF</Button></div>
      <div className="report-summary-grid">
        <article className="detail-card ats-detail-card"><div className="detail-card-title"><span className="detail-card-icon detail-card-icon-blue"><Gauge aria-hidden="true" /></span><div><h4>ATS readiness</h4><p>Overall resume signal</p></div></div><div className="detail-score-line"><ScoreRing score={analysis.atsScore} /><p>{analysis.summary}</p></div><div className="score-breakdown">{Object.entries(analysis.scoreBreakdown).map(([key, value]) => <div key={key}><span>{humanizeKey(key)}</span><div className="score-track"><i style={{ width: `${value}%` }} /></div><strong>{value}</strong></div>)}</div></article>
        <article className="detail-card skill-chart-card"><div className="detail-card-title"><span className="detail-card-icon detail-card-icon-purple"><Activity aria-hidden="true" /></span><div><h4>Skill signals</h4><p>Identified from your resume</p></div></div><div className="skill-chart">{groups.map((group) => <div className="skill-chart-row" key={group.label}><span>{group.label}</span><div className="skill-chart-track"><i className={group.color} style={{ width: `${Math.min(100, (group.skills.length / maxSkills) * 100)}%` }} /></div><strong>{group.skills.length}</strong></div>)}</div><div className="chart-caption"><span><i className="legend-dot legend-blue" /> Resume skills</span><span><i className="legend-dot legend-amber" /> Consider adding</span></div></article>
      </div>
      {report.targetRole && <div className="role-context-note"><Target size={17} aria-hidden="true" /><span>Suggestions are framed for <strong>{report.targetRole}</strong>.</span></div>}
      <div className="findings-grid">
        <FindingCard icon={<CheckCircle2 aria-hidden="true" />} title="Strengths" items={analysis.strengths} tone="positive" empty="No specific strengths were returned for this resume." />
        <FindingCard icon={<Lightbulb aria-hidden="true" />} title="Room to improve" items={analysis.weaknesses} tone="focus" empty="No major gaps were identified." />
        <FindingCard icon={<Activity aria-hidden="true" />} title="Technical skills" items={analysis.technicalSkills} tone="skills" empty="No technical skills were confidently identified." />
        <FindingCard icon={<BadgeCheck aria-hidden="true" />} title="Soft skills" items={analysis.softSkills} tone="skills" empty="No soft skills were confidently identified." />
      </div>
      {report.hasJobDescription && <article className="job-match-card"><div className="job-match-heading"><span className="detail-card-icon detail-card-icon-green"><Target aria-hidden="true" /></span><div><h4>Job description match</h4><p>Based on the role details you provided</p></div><div className="job-match-score">{analysis.jobMatch.score}<small>% match</small></div></div><p className="job-match-summary">This score reflects the alignment between the resume and the job description you provided.</p><div className="job-match-columns"><FindingList title="Matching skills" items={analysis.jobMatch.matchingSkills} empty="No direct matches were identified." /><FindingList title="Skills to highlight or build" items={analysis.jobMatch.missingSkills} empty="No important missing skills were identified." /><FindingList title="Relevant keywords" items={analysis.jobMatch.keywords} empty="No additional keywords were identified." /></div>{analysis.jobMatch.recommendations.length > 0 && <FindingList title="Recommendations for this role" items={analysis.jobMatch.recommendations} empty="" />}</article>}
      <div className="analysis-section-grid"><article className="detail-card"><div className="detail-card-title"><span className="detail-card-icon detail-card-icon-blue"><BookOpenCheck aria-hidden="true" /></span><div><h4>Education</h4><p>How your academic story reads</p></div></div><p className="long-form-finding">{analysis.educationAnalysis}</p></article><article className="detail-card"><div className="detail-card-title"><span className="detail-card-icon detail-card-icon-purple"><Rocket aria-hidden="true" /></span><div><h4>Experience & projects</h4><p>Clarity, outcomes, and relevance</p></div></div><p className="long-form-finding">{analysis.experienceAnalysis}</p></article></div>
      <article className="detail-card formatting-card"><div className="detail-card-title"><span className="detail-card-icon detail-card-icon-amber"><FileCheck2 aria-hidden="true" /></span><div><h4>Formatting & readability</h4><p>Make the page easier to scan</p></div></div><ul className="suggestion-list">{analysis.formattingSuggestions.map((item) => <li key={item}><Check aria-hidden="true" />{item}</li>)}</ul></article>
      <article className="recommendations-card"><div className="recommendations-heading"><span className="recommendation-sparkle"><Sparkles aria-hidden="true" /></span><div><span className="section-kicker">MAKE THE NEXT EDIT COUNT</span><h4>Personalized recommendations</h4></div></div><div className="recommendation-grid">{analysis.recommendations.map((item, index) => <article className="recommendation-item" key={`${item.category}-${item.title}-${index}`}><div className="recommendation-top"><span>{item.category}</span><span>0{index + 1}</span></div><h5>{item.title}</h5><p className="recommendation-issue">{item.currentIssue}</p><div className="rewrite-block"><span>TRY THIS DIRECTION</span><p>{item.rewrite}</p></div></article>)}</div></article>
    </section>
  );
}

function FindingCard({ icon, title, items, tone, empty }: { icon: React.ReactNode; title: string; items: string[]; tone: "positive" | "focus" | "skills"; empty: string }) {
  return <article className="detail-card finding-card"><div className="detail-card-title"><span className={`detail-card-icon detail-card-icon-${tone}`}>{icon}</span><div><h4>{title}</h4><p>{items.length ? `${items.length} identified` : "Needs another look"}</p></div></div>{items.length ? <ul className="finding-list">{items.map((item) => <li key={item}><span className="finding-bullet" />{item}</li>)}</ul> : <p className="empty-finding">{empty}</p>}</article>;
}

function FindingList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return <div className="match-list"><h5>{title}</h5>{items.length ? <ul>{items.map((item) => <li key={item}><span className="finding-bullet" />{item}</li>)}</ul> : <p>{empty}</p>}</div>;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function BriefcaseBusinessIcon() {
  return <FileText size={16} aria-hidden="true" />;
}

function humanizeKey(key: string) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}
