import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Clock3, MailPlus, RefreshCw, Shield, UserPlus, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import "./members-page.css";

type EventRole = "owner" | "coordinator" | "team_lead" | "field_agent" | "viewer";
type MemberRow = { user_id: string; email: string; role: EventRole; joined_at: string };
type InvitationRow = { id: string; email: string; role: EventRole; invited_at: string; redeemed_at: string | null };

const roleLabels: Record<EventRole, string> = {
  owner: "Propriétaire",
  coordinator: "Coordination",
  team_lead: "Responsable d’équipe",
  field_agent: "Équipe terrain",
  viewer: "Lecture seule",
};

export default function MembersPage({ eventId, canInviteCoordinator }: { eventId: string; canInviteCoordinator: boolean }) {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Exclude<EventRole, "owner">>("field_agent");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setLoading(true);
    setError("");
    const [memberResult, invitationResult] = await Promise.all([
      client.rpc("list_event_members", { p_event_id: eventId }),
      client.from("event_invitations").select("id,email,role,invited_at,redeemed_at").eq("event_id", eventId).order("invited_at", { ascending: false }),
    ]);
    if (memberResult.error) setError(memberResult.error.message);
    else setMembers((memberResult.data ?? []) as MemberRow[]);
    if (invitationResult.error) setError((current) => current || invitationResult.error.message);
    else setInvitations((invitationResult.data ?? []) as InvitationRow[]);
    setLoading(false);
  }, [eventId]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client) return;
    setBusy(true);
    setError("");
    setMessage("");
    const { error: inviteError } = await client.rpc("create_event_invitation", {
      p_event_id: eventId,
      p_email: email.trim(),
      p_role: role,
    });
    if (inviteError) setError(inviteError.message);
    else {
      setMessage(`Invitation préparée pour ${email.trim()}. Transmets-lui cette adresse e-mail et demande-lui de s’inscrire avec celle-ci.`);
      setEmail("");
      await refresh();
    }
    setBusy(false);
  }

  return <div className="member-page">
    <section className="member-intro">
      <div className="member-intro-icon"><Users size={20} /></div>
      <div><span className="member-eyebrow">ACCÈS À L’ÉVÉNEMENT</span><h2>Les membres du comité</h2><p>Invite chaque personne avec son adresse e-mail personnelle et attribue-lui le niveau d’accès adapté.</p></div>
      <button className="member-refresh" onClick={() => void refresh()} disabled={loading} aria-label="Actualiser les membres"><RefreshCw size={16} /> Actualiser</button>
    </section>

    <section className="member-card">
      <div className="member-card-heading"><div><span className="member-eyebrow">NOUVEL ACCÈS</span><h3>Préparer une invitation</h3></div><span className="member-icon-badge"><UserPlus size={17} /></span></div>
      <form className="member-invite-form" onSubmit={invite}>
        <label><span>Adresse e-mail du membre</span><input type="email" required maxLength={254} autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="membre@exemple.com" /></label>
        <label><span>Rôle dans l’événement</span><select value={role} onChange={(event) => setRole(event.target.value as Exclude<EventRole, "owner">)}>
          {canInviteCoordinator && <option value="coordinator">Coordination</option>}
          <option value="team_lead">Responsable d’équipe</option><option value="field_agent">Équipe terrain</option><option value="viewer">Lecture seule</option>
        </select></label>
        <button className="member-invite-button" disabled={busy}><MailPlus size={17} />{busy ? "Préparation…" : "Préparer l’invitation"}</button>
      </form>
      {message && <p className="member-feedback success" role="status"><CheckCircle2 size={16} />{message}</p>}
      {error && <p className="member-feedback error" role="alert">{error}</p>}
      <p className="member-policy-note"><Shield size={15} />L’invitation est liée à l’adresse exacte. La personne doit confirmer son e-mail puis se connecter avec cette même adresse. Aucun mot de passe n’est partagé.</p>
      <p className="member-policy-note"><MailPlus size={15} />Cette version n’envoie pas encore d’e-mail automatiquement : transmets l’adresse invitée au membre par ton canal habituel.</p>
    </section>

    <section className="member-card">
      <div className="member-card-heading"><div><span className="member-eyebrow">ACCÈS ACTIFS</span><h3>Membres de l’événement</h3></div><span className="member-count">{members.length}</span></div>
      {loading ? <p className="member-empty">Chargement des membres…</p> : members.length ? <div className="member-list">{members.map((member) => <article className="member-row" key={member.user_id}><span className="member-avatar">{(member.email || "?").slice(0, 1).toUpperCase()}</span><div className="member-person"><strong>{member.email || "Compte membre"}</strong><small>Depuis le {new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(member.joined_at))}</small></div><span className={`member-role role-${member.role}`}><Shield size={13} />{roleLabels[member.role]}</span></article>)}</div> : <p className="member-empty">Aucun membre connecté n’est encore listé.</p>}
    </section>

    <section className="member-card">
      <div className="member-card-heading"><div><span className="member-eyebrow">SUIVI</span><h3>Invitations préparées</h3></div><span className="member-icon-badge"><Clock3 size={17} /></span></div>
      {loading ? <p className="member-empty">Chargement des invitations…</p> : invitations.length ? <div className="member-list">{invitations.map((invitation) => <article className="member-row" key={invitation.id}><span className={`member-status-dot ${invitation.redeemed_at ? "claimed" : "pending"}`} /><div className="member-person"><strong>{invitation.email}</strong><small>{roleLabels[invitation.role]} · {new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(invitation.invited_at))}</small></div><span className={`member-invite-status ${invitation.redeemed_at ? "claimed" : "pending"}`}>{invitation.redeemed_at ? "Accès activé" : "En attente"}</span></article>)}</div> : <p className="member-empty">Aucune invitation pour le moment.</p>}
    </section>
  </div>;
}
