"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Circle, FileSearch, Sparkles } from "lucide-react";
import AccountPanel from "./account-panel";
import { getSupabaseBrowserClient } from "./lib/supabase";

type Analysis = { score: number; matched: string[]; missing: string[]; summary?: string; source?: string };
type Profile = { name?: string | null; email?: string | null; phone?: string | null; headline?: string; summary?: string | string[]; skills: string[]; education: string[]; experience: string[]; ai_refined?: boolean; extraction_note?: string };

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function WorkspaceTools({ activeNav, resumeText, analysis, jobDescription }: {
  activeNav: string; resumeText: string; analysis: Analysis | null; jobDescription: string;
}) {
  const [accountUser, setAccountUser] = useState<{id:string;email:string|null}|null>(null);
  const supabase = getSupabaseBrowserClient();
  const [saveMessage, setSaveMessage] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [steps, setSteps] = useState<Array<{id:string;skill:string;title:string;objective:string;practice:string;estimated_hours:number}>>([]);
  const [done, setDone] = useState<string[]>([]);
  const [roadmapBusy, setRoadmapBusy] = useState(false);
  const [roadmapError, setRoadmapError] = useState("");
  const [targetRole, setTargetRole] = useState("Frontend Developer");
  const [questions, setQuestions] = useState<Array<{question:string;category:string;what_to_cover:string}>>([]);
  const [questionBusy, setQuestionBusy] = useState(false);
  const [questionError, setQuestionError] = useState("");
  const [selectedQuestion, setSelectedQuestion] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<{score:number;strengths:string[];improvements:string[];suggested_structure:string;source:string} | null>(null);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("skillbridge-roadmap-progress");
      if (saved) setDone(JSON.parse(saved));
    } catch { /* Ignore invalid local progress. */ }
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("skillbridge-roadmap-progress", JSON.stringify(done)); }
    catch { /* Progress remains available for this session. */ }
  }, [done]);

  const roadmapSkills = useMemo(() => analysis?.missing?.length ? analysis.missing : ["Testing", "Accessibility", "System design"], [analysis]);

  async function extractProfile() {
    if (resumeText.length < 30) { setProfileError("Upload a readable PDF resume in the Overview first."); return; }
    setProfileBusy(true); setProfileError("");
    try {
      const response = await fetch(`${API}/api/profile/extract`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({resume_text:resumeText}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not extract profile.");
      setProfile(data);
    } catch (error) { setProfileError(error instanceof Error ? error.message : "Could not reach the API."); }
    finally { setProfileBusy(false); }
  }

  async function generateRoadmap() {
    setRoadmapBusy(true); setRoadmapError("");
    try {
      const response = await fetch(`${API}/api/roadmap/generate`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({target_role:targetRole,missing_skills:roadmapSkills}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not generate roadmap.");
      setSteps(data.steps || []);
      if (accountUser && supabase) {
        const saved = await supabase.from("learning_plans").insert({user_id:accountUser.id,target_role:targetRole,steps:data.steps || [],completed_ids:[]});
        setSaveMessage(saved.error ? `Cloud save failed: ${saved.error.message}` : "Learning plan saved to your private account.");
      }
    } catch (error) { setRoadmapError(error instanceof Error ? error.message : "Could not reach the API."); }
    finally { setRoadmapBusy(false); }
  }

  async function generateQuestions() {
    setQuestionBusy(true); setQuestionError(""); setFeedback(null);
    try {
      const response = await fetch(`${API}/api/interview/questions`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({target_role:targetRole,skills:[...(analysis?.matched || []), ...(analysis?.missing || [])].slice(0,10)}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not generate questions.");
      setQuestions(data.questions || []); setSelectedQuestion(0);
    } catch (error) { setQuestionError(error instanceof Error ? error.message : "Could not reach the API."); }
    finally { setQuestionBusy(false); }
  }

  async function saveProfile() {
    if (!accountUser || !supabase || !profile) return;
    const { error } = await supabase.from("career_profiles").upsert({user_id:accountUser.id,profile,updated_at:new Date().toISOString()});
    setSaveMessage(error ? `Profile save failed: ${error.message}` : "Profile saved to your private account.");
  }

  async function saveJobAnalysis() {
    if (!accountUser || !supabase || !analysis) return;
    const { error } = await supabase.from("job_analyses").insert({user_id:accountUser.id,target_role:targetRole,job_description:jobDescription,analysis});
    setSaveMessage(error ? `Analysis save failed: ${error.message}` : "Job analysis saved to your private account.");
  }

  async function reviewAnswer() {
    if (!questions[selectedQuestion]) return;
    setFeedbackBusy(true); setFeedbackError(""); setFeedback(null);
    try {
      const response = await fetch(`${API}/api/interview/feedback`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({question:questions[selectedQuestion].question,answer}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not review answer.");
      setFeedback(data);
    } catch (error) { setFeedbackError(error instanceof Error ? error.message : "Could not reach the API."); }
    finally { setFeedbackBusy(false); }
  }

  return (
    <section className="workspace-tools">
      <AccountPanel onUserChange={setAccountUser} />
      {saveMessage && <p className="notice" role="status">{saveMessage}</p>}
      <AccountPanel onUserChange={setAccountUser} />
      {saveMessage && <p className="notice" role="status">{saveMessage}</p>}
      {activeNav === "Resume analysis" && <div className="tool-panel">
        <div className="tool-heading"><div><span className="panel-kicker">RESUME INTELLIGENCE</span><h2>Your extracted career profile</h2><p>Review facts detected in your uploaded resume. Missing details are left blank rather than guessed.</p></div><FileSearch size={22}/></div>
        <button className="primary-button tool-action" onClick={extractProfile} disabled={profileBusy || !resumeText}><Sparkles size={16}/>{profileBusy ? "Extracting profile..." : "Extract profile from uploaded resume"}</button>
        {profileError && <p className="notice" role="alert">{profileError}</p>}
        {profile && accountUser && <button className="account-button save-button" onClick={saveProfile}>Save profile privately</button>}
        {profile && accountUser && <button className="account-button save-button" onClick={saveProfile}>Save profile privately</button>}
        {profile && <div className="profile-results">
          <div className="profile-facts"><div><span>NAME</span><strong>{profile.name || "Not detected"}</strong></div><div><span>EMAIL</span><strong>{profile.email || "Not detected"}</strong></div><div><span>PHONE</span><strong>{profile.phone || "Not detected"}</strong></div></div>
          <h3>Skills found</h3><div className="tag-row">{profile.skills.length ? profile.skills.map(skill=><span className="skill-tag" key={skill}>{skill}</span>) : <span className="muted-note">No recognized skills found.</span>}</div>
          <div className="profile-columns"><div><h3>Education</h3>{profile.education.length ? <ul>{profile.education.map((x,i)=><li key={i}>{x}</li>)}</ul> : <p className="muted-note">No education section detected.</p>}</div><div><h3>Experience</h3>{profile.experience.length ? <ul>{profile.experience.map((x,i)=><li key={i}>{x}</li>)}</ul> : <p className="muted-note">No experience section detected.</p>}</div></div>
          <p className="muted-note">{profile.extraction_note} {profile.ai_refined ? "AI refinement was used." : "Rule-based extraction was used."}</p>
        </div>}
        {!profile && !profileError && <p className="muted-note">Your resume text stays in this browser session and is sent to your configured SkillBridge API only when you request analysis.</p>}
      </div>}

      {activeNav === "Job matches" && <div className="tool-panel">
        <div className="tool-heading"><div><span className="panel-kicker">ROLE COMPATIBILITY</span><h2>Job match breakdown</h2><p>Use evidence from your resume to understand alignment with a target role.</p></div></div>
        {analysis ? <><div className="match-score-large">{analysis.score}<span>%</span><small>skills overlap estimate</small></div><p>{analysis.summary || "This is a skills-overlap estimate, not a prediction of hiring success."}</p><div className="profile-columns"><div><h3>Matched skills</h3><div className="tag-row">{analysis.matched.map(x=><span className="skill-tag" key={x}>{x}</span>)}</div></div><div><h3>Skills to develop</h3><div className="tag-row">{analysis.missing.map(x=><span className="skill-tag missing-tag" key={x}>{x}</span>)}</div></div></div><button className="account-button save-button" onClick={saveJobAnalysis} disabled={!accountUser}>Save analysis privately</button><button className="account-button save-button" onClick={saveJobAnalysis} disabled={!accountUser}>Save analysis privately</button><p className="muted-note">Analysis method: {analysis.source === "openai" ? "AI-assisted review" : "deterministic vocabulary matching"}. Job fit depends on more than keyword overlap.</p></> : <div className="empty-state"><TargetIcon/><strong>No personal match analysis yet</strong><p>Return to Overview, upload your resume and paste a job description to calculate your skill overlap.</p></div>}
      </div>}

      {activeNav === "Learning roadmap" && <div className="tool-panel">
        <div className="tool-heading"><div><span className="panel-kicker">YOUR DEVELOPMENT PLAN</span><h2>Turn skill gaps into action</h2><p>Generate focused practice steps, then track progress in this browser.</p></div></div>
        <label className="field-label" htmlFor="target-role">TARGET ROLE</label><input id="target-role" className="tool-input" value={targetRole} onChange={e=>setTargetRole(e.target.value)} placeholder="e.g. Frontend Developer"/>
        <p className="muted-note">Skills used: {roadmapSkills.join(", ")}</p>
        <button className="primary-button tool-action" onClick={generateRoadmap} disabled={roadmapBusy || !targetRole.trim()}>{roadmapBusy ? "Building your plan..." : "Generate learning roadmap"} <ArrowRight size={16}/></button>
        {roadmapError && <p className="notice" role="alert">{roadmapError}</p>}
        {steps.length > 0 && accountUser && <p className="muted-note">This generated plan was saved to your private account.</p>}
        {steps.length > 0 && <div className="generated-roadmap">{steps.map(step=><article className="generated-step" key={step.id}><button className="step-check" onClick={()=>setDone(current=>current.includes(step.id)?current.filter(x=>x!==step.id):[...current,step.id])} aria-label={done.includes(step.id)?"Mark incomplete":"Mark complete"}>{done.includes(step.id)?<CheckCircle2/>:<Circle/>}</button><div><div className="roadmap-meta"><span>{step.skill.toUpperCase()}</span><span>{step.estimated_hours} EST. HOURS</span></div><h3>{step.title}</h3><p>{step.objective}</p><strong>Practice task</strong><p>{step.practice}</p></div></article>)}</div>}
      </div>}

      {activeNav === "Interview coach" && <div className="tool-panel">
        <div className="tool-heading"><div><span className="panel-kicker">PRACTICE WITH PURPOSE</span><h2>Interview practice coach</h2><p>Generate sample questions and get structured feedback on your written answers.</p></div><Sparkles size={22}/></div>
        <label className="field-label" htmlFor="interview-role">TARGET ROLE</label><input id="interview-role" className="tool-input" value={targetRole} onChange={e=>setTargetRole(e.target.value)} placeholder="e.g. Product Analyst"/>
        <button className="primary-button tool-action" onClick={generateQuestions} disabled={questionBusy || !targetRole.trim()}>{questionBusy ? "Preparing questions..." : "Generate practice questions"} <ArrowRight size={16}/></button>
        {questionError && <p className="notice" role="alert">{questionError}</p>}
        {questions.length>0 && <div className="interview-practice"><label className="field-label" htmlFor="question-select">PRACTICE QUESTION</label><select id="question-select" className="tool-input" value={selectedQuestion} onChange={e=>{setSelectedQuestion(Number(e.target.value));setFeedback(null);}}>{questions.map((q,i)=><option key={i} value={i}>{i+1}. {q.category}: {q.question}</option>)}</select><div className="question-card"><span>{questions[selectedQuestion]?.category}</span><h3>{questions[selectedQuestion]?.question}</h3><p><strong>What to cover:</strong> {questions[selectedQuestion]?.what_to_cover}</p></div><label className="field-label" htmlFor="interview-answer">YOUR ANSWER</label><textarea id="interview-answer" className="tool-textarea" value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Write your answer here. Aim for a specific example and explain your own contribution..."/><button className="primary-button tool-action" onClick={reviewAnswer} disabled={feedbackBusy || answer.trim().length<20}>{feedbackBusy ? "Reviewing answer..." : "Review my answer"} <ArrowRight size={16}/></button>{feedbackError && <p className="notice" role="alert">{feedbackError}</p>}
          {feedback && <div className="feedback-card"><div className="feedback-score">{feedback.score}<span>/100</span><small>practice rubric</small></div><div className="profile-columns"><div><h3>What is working</h3><ul>{feedback.strengths.map((x,i)=><li key={i}>{x}</li>)}</ul></div><div><h3>Ways to improve</h3><ul>{feedback.improvements.map((x,i)=><li key={i}>{x}</li>)}</ul></div></div><p><strong>Suggested structure:</strong> {feedback.suggested_structure}</p><p className="muted-note">Feedback source: {feedback.source === "openai" ? "AI-assisted" : "rule-based coaching rubric"}. Treat this as practice guidance, not an employer assessment.</p></div>}
        </div>}
      </div>}
    </section>
  );
}

function TargetIcon(){ return <div className="empty-target">◎</div>; }
