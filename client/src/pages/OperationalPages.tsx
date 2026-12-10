import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Check, ClipboardList, PackageCheck, Plus, RefreshCw, Trash2, WalletCards } from "lucide-react";
import { supabase } from "@/lib/supabase";
import "./operational-pages.css";

type Team = { id: string; name: string };
type BaseProps = { eventId: string; canManage: boolean; userId: string };
type ProgramItem = { id: string; title: string; starts_at: string | null; ends_at: string | null; location: string; notes: string; status: string; team_id: string | null };
type LogisticsItem = { id: string; category: string; name: string; quantity: number | null; unit: string; status: string; notes: string; team_id: string | null };
type BudgetEntry = { id: string; direction: "expense" | "contribution"; category: string; description: string; amount_xof: number; entry_date: string | null };
const fr = (value: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value);
const statusLabels: Record<string, string> = { planned: "Prévu", ready: "Prêt", live: "En cours", done: "Terminé", cancelled: "Annulé", to_confirm: "À confirmer", in_progress: "En cours", blocked: "Bloqué" };
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "Horaire à définir";

function useTeams(eventId: string, userId: string, canManage: boolean) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [myIds, setMyIds] = useState<string[]>([]);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    void Promise.all([
      client.from("teams").select("id,name").eq("event_id", eventId).order("name"),
      client.from("team_members").select("team_id").eq("user_id", userId),
    ]).then(([teamResult, memberResult]) => {
      if (!active) return;
      setTeams((teamResult.data ?? []) as Team[]);
      setMyIds((memberResult.data ?? []).map((item) => (item as { team_id: string }).team_id));
    });
    return () => { active = false; };
  }, [eventId, userId, canManage]);
  return { teams, eligible: canManage ? teams : teams.filter((team) => myIds.includes(team.id)) };
}

function Feedback({ error, notice }: { error: string; notice: string }) {
  return <>{error && <p className="op-feedback error" role="alert">{error}</p>}{notice && <p className="op-feedback success" role="status">{notice}</p>}</>;
}

