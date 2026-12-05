"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "./lib/supabase";

type AccountUser = { id: string; email: string | null };

export default function AccountPanel({ onUserChange }: { onUserChange: (user: AccountUser | null) => void }) {
  const [email, setEmail] = useState("");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const client = getSupabaseBrowserClient();

  useEffect(() => {
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user;
      const next = sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? null } : null;
      setUser(next); onUserChange(next);
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user;
      const next = sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? null } : null;
      setUser(next); onUserChange(next);
    });
    return () => listener.subscription.unsubscribe();
  }, [client, onUserChange]);

  async function sendLink() {
    if (!client) return;
    if (!email.includes("@")) { setMessage("Enter a valid email address."); return; }
    setBusy(true); setMessage("");
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    setMessage(error ? error.message : "Sign-in link sent. Check your email to finish signing in.");
    setBusy(false);
  }

  async function signOut() {
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.signOut();
    setMessage(error ? error.message : "You are signed out.");
    setBusy(false);
  }

  return (
    <div className="account-panel">
      <div><span className="panel-kicker">PRIVATE WORKSPACE</span><strong>{user ? `Signed in as ${user.email || "your account"}` : "Optional cloud sync"}</strong><p>{client ? "Sign in to save your profile, job analyses and learning plans privately to your Supabase project." : "Add Supabase URL and anon key to enable email sign-in and private cloud sync. Local demo mode works without it."}</p></div>
      {client && (user ? <button className="account-button" onClick={signOut} disabled={busy}>{busy ? "Please wait..." : "Sign out"}</button> : <div className="account-form"><input aria-label="Email for sign-in" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/><button className="account-button" onClick={sendLink} disabled={busy}>{busy ? "Sending..." : "Email me a sign-in link"}</button></div>)}
      {message && <span className="account-message" role="status">{message}</span>}
    </div>
  );
}
