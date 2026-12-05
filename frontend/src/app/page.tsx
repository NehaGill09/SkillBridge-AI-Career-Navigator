"use client";

import { useMemo, useState } from "react";
import WorkspaceTools from "./workspace-tools";
import {
  ArrowUpRight, Bell, BriefcaseBusiness, Check, ChevronDown, CircleHelp,
  Compass, FileText, GraduationCap, LayoutDashboard, Menu, MessageSquareText,
  Search, Settings, Sparkles, Target, TrendingUp, UploadCloud, X, Zap,
} from "lucide-react";

const roles = [
  { title: "Frontend Developer", company: "Northstar Labs", type: "Full-time", match: 92, skills: ["React", "TypeScript", "CSS"], missing: ["Testing", "Accessibility"], color: "violet" },
  { title: "Product Analyst", company: "Orbit Financial", type: "Hybrid", match: 84, skills: ["SQL", "Analytics", "Communication"], missing: ["Experiment design"], color: "blue" },
  { title: "AI Product Associate", company: "Lumen AI", type: "Remote", match: 78, skills: ["Research", "Python"], missing: ["LLM evaluation", "Prompt design"], color: "amber" },
];

const roadmap = [
  { week: "WEEK 01", title: "Strengthen TypeScript foundations", detail: "Types, generics, narrowing and practical patterns", progress: 100, done: true },
  { week: "WEEK 02", title: "Build confidence with testing", detail: "Jest, React Testing Library and test strategy", progress: 62, done: false },
  { week: "WEEK 03", title: "Learn web accessibility", detail: "Semantic HTML, keyboard flows and WCAG basics", progress: 0, done: false },
];

const navItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Resume analysis", icon: FileText },
  { label: "Job matches", icon: Target },
  { label: "Learning roadmap", icon: GraduationCap },
  { label: "Interview coach", icon: MessageSquareText },
];

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [resumeName, setResumeName] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [analysis, setAnalysis] = useState<{score:number; matched:string[]; missing:string[]; summary?:string} | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  const completed = useMemo(() => roadmap.filter((item) => item.done).length, []);

  async function uploadResume(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      setNotice("Please choose a PDF resume.");
      return;
    }
    setBusy(true);
    setNotice("");
    setResumeName(file.name);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${apiUrl}/api/resume/parse`, { method: "POST", body });
      if (!response.ok) throw new Error((await response.json()).detail || "Resume parsing failed.");
      const data = await response.json();
      setResumeText(data.text || "");
      setNotice("Resume parsed. Add a job description to calculate your match.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not reach the API. Start the backend and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function analyzeMatch() {
    if (!resumeText.trim() || !jobDescription.trim()) {
      setNotice("Upload a PDF resume and paste a job description first.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${apiUrl}/api/match/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: resumeText, job_description: jobDescription }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Match analysis failed.");
      setAnalysis(data);
      setNotice("Your match analysis is ready.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not analyze this role.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Sparkles size={19}/></div><span>skillbridge</span><button className="mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {navItems.map(({ label, icon: Icon }) => <button key={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => { setActiveNav(label); setMenuOpen(false); }}><Icon size={18}/><span>{label}</span>{label === "Job matches" && <span className="nav-count">3</span>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card"><div className="upgrade-icon"><Zap size={17}/></div><strong>Your next chapter starts here.</strong><p>Small steps today create meaningful career momentum.</p><button onClick={() => setActiveNav("Learning roadmap")}>View your roadmap <ArrowUpRight size={14}/></button></div>
          <button className="nav-item"><Settings size={18}/>Settings</button>
          <div className="profile-mini"><div className="avatar">NG</div><div><strong>Career workspace</strong><span>Personal account</span></div><ChevronDown size={15}/></div>
        </div>
      </aside>

      {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation"/>}
      <section className="main-area">
        <header className="topbar"><button className="mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{activeNav}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Search"><Search size={18}/></button><button className="icon-button notification" aria-label="Notifications"><Bell size={18}/></button><div className="avatar">NG</div></div></header>
        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot"/> YOUR CAREER, IN FOCUS</div><h1>Make your next move <span>count.</span></h1><p className="welcome-copy">A clearer view of where you are — and what it takes to get where you want to go.</p></div><button className="help-button"><CircleHelp size={16}/> How it works</button></div>

          <section className="metrics-grid">
            <article className="metric-card"><div className="metric-top"><span>PROFILE STRENGTH</span><span className="metric-icon purple"><Compass size={17}/></span></div><div className="metric-value">82<span>/100</span></div><div className="metric-foot"><span className="trend"><TrendingUp size={13}/> +8 pts</span><span>since last review</span></div><div className="mini-progress"><i style={{width:"82%"}}/></div></article>
            <article className="metric-card"><div className="metric-top"><span>ROLE COMPATIBILITY</span><span className="metric-icon blue"><Target size={17}/></span></div><div className="metric-value">3<span> strong matches</span></div><div className="metric-foot"><span className="trend">Top match: 92%</span><span>across your targets</span></div><div className="mini-progress blue-progress"><i style={{width:"92%"}}/></div></article>
            <article className="metric-card"><div className="metric-top"><span>LEARNING MOMENTUM</span><span className="metric-icon amber"><GraduationCap size={17}/></span></div><div className="metric-value">{completed}<span>/3 milestones</span></div><div className="metric-foot"><span className="trend">On your way</span><span>this month</span></div><div className="mini-progress amber-progress"><i style={{width:"33%"}}/></div></article>
          </section>

          <div className="section-heading"><div><h2>Your opportunity map</h2><p>Roles that connect with your current strengths.</p></div><button className="text-link" onClick={() => setActiveNav("Job matches")}>Explore all matches <ArrowUpRight size={15}/></button></div>
          <section className="roles-grid">
            {roles.map((role) => <article className="role-card" key={role.title}><div className="role-head"><div className={`company-logo ${role.color}`}>{role.company.charAt(0)}</div><span className="match-pill">{role.match}% match</span></div><h3>{role.title}</h3><div className="company-line">{role.company} <span>·</span> {role.type}</div><div className="role-divider"/><div className="skill-label">YOUR MATCHING SKILLS</div><div className="tag-row">{role.skills.map((skill) => <span className="skill-tag" key={skill}>{skill}</span>)}</div><div className="role-foot"><span>{role.missing.length} skills to develop</span><button onClick={() => { setActiveNav("Job matches"); setJobDescription(`We are looking for a ${role.title}. Required skills: ${[...role.skills, ...role.missing].join(", ")}.`); }}>View breakdown <ArrowUpRight size={14}/></button></div></article>)}
          </section>

          <div className="lower-grid">
            <section className="panel analyzer-panel"><div className="panel-heading"><div><div className="panel-kicker">TRY IT OUT</div><h2>Understand your fit</h2><p>Upload your resume and compare it with a role.</p></div><div className="panel-icon"><Sparkles size={19}/></div></div>
              <label className="upload-zone"><input type="file" accept="application/pdf,.pdf" onChange={(event) => uploadResume(event.target.files?.[0])}/><span className="upload-icon"><UploadCloud size={20}/></span><strong>{resumeName || "Drop your resume here"}</strong><span>{resumeName ? "PDF selected · choose another to replace" : "PDF format · up to 5 MB"}</span></label>
              <label className="field-label" htmlFor="job-description">JOB DESCRIPTION</label><textarea id="job-description" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} placeholder="Paste the job description you're interested in..."/>
              <button className="primary-button" disabled={busy} onClick={analyzeMatch}>{busy ? "Working..." : "Analyze my match"} <ArrowUpRight size={16}/></button>
              {notice && <p className="notice" role="status">{notice}</p>}
              {analysis && <div className="analysis-result"><div className="result-score">{analysis.score}%<span>match</span></div><div><strong>Matched skills</strong><p>{analysis.matched.join(" · ") || "No exact matches found yet."}</p><strong>Skills to develop</strong><p>{analysis.missing.join(" · ") || "No gaps detected in the extracted skills."}</p></div></div>}
            </section>

            <section className="panel roadmap-panel"><div className="panel-heading"><div><div className="panel-kicker">YOUR NEXT STEPS</div><h2>Learning roadmap</h2><p>Build the skills that move you forward.</p></div><button className="round-arrow" onClick={() => setActiveNav("Learning roadmap")} aria-label="Open learning roadmap"><ArrowUpRight size={17}/></button></div><div className="roadmap-list">{roadmap.map((item, index) => <div className="roadmap-item" key={item.week}><div className={`roadmap-marker ${item.done ? "complete" : ""}`}>{item.done ? <Check size={13}/> : String(index + 1).padStart(2, "0")}</div><div className="roadmap-info"><div className="roadmap-meta"><span>{item.week}</span>{item.done && <span className="done-label">COMPLETED</span>}</div><strong>{item.title}</strong><p>{item.detail}</p><div className="road-progress"><i style={{width:`${item.progress}%`}}/></div></div></div>)}</div><button className="roadmap-link" onClick={() => setActiveNav("Learning roadmap")}>See full learning plan <ArrowUpRight size={15}/></button></section>
          </div>
          <WorkspaceTools activeNav={activeNav} resumeText={resumeText} analysis={analysis} jobDescription={jobDescription} />\n          <footer className="footer"><span>© 2026 SkillBridge</span><span>Built to help you find your next opportunity.</span></footer>
        </div>
      </section>
    </main>
  );
}