export function ProgramPage({ eventId, canManage, userId }: BaseProps) {
  const [items, setItems] = useState<ProgramItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [teamId, setTeamId] = useState("");
  const { teams } = useTeams(eventId, userId, canManage);
  const refresh = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("program_items").select("id,title,starts_at,ends_at,location,notes,status,team_id").eq("event_id", eventId).order("sort_order").order("starts_at", { ascending: true, nullsFirst: false });
    if (queryError) setError(queryError.message); else setItems((data ?? []) as ProgramItem[]);
    setLoading(false);
  }, [eventId]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || busy) return;
    setBusy(true); setError(""); setNotice("");
    const startsAt = date && time ? new Date(`${date}T${time}`).toISOString() : null;
    const { error: insertError } = await supabase.from("program_items").insert({ event_id: eventId, title: title.trim(), starts_at: startsAt, location: location.trim(), notes: notes.trim(), team_id: teamId || null, sort_order: items.length });
    if (insertError) setError(insertError.message); else { setTitle(""); setDate(""); setTime(""); setLocation(""); setNotes(""); setTeamId(""); setNotice("Séquence enregistrée dans le programme partagé."); await refresh(); }
    setBusy(false);
  }
  async function updateStatus(item: ProgramItem, status: string) {
    if (!supabase || busy) return; setBusy(true); setError("");
    const { error: updateError } = await supabase.from("program_items").update({ status }).eq("event_id", eventId).eq("id", item.id);
    if (updateError) setError(updateError.message); else await refresh(); setBusy(false);
  }
  async function remove(item: ProgramItem) {
    if (!canManage || !window.confirm(`Supprimer « ${item.title} » du programme ?`) || !supabase) return;
    setBusy(true); const { error: removeError } = await supabase.from("program_items").delete().eq("event_id", eventId).eq("id", item.id);
    if (removeError) setError(removeError.message); else { setNotice("Séquence supprimée."); await refresh(); } setBusy(false);
  }
  return <div className="op-page"><section className="op-header"><span className="op-icon"><CalendarDays size={20} /></span><div><small>PROGRAMME PARTAGÉ</small><h2>Déroulé de l’événement</h2><p>Les horaires, lieux et responsables sont enregistrés par événement.</p></div><button className="op-refresh" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> Actualiser</button></section>
    {canManage && <form className="op-form" onSubmit={add}><h3>Ajouter une séquence</h3><div className="op-fields"><label>Titre<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Accueil des délégations" /></label><label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label>Heure<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label><label>Lieu<input maxLength={160} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Site / espace" /></label><label>Équipe<select value={teamId} onChange={(e) => setTeamId(e.target.value)}><option value="">Aucune équipe</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="op-wide">Notes<textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label></div><button className="op-primary" disabled={busy}><Plus size={15} />{busy ? "Enregistrement…" : "Ajouter au programme"}</button></form>}
    <Feedback error={error} notice={notice}/><section className="op-list"><header><div><small>SÉQUENCES</small><h3>{items.length} élément{items.length === 1 ? "" : "s"}</h3></div><span className="op-shared">Données partagées</span></header>{loading ? <p className="op-empty">Chargement du programme…</p> : items.length ? items.map((item) => <article className="op-row" key={item.id}><span className="op-time">{dateLabel(item.starts_at)}</span><div className="op-row-main"><strong>{item.title}</strong><span>{[item.location, teams.find((team) => team.id === item.team_id)?.name, item.notes].filter(Boolean).join(" · ") || "Aucun détail supplémentaire"}</span></div><select className="op-status" disabled={busy || !canManage} value={item.status} onChange={(e) => void updateStatus(item, e.target.value)}><option value="planned">Prévu</option><option value="ready">Prêt</option><option value="live">En cours</option><option value="done">Terminé</option><option value="cancelled">Annulé</option></select>{canManage && <button className="op-delete" onClick={() => void remove(item)} disabled={busy} aria-label="Supprimer la séquence"><Trash2 size={15}/></button>}</article>) : <p className="op-empty">Aucune séquence enregistrée. Ajoute les horaires validés par le comité.</p>}</section></div>;
}

