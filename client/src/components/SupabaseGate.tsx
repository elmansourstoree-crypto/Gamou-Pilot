import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import Home from "@/pages/Home";
import { supabase, supabaseConfigReady, type GamouEvent } from "@/lib/supabase";
import "./supabase-auth.css";

type MembershipRow = {
  event_id: string;
  event_name: string;
  event_date: string;
  event_location: string;
  guest_limit: number;
  role: string;
};

function AuthCard({ children, eyebrow, title, description }: { children: ReactNode; eyebrow: string; title: string; description: string }) {
  return <main className="supabase-auth-page"><section className="supabase-auth-card"><div className="supabase-auth-brand"><span className="supabase-auth-mark">G</span><span>gamou<strong>pilot</strong></span></div><div className="supabase-auth-eyebrow">{eyebrow}</div><h1>{title}</h1><p className="supabase-auth-description">{description}</p>{children}</section><p className="supabase-auth-foot">Espace privé du comité d’organisation · Gamou El Hadji Kéba Touré</p></main>;
}

function MissingConfig() {
  return <AuthCard eyebrow="CONFIGURATION REQUISE" title="Connexion à configurer" description="Le site n’a pas reçu les variables Supabase pour cet environnement.">
    <p className="supabase-auth-message error">Vérifie dans Vercel les variables VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY, puis redéploie le site. En développement local, configure-les dans un fichier .env.local à la racine du projet.</p>
  </AuthCard>;
}

function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;
        if (!data.session) setMessage("Compte créé. Consulte ta boîte e-mail et confirme l’adresse avant de te connecter.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion impossible. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  return <AuthCard eyebrow="ACCÈS SÉCURISÉ" title={mode === "login" ? "Bienvenue au comité" : "Créer un accès comité"} description={mode === "login" ? "Connecte-toi pour accéder aux informations partagées de l’événement." : "Crée ton compte avec une adresse e-mail valide. L’accès aux données reste contrôlé par les rôles de l’événement."}>
    <form className="supabase-auth-form" onSubmit={submit}>
      <label><span>Adresse e-mail</span><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@exemple.com" /></label>
      <label><span>Mot de passe</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 caractères minimum" /></label>
      {error && <p className="supabase-auth-message error" role="alert">{error}</p>}
      {message && <p className="supabase-auth-message success" role="status">{message}</p>}
      <button className="supabase-auth-submit" disabled={busy}>{busy ? "Patiente…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
    </form>
    <button className="supabase-auth-switch" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); setError(""); }}>
      {mode === "login" ? "Première visite ? Créer un compte" : "Déjà un compte ? Se connecter"}
    </button>
    <p className="supabase-auth-security">N’utilise jamais un compte partagé. Chaque membre doit garder son propre accès.</p>
  </AuthCard>;
}

function EventSetup({ session, onCreated }: { session: Session; onCreated: () => Promise<void> }) {
  const [name, setName] = useState("Gamou El Hadji Kéba Touré");
  const [date, setDate] = useState("2026-12-12");
  const [location, setLocation] = useState("Parcelles Assainies, Unité 9");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { error: createError } = await supabase.rpc("create_gamou_event", {
        p_name: name.trim(),
        p_event_date: date,
        p_location: location.trim(),
        p_guest_limit: 999,
      });
      if (createError) throw createError;
      await onCreated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La création de l’événement a échoué.");
    } finally {
      setBusy(false);
    }
  }

  return <AuthCard eyebrow="INITIALISATION DE L’ÉVÉNEMENT" title="Créer l’espace partagé" description={`Connecté en tant que ${session.user.email ?? "membre"}. Si le comité t’a déjà invité, vérifie ton accès avant de créer un nouvel événement.`}>
    <form className="supabase-auth-form" onSubmit={submit}>
      <label><span>Nom de l’événement</span><input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label><span>Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label><span>Lieu</span><input required maxLength={180} value={location} onChange={(event) => setLocation(event.target.value)} /></label>
      <p className="supabase-auth-security">Le compteur d’accueil sera agrégé, sans enregistrer de noms d’invités. Limite configurée : 999.</p>
      {error && <p className="supabase-auth-message error" role="alert">{error}</p>}
      <button className="supabase-auth-submit" disabled={busy}>{busy ? "Création…" : "Créer l’espace Gamou"}</button>
    </form>
    <button className="supabase-auth-switch" disabled={busy} onClick={async () => { setBusy(true); setError(""); await onCreated(); setBusy(false); }}>J’ai déjà été invité : vérifier mon accès</button>
    <button className="supabase-auth-switch" onClick={() => void supabase?.auth.signOut()}>Se déconnecter</button>
  </AuthCard>;
}

export default function SupabaseGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [event, setEvent] = useState<GamouEvent | null>(null);
  const [eventLoading, setEventLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const sessionRef = useRef<Session | null>(null);

  const loadEvent = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setEventLoading(true);
    setLoadError("");
    const { error: claimError } = await client.rpc("claim_event_invitations");
    if (claimError) {
      setLoadError(claimError.message);
      setEvent(null);
      setEventLoading(false);
      return;
    }
    const { data, error } = await client.rpc("list_my_gamou_events");
    if (error) {
      setLoadError(error.message);
      setEvent(null);
    } else {
      const row = (data as unknown as MembershipRow[] | null)?.[0];
      setEvent(row ? {
        id: row.event_id,
        name: row.event_name,
        event_date: row.event_date,
        location: row.event_location,
        guest_limit: row.guest_limit,
        role: row.role,
      } : null);
    }
    setEventLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setLoadError(error.message);
      sessionRef.current = data.session;
      setSession(data.session);
      setSessionLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const previousUserId = sessionRef.current?.user.id ?? null;
      const nextUserId = nextSession?.user.id ?? null;
      sessionRef.current = nextSession;
      if (previousUserId !== nextUserId) {
        setEvent(null);
        setLoadError("");
      }
      setSession(nextSession);
      setSessionLoading(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user.id) void loadEvent();
    else {
      setEvent(null);
      setEventLoading(false);
    }
  }, [session?.user.id, loadEvent]);

  if (!supabaseConfigReady || !supabase) return <MissingConfig />;
  if (sessionLoading || (session && eventLoading)) return <main className="supabase-auth-page"><div className="supabase-auth-loading">Chargement de l’espace sécurisé…</div></main>;
  if (!session) return <AuthForm />;
  if (loadError) return <AuthCard eyebrow="ACCÈS À LA BASE" title="Impossible de charger l’événement" description={loadError}><button className="supabase-auth-submit" onClick={() => void loadEvent()}>Réessayer</button><button className="supabase-auth-switch" onClick={() => void supabase!.auth.signOut()}>Se déconnecter</button></AuthCard>;
  if (!event) return <EventSetup session={session} onCreated={() => loadEvent()} />;
  return <Home event={event} userEmail={session.user.email ?? ""} userId={session.user.id} onSignOut={() => supabase!.auth.signOut()} />;
}
