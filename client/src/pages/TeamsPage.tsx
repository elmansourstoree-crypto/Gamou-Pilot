import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import "./teams-page.css";

type Team = { id: string; name: string; description: string; color: string; created_at: string };
type TeamMemberLink = { team_id: string; user_id: string };
type EventMember = { user_id: string; email: string; role: string; joined_at: string };

const roleLabels: Record<string, string> = {
  owner: "Propriétaire",
  coordinator: "Coordination",
  team_lead: "Responsable",
  field_agent: "Terrain",
  viewer: "Lecture",
};
const colorOptions = ["mint", "blue", "amber", "violet", "rose", "teal"];

export default function TeamsPage({ eventId, canManage, onChanged }: { eventId: string; canManage: boolean; onChanged: () => Promise<void> }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [links, setLinks] = useState<TeamMemberLink[]>([]);
  const [members, setMembers] = useState<EventMember[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("mint");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setLoading(true);
    setError("");
    const { data: teamRows, error: teamError } = await client
      .from("teams")
      .select("id,name,description,color,created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true });
    if (teamError) {
      setError(teamError.message);
      setLoading(false);
      return;
    }
    const items = (teamRows ?? []) as Team[];
    setTeams(items);
    if (!items.length) {
      setLinks([]);
      setMembers([]);
      setLoading(false);
      return;
    }
    const { data: memberLinks, error: linksError } = await client
      .from("team_members")
      .select("team_id,user_id")
      .in("team_id", items.map((item) => item.id));
    if (linksError) setError(linksError.message);
    else setLinks((memberLinks ?? []) as TeamMemberLink[]);

    if (canManage) {
      const { data: memberRows, error: memberError } = await client.rpc("list_event_members", { p_event_id: eventId });
      if (memberError) setError((current) => current || memberError.message);
      else setMembers((memberRows ?? []) as EventMember[]);
    }
    setLoading(false);
  }, [eventId, canManage]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function createTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client || !name.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: createError } = await client.from("teams").insert({
      event_id: eventId,
      name: name.trim(),
      description: description.trim(),
      color,
    });
    if (createError) setError(createError.message);
    else {
      setName("");
      setDescription("");
      setColor("mint");
      setNotice("Équipe enregistrée et partagée avec le comité.");
      await refresh();
      await onChanged();
    }
    setBusy(false);
  }

  async function addMember(teamId: string) {
    const userId = selected[teamId];
    const client = supabase;
    if (!client || !userId) return;
    setBusy(true);
    setError("");
    const { error: addError } = await client.from("team_members").insert({ team_id: teamId, user_id: userId });
    if (addError) setError(addError.message);
    else {
      setSelected((current) => ({ ...current, [teamId]: "" }));
      setNotice("Membre ajouté à l’équipe.");
      await refresh();
      await onChanged();
    }
    setBusy(false);
  }

  async function removeMember(teamId: string, userId: string, email: string) {
    if (!window.confirm(`Retirer ${email} de cette équipe ?`)) return;
    const client = supabase;
    if (!client) return;
    setBusy(true);
    setError("");
    const { error: removeError } = await client.from("team_members").delete().eq("team_id", teamId).eq("user_id", userId);
    if (removeError) setError(removeError.message);
    else {
      setNotice("Membre retiré de l’équipe. Son accès général à l’événement reste inchangé.");
      await refresh();
      await onChanged();
    }
    setBusy(false);
  }

  const memberById = new Map(members.map((member) => [member.user_id, member]));
  const countForTeam = (teamId: string) => links.filter((link) => link.team_id === teamId).length;

  return <div className="teams-page">
    <section className="teams-page-intro">
      <div className="teams-page-mark"><Users size={20} /></div>
      <div><span className="teams-eyebrow">STRUCTURE DU COMITÉ</span><h2>Équipes de l’événement</h2><p>Les équipes et leurs affectations sont désormais enregistrées dans Supabase.</p></div>
      <button className="teams-refresh" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualiser</button>
    </section>

    {canManage && <section className="teams-panel">
      <div className="teams-panel-heading"><div><span className="teams-eyebrow">NOUVELLE ÉQUIPE</span><h3>Ajouter une équipe</h3></div></div>
      <form className="teams-create-form" onSubmit={createTeam}>
        <label><span>Nom</span><input required maxLength={90} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. Accueil et orientation" /></label>
        <label><span>Description</span><input maxLength={240} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Responsabilités principales" /></label>
        <label><span>Couleur</span><select value={color} onChange={(event) => setColor(event.target.value)}>{colorOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <button className="teams-action-button" disabled={busy}><Plus size={16} />Créer</button>
      </form>
    </section>}

    {notice && <p className="teams-feedback success" role="status"><Check size={15} />{notice}</p>}
    {error && <p className="teams-feedback error" role="alert">{error}</p>}

    {loading ? <div className="teams-empty">Chargement des équipes…</div> : teams.length ? <div className="teams-live-grid">
      {teams.map((team) => {
        const teamLinks = links.filter((link) => link.team_id === team.id);
        const availableMembers = members.filter((member) => !teamLinks.some((link) => link.user_id === member.user_id));
        return <article className="teams-live-card" key={team.id}>
          <div className="teams-live-card-top"><span className={`team-mark ${team.color}`}>{team.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("")}</span><span className="teams-live-count">{teamLinks.length} membre{teamLinks.length === 1 ? "" : "s"}</span></div>
          <h3>{team.name}</h3>
          <p className="teams-live-description">{team.description || "Aucune description renseignée."}</p>
          {canManage ? <div className="teams-assignment">
            <span className="teams-eyebrow">AFFECTER DES MEMBRES</span>
            {teamLinks.length > 0 && <div className="teams-member-list">{teamLinks.map((link) => {
              const member = memberById.get(link.user_id);
              return <div className="teams-member-row" key={link.user_id}><span className="teams-member-avatar">{(member?.email || "?").slice(0, 1).toUpperCase()}</span><span className="teams-member-name">{member?.email || "Compte membre"}<small>{roleLabels[member?.role ?? ""] || member?.role}</small></span><button className="teams-remove-member" disabled={busy} onClick={() => void removeMember(team.id, link.user_id, member?.email || "ce membre")} aria-label="Retirer ce membre">×</button></div>;
            })}</div>}
            {availableMembers.length ? <div className="teams-add-member"><select aria-label={`Choisir un membre pour ${team.name}`} value={selected[team.id] || ""} onChange={(event) => setSelected((current) => ({ ...current, [team.id]: event.target.value }))}><option value="">Choisir un membre…</option>{availableMembers.map((member) => <option key={member.user_id} value={member.user_id}>{member.email} · {roleLabels[member.role] || member.role}</option>)}</select><button className="teams-add-button" disabled={busy || !selected[team.id]} onClick={() => void addMember(team.id)} aria-label="Ajouter le membre"><Plus size={16} /></button></div> : <p className="teams-no-members">Tous les membres sont déjà affectés à cette équipe.</p>}
          </div> : <div className="teams-read-members">{teamLinks.length ? `${teamLinks.length} membre${teamLinks.length === 1 ? "" : "s"} affecté${teamLinks.length === 1 ? "" : "s"}` : "Aucun membre affecté pour l’instant."}</div>}
        </article>;
      })}
    </div> : <section className="teams-empty-card"><Users size={22} /><strong>Aucune équipe créée</strong><span>Ajoute les équipes décidées par le comité ; leurs affectations seront partagées.</span></section>}
  </div>;
}