export function LogisticsPage({ eventId, canManage, userId }: BaseProps) {
  const [items, setItems] = useState<LogisticsItem[]>([]); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [name, setName] = useState(""); const [category, setCategory] = useState(""); const [quantity, setQuantity] = useState(""); const [unit, setUnit] = useState(""); const [notes, setNotes] = useState(""); const [teamId, setTeamId] = useState(""); const { teams, eligible } = useTeams(eventId, userId, canManage);
  const refresh = useCallback(async () => { if (!supabase) return; setLoading(true); setError(""); const { data, error: qError } = await supabase.from("logistics_items").select("id,category,name,quantity,unit,status,notes,team_id").eq("event_id", eventId).order("category").order("name"); if (qError) setError(qError.message); else setItems((data ?? []) as LogisticsItem[]); setLoading(false); }, [eventId]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function add(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!supabase || busy) return; setBusy(true); setError(""); setNotice(""); const { error: iError } = await supabase.from("logistics_items").insert({ event_id: eventId, name: name.trim(), category: category.trim() || "Général", quantity: quantity ? Number(quantity) : null, unit: unit.trim(), notes: notes.trim(), team_id: teamId || null }); if (iError) setError(iError.message); else { setName(""); setCategory(""); setQuantity(""); setUnit(""); setNotes(""); setTeamId(""); setNotice("Besoin logistique enregistré."); await refresh(); } setBusy(false); }
  async function update(item: LogisticsItem, status: string) { if (!supabase || busy) return; setBusy(true); setError(""); const { error: uError } = await supabase.from("logistics_items").update({ status }).eq("event_id", eventId).eq("id", item.id); if (uError) setError(uError.message); else await refresh(); setBusy(false); }
  async function remove(item: LogisticsItem) { if (!window.confirm(`Supprimer « ${item.name} » ?`) || !supabase) return; setBusy(true); const { error: dError } = await supabase.from("logistics_items").delete().eq("event_id", eventId).eq("id", item.id); if (dError) setError(dError.message); else { setNotice("Besoin supprimé."); await refresh(); } setBusy(false); }
  const canAdd = canManage || eligible.length > 0;
  return <div className="op-page"><section className="op-header"><span className="op-icon"><PackageCheck size={20}/></span><div><small>LOGISTIQUE PARTAGÉE</small><h2>Besoins et préparation du site</h2><p>Suivi des besoins avec les équipes référentes. Aucun faux taux d’avancement.</p></div><button className="op-refresh" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15}/> Actualiser</button></section>
    {canAdd && <form className="op-form" onSubmit={add}><h3>Ajouter un besoin</h3><div className="op-fields"><label>Besoin<input required maxLength={160} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Chaises pour l’espace accueil" /></label><label>Catégorie<input maxLength={80} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Mobilier, eau…" /></label><label>Quantité<input type="number" min="0" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label><label>Unité<input maxLength={30} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pièces, litres…" /></label><label>Équipe<select required={!canManage} value={teamId} onChange={(e) => setTeamId(e.target.value)}><option value="">{canManage ? "Sans équipe" : "Choisir mon équipe"}</option>{eligible.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="op-wide">Notes<textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label></div><button className="op-primary" disabled={busy || (!canManage && !eligible.length)}><Plus size={15}/>{busy ? "Enregistrement…" : "Ajouter le besoin"}</button></form>}
    <Feedback error={error} notice={notice}/><section className="op-list"><header><div><small>INVENTAIRE OPÉRATIONNEL</small><h3>{items.length} besoin{items.length === 1 ? "" : "s"}</h3></div><span className="op-shared">{items.filter((i) => i.status === "ready").length} prêt{items.filter((i) => i.status === "ready").length === 1 ? "" : "s"}</span></header>{loading ? <p className="op-empty">Chargement des besoins…</p> : items.length ? items.map((item) => { const editable = canManage || (!!item.team_id && eligible.some((team) => team.id === item.team_id)); return <article className="op-row" key={item.id}><span className="op-category">{item.category}</span><div className="op-row-main"><strong>{item.name}</strong><span>{[item.quantity != null ? `${fr(item.quantity)} ${item.unit}`.trim() : "Quantité à préciser", teams.find((team) => team.id === item.team_id)?.name, item.notes].filter(Boolean).join(" · ")}</span></div><select className="op-status" disabled={busy || !editable} value={item.status} onChange={(e) => void update(item, e.target.value)}><option value="to_confirm">À confirmer</option><option value="in_progress">En cours</option><option value="ready">Prêt</option><option value="blocked">Bloqué</option></select>{editable && <button className="op-delete" disabled={busy} onClick={() => void remove(item)} aria-label="Supprimer le besoin"><Trash2 size={15}/></button>}</article>; }) : <p className="op-empty">Aucun besoin logistique saisi. Seuls les éléments renseignés par les équipes apparaîtront ici.</p>}</section></div>;
}

export function BudgetPage({ eventId, canManage, userId }: BaseProps) {
  const [items, setItems] = useState<BudgetEntry[]>([]); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [direction, setDirection] = useState<"expense" | "contribution">("expense"); const [category, setCategory] = useState(""); const [description, setDescription] = useState(""); const [amount, setAmount] = useState(""); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const refresh = useCallback(async () => { if (!supabase) return; setLoading(true); setError(""); const { data, error: qError } = await supabase.from("budget_entries").select("id,direction,category,description,amount_xof,entry_date").eq("event_id", eventId).order("entry_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }); if (qError) setError(qError.message); else setItems((data ?? []) as BudgetEntry[]); setLoading(false); }, [eventId]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function add(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!supabase || busy) return; setBusy(true); setError(""); setNotice(""); const { error: iError } = await supabase.from("budget_entries").insert({ event_id: eventId, direction, category: category.trim(), description: description.trim(), amount_xof: Math.round(Number(amount)), entry_date: date || null, recorded_by: userId }); if (iError) setError(iError.message); else { setCategory(""); setDescription(""); setAmount(""); setNotice("Écriture enregistrée dans le budget partagé."); await refresh(); } setBusy(false); }
  async function remove(item: BudgetEntry) { if (!window.confirm("Supprimer cette écriture budgétaire ?") || !supabase) return; setBusy(true); const { error: dError } = await supabase.from("budget_entries").delete().eq("event_id", eventId).eq("id", item.id); if (dError) setError(dError.message); else { setNotice("Écriture supprimée."); await refresh(); } setBusy(false); }
  const expenses = items.filter((item) => item.direction === "expense").reduce((sum, item) => sum + Number(item.amount_xof), 0);
  const contributions = items.filter((item) => item.direction === "contribution").reduce((sum, item) => sum + Number(item.amount_xof), 0);
  return <div className="op-page"><section className="op-header"><span className="op-icon"><WalletCards size={20}/></span><div><small>BUDGET PARTAGÉ · FCFA</small><h2>Suivi des dépenses et contributions</h2><p>Montants saisis par la coordination, sans données de démonstration.</p></div><button className="op-refresh" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15}/> Actualiser</button></section>
    {canManage && <form className="op-form" onSubmit={add}><h3>Ajouter une écriture</h3><div className="op-fields"><label>Type<select value={direction} onChange={(e) => setDirection(e.target.value as "expense" | "contribution")}><option value="expense">Dépense</option><option value="contribution">Contribution / recette</option></select></label><label>Catégorie<input required maxLength={100} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ex. Restauration" /></label><label>Montant (FCFA)<input type="number" required min="0" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></label><label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label className="op-wide">Description<textarea maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></label></div><button className="op-primary" disabled={busy}><Plus size={15}/>{busy ? "Enregistrement…" : "Enregistrer"}</button></form>}
    <div className="op-money-grid"><div><span>Dépenses saisies</span><strong>{fr(expenses)} FCFA</strong></div><div><span>Contributions saisies</span><strong>{fr(contributions)} FCFA</strong></div><div><span>Solde net des écritures</span><strong>{fr(contributions - expenses)} FCFA</strong></div></div>
    <Feedback error={error} notice={notice}/><section className="op-list"><header><div><small>JOURNAL DES ÉCRITURES</small><h3>{items.length} ligne{items.length === 1 ? "" : "s"}</h3></div><span className="op-shared">Accès coordination</span></header>{loading ? <p className="op-empty">Chargement du budget…</p> : items.length ? items.map((item) => <article className="op-row" key={item.id}><span className={`op-category ${item.direction}`}>{item.direction === "expense" ? "Dépense" : "Contribution"}</span><div className="op-row-main"><strong>{item.category}</strong><span>{[item.description, item.entry_date ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${item.entry_date}T12:00:00`)) : "Date non précisée"].filter(Boolean).join(" · ")}</span></div><strong className={item.direction === "expense" ? "op-expense" : "op-income"}>{item.direction === "expense" ? "−" : "+"}{fr(Number(item.amount_xof))} FCFA</strong>{canManage && <button className="op-delete" disabled={busy} onClick={() => void remove(item)} aria-label="Supprimer l’écriture"><Trash2 size={15}/></button>}</article>) : <p className="op-empty">Aucune écriture budgétaire. Les chiffres ne seront affichés qu’après saisie réelle par la coordination.</p>}</section>
    {!canManage && <p className="op-empty">Le budget est réservé aux propriétaires et coordinateurs de l’événement.</p>}</div>;
}
