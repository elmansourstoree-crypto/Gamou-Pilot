import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Download,
  Ellipsis,
  Filter,
  HandHeart,
  LayoutDashboard,
  MapPin,
  Menu,
  PackageCheck,
  Plus,
  Search,
  Sparkles,
  Truck,
  Trash2,
  Users,
  UserPlus,
  WalletCards,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase, type GamouEvent } from "@/lib/supabase";
import MembersPage from "./MembersPage";
import TeamsPage from "./TeamsPage";
import { ProgramPage as SharedProgramPage, LogisticsPage as SharedLogisticsPage, BudgetPage as SharedBudgetPage } from "./OperationalPages";
import "./gamou-dashboard.css";
import "./gamou-redesign.css";

type Section = "overview" | "program" | "teams" | "tasks" | "participants" | "logistics" | "budget" | "members";
type TaskStatus = "Terminé" | "En cours" | "À faire" | "Bloqué";
type TaskPriority = "Urgente" | "Haute" | "Moyenne" | "Basse";
type Task = { id: string; title: string; details: string; teamId: string | null; team: string; due: string; priority: TaskPriority; status: TaskStatus };
type TeamOption = { id: string; name: string };
type DbTask = { id: string; title: string; details: string; team_id: string | null; due_at: string | null; priority: "low" | "medium" | "high" | "urgent"; status: "todo" | "in_progress" | "blocked" | "done" };
const dbStatusToLabel: Record<DbTask["status"], TaskStatus> = { todo: "À faire", in_progress: "En cours", blocked: "Bloqué", done: "Terminé" };
const labelToDbStatus: Record<TaskStatus, DbTask["status"]> = { "À faire": "todo", "En cours": "in_progress", "Bloqué": "blocked", "Terminé": "done" };
const dbPriorityToLabel: Record<DbTask["priority"], TaskPriority> = { low: "Basse", medium: "Moyenne", high: "Haute", urgent: "Urgente" };
const labelToDbPriority: Record<TaskPriority, DbTask["priority"]> = { Basse: "low", Moyenne: "medium", Haute: "high", Urgente: "urgent" };
type NavItem = { id: Section; label: string; icon: typeof LayoutDashboard };

const navGroups: { label: string; items: NavItem[] }[] = [
  { label: "PILOTAGE", items: [
    { id: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
    { id: "program", label: "Programme", icon: CalendarDays },
    { id: "teams", label: "Équipes", icon: Users },
    { id: "tasks", label: "Tâches", icon: ClipboardList },
  ] },
  { label: "OPÉRATIONS", items: [
    { id: "participants", label: "Accueil & comptage", icon: HandHeart },
    { id: "logistics", label: "Logistique", icon: Truck },
  ] },
  { label: "FINANCES", items: [
    { id: "budget", label: "Budget", icon: WalletCards },
  ] },
  { label: "ADMINISTRATION", items: [
    { id: "members", label: "Membres", icon: UserPlus },
  ] },
];

function BrandMark() {
  return <div className="brand-lockup"><div className="brand-mark" aria-hidden="true"><span>G</span><i /></div><div><strong>gamou<span>pilot</span></strong><small>ESPACE ORGANISATEUR</small></div></div>;
}

function ProgressBar({ value, tone = "green" }: { value: number; tone?: string }) {
  return <div className={`progress-track ${tone}`}><span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
}

function StatusPill({ status }: { status: string }) {
  const className = status === "Terminé" || status === "En cours" || status === "Prêt bientôt" ? "positive" : status === "Bloqué" || status === "À confirmer" ? "warning" : status === "À suivre" ? "neutral" : "blue";
  return <span className={`status-pill ${className}`}><span className="status-dot" />{status}</span>;
}

function Panel({ title, subtitle, action, children, className = "" }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>;
}

function EmptySearch({ label }: { label: string }) {
  return <div className="empty-state"><Search size={20} /><p>Aucun résultat pour « {label} »</p><span>Essayez un autre terme de recherche.</span></div>;
}

export default function Home({ event, userEmail, userId, onSignOut }: { event: GamouEvent; userEmail: string; userId: string; onSignOut: () => Promise<unknown> }) {
  const [active, setActive] = useState<Section>("overview");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [myTeamIds, setMyTeamIds] = useState<string[]>([]);
  const [operationalLoading, setOperationalLoading] = useState(true);
  const [operationalError, setOperationalError] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [guestCount, setGuestCount] = useState(0);
  const [guestCountLoading, setGuestCountLoading] = useState(true);
  const [counterBusy, setCounterBusy] = useState(false);
  const [counterError, setCounterError] = useState("");
  const [search, setSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState("Toutes");
  const [modal, setModal] = useState<"task" | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDetails, setTaskDetails] = useState("");
  const [taskTeamId, setTaskTeamId] = useState("");
  const [taskDue, setTaskDue] = useState(event.event_date);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("Moyenne");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const canManageAllTasks = event.role === "owner" || event.role === "coordinator";
  const eligibleTeams = canManageAllTasks ? teams : teams.filter((team) => myTeamIds.includes(team.id));

  const refreshOperationalData = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    const [teamResult, taskResult, membershipResult] = await Promise.all([
      client.from("teams").select("id,name").eq("event_id", event.id).order("name", { ascending: true }),
      client.from("tasks").select("id,title,details,team_id,due_at,priority,status").eq("event_id", event.id).order("created_at", { ascending: false }),
      client.from("team_members").select("team_id").eq("user_id", userId),
    ]);
    const errors = [teamResult.error, taskResult.error, membershipResult.error].filter(Boolean);
    if (errors.length) setOperationalError(errors.map((entry) => entry?.message).join(" · "));
    else setOperationalError("");
    const loadedTeams = (teamResult.data ?? []) as TeamOption[];
    setTeams(loadedTeams);
    const teamNames = new Map(loadedTeams.map((team) => [team.id, team.name]));
    const rows = (taskResult.data ?? []) as DbTask[];
    setTasks(rows.map((row) => ({
      id: row.id,
      title: row.title,
      details: row.details,
      teamId: row.team_id,
      team: row.team_id ? teamNames.get(row.team_id) ?? "Équipe" : "Sans équipe",
      due: row.due_at ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(row.due_at)) : "—",
      priority: dbPriorityToLabel[row.priority],
      status: dbStatusToLabel[row.status],
    })));
    setMyTeamIds([...(new Set((membershipResult.data ?? []).map((row) => (row as { team_id: string }).team_id))) ]);
    setOperationalLoading(false);
  }, [event.id, userId]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (!active) return;
      await refreshOperationalData();
    };
    void refresh();
    const intervalId = window.setInterval(() => void refresh(), 15000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(intervalId); window.removeEventListener("focus", refresh); };
  }, [refreshOperationalData]);

  function openModal() {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setModal("task");
  }

  function closeModal() {
    setModal(null);
    requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if (event.key === "Escape") {
        if (modal) closeModal();
        else if (noticeOpen) setNoticeOpen(false);
        else if (mobileOpen) setMobileOpen(false);
      }
      if (event.key === "Tab" && modal) {
        const dialog = document.querySelector<HTMLElement>(".form-modal");
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [modal, noticeOpen, mobileOpen]);

  useEffect(() => {
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [modal]);

  const today = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const eventDay = new Date(`${event.event_date}T12:00:00`);
  const todayStart = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const daysUntilEvent = Math.max(0, Math.ceil((eventDay.getTime() - todayStart.getTime()) / 86_400_000));
  const countdownLabel = daysUntilEvent === 0 ? "C’est aujourd’hui" : `J−${daysUntilEvent}`;
  const sectionTitle = navGroups.flatMap((group) => group.items).find((item) => item.id === active)?.label ?? "Vue d’ensemble";
  const searchValue = search.trim().toLocaleLowerCase("fr");
  const filteredTasks = useMemo(() => tasks.filter((task) => {
    const matchesText = !searchValue || `${task.title} ${task.team} ${task.status}`.toLocaleLowerCase("fr").includes(searchValue);
    const matchesStatus = taskFilter === "Toutes" || task.status === taskFilter;
    return matchesText && matchesStatus;
  }), [tasks, searchValue, taskFilter]);
  const completedTasks = tasks.filter((task) => task.status === "Terminé").length;
  const taskCompletion = Math.round((completedTasks / Math.max(tasks.length, 1)) * 100);
  const checkedIn = guestCount;
  const activeTaskCount = tasks.filter((task) => task.status !== "Terminé").length;
  const visibleNavGroups = navGroups.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.id !== "members" || ["owner", "coordinator"].includes(event.role)),
  })).filter((group) => group.items.length > 0);

  function changeSection(section: Section) {
    setActive(section);
    setMobileOpen(false);
    setSearch("");
  }

  async function createTask(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const client = supabase;
    if (!client || !taskTitle.trim() || taskBusy) return;
    if (!canManageAllTasks && !myTeamIds.includes(taskTeamId)) {
      setTaskError("Tu dois être affecté à l’équipe choisie pour créer une tâche.");
      return;
    }
    setTaskBusy(true);
    setTaskError("");
    const { error } = await client.from("tasks").insert({
      event_id: event.id,
      team_id: taskTeamId || null,
      title: taskTitle.trim(),
      details: taskDetails.trim(),
      due_at: taskDue ? new Date(`${taskDue}T12:00:00`).toISOString() : null,
      priority: labelToDbPriority[taskPriority],
      status: "todo",
      created_by: userId,
    });
    if (error) setTaskError(error.message);
    else {
      setTaskTitle("");
      setTaskDetails("");
      setTaskTeamId("");
      setTaskDue(event.event_date);
      setTaskPriority("Moyenne");
      setModal(null);
      await refreshOperationalData();
    }
    setTaskBusy(false);
  }

  async function adjustGuestCount(delta: -1 | 1) {
    if (!supabase || counterBusy) return;
    setCounterBusy(true);
    setCounterError("");
    try {
      const { data, error } = await supabase.rpc("adjust_guest_count", { p_event_id: event.id, p_delta: delta });
      if (error) setCounterError(error.message);
      else setGuestCount(Number(data ?? 0));
    } catch (cause) {
      setCounterError(cause instanceof Error ? cause.message : "Impossible de mettre à jour le compteur.");
    } finally {
      setCounterBusy(false);
    }
  }

  async function advanceTask(task: Task) {
    const client = supabase;
    if (!client || taskBusy || (!canManageAllTasks && (!task.teamId || !myTeamIds.includes(task.teamId)))) return;
    const order: TaskStatus[] = ["À faire", "En cours", "Bloqué", "Terminé"];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    setTaskBusy(true);
    setTaskError("");
    const { error } = await client.from("tasks").update({ status: labelToDbStatus[next] }).eq("event_id", event.id).eq("id", task.id);
    if (error) setTaskError(error.message);
    else await refreshOperationalData();
    setTaskBusy(false);
  }

  async function deleteTask(task: Task) {
    if (!canManageAllTasks || !window.confirm(`Supprimer la tâche « ${task.title} » ?`)) return;
    const client = supabase;
    if (!client) return;
    setTaskBusy(true);
    setTaskError("");
    const { error } = await client.from("tasks").delete().eq("event_id", event.id).eq("id", task.id);
    if (error) setTaskError(error.message);
    else await refreshOperationalData();
    setTaskBusy(false);
  }

  function exportSummary() {
    const rows = [["Type", "Élément", "Équipe", "Échéance", "Priorité / statut"],
      ...tasks.map((task) => ["Tâche (locale)", task.title, task.team, task.due, `${task.priority} · ${task.status}`])];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "gamou-pilot-suivi.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function renderContent() {
    if (active === "overview") return <Overview tasks={tasks} filteredTasks={filteredTasks} taskCompletion={taskCompletion} activeTaskCount={activeTaskCount} checkedIn={checkedIn} countdownLabel={countdownLabel} onOpenTasks={() => changeSection("tasks")} onOpenBudget={() => changeSection("budget")} onOpenProgram={() => changeSection("program")} onAdvanceTask={advanceTask} />;
    if (active === "tasks") return <TasksPage tasks={filteredTasks} filter={taskFilter} setFilter={setTaskFilter} search={search} onAdvance={advanceTask} onDelete={deleteTask} onAdd={openModal} canManageAll={canManageAllTasks} myTeamIds={myTeamIds} busy={taskBusy} />;
    if (active === "teams") return <TeamsPage eventId={event.id} canManage={canManageAllTasks} onChanged={refreshOperationalData} />;
    if (active === "program") return <SharedProgramPage eventId={event.id} userId={userId} canManage={canManageAllTasks} />;
    if (active === "participants") return <ParticipantsPage event={event} count={guestCount} loading={guestCountLoading} busy={counterBusy} error={counterError} onAdjust={adjustGuestCount} />;
    if (active === "logistics") return <SharedLogisticsPage eventId={event.id} userId={userId} canManage={canManageAllTasks} />;
    if (active === "members") return <MembersPage eventId={event.id} canInviteCoordinator={event.role === "owner"} />;
    return <SharedBudgetPage eventId={event.id} userId={userId} canManage={canManageAllTasks} />;
  }

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const refreshCount = async () => {
      const { data, error } = await client.from("guest_counts").select("arrived_count").eq("event_id", event.id).maybeSingle();
      if (!active) return;
      if (error) setCounterError(error.message);
      else {
        setCounterError("");
        setGuestCount(Number(data?.arrived_count ?? 0));
      }
      setGuestCountLoading(false);
    };
    void refreshCount();
    const intervalId = window.setInterval(() => void refreshCount(), 8000);
    const onFocus = () => void refreshCount();
    window.addEventListener("focus", onFocus);
    return () => { active = false; window.clearInterval(intervalId); window.removeEventListener("focus", onFocus); };
  }, [event.id]);

  return (
    <div className="gp-shell">
      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-top"><BrandMark /><button className="mobile-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu"><X size={18} /></button></div>
        <div className="event-switch"><div className="event-avatar">K</div><div className="event-copy"><span>ÉDITION ACTIVE</span><strong>{event.name}</strong><small>{event.location}</small></div><ChevronDown size={15} /></div>
        <nav id="primary-navigation" className="side-nav" aria-label="Navigation principale">
          {visibleNavGroups.map((group) => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={`nav-link ${active === item.id ? "active" : ""}`} aria-current={active === item.id ? "page" : undefined} onClick={() => changeSection(item.id)}><Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.id === "tasks" && <span className="nav-count">{activeTaskCount}</span>}</button>;
          })}</div>)}
        </nav>
        <div className="sidebar-bottom"><div className="local-note"><span className="local-dot" /><div><strong>Données partagées</strong><small>Tâches · équipes · compteur</small></div></div><div className="sidebar-user"><div className="user-avatar">{userEmail.slice(0, 1).toUpperCase() || "G"}</div><div><strong>{userEmail || "Membre connecté"}</strong><small>{event.role === "owner" ? "Propriétaire de l’événement" : event.role}</small></div><Ellipsis size={19} /></div></div>
      </aside>
      {mobileOpen && <button className="mobile-scrim" aria-label="Fermer la navigation" onClick={() => setMobileOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu" aria-expanded={mobileOpen} aria-controls="primary-navigation"><Menu size={20} /></button>
          <div className="breadcrumb"><span>{event.name}</span><span className="crumb-sep">/</span><strong>{sectionTitle}</strong></div>
          <div className="topbar-actions"><label className="global-search"><Search size={17} /><input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher…" aria-label="Rechercher dans le module" /><kbd>⌘ K</kbd></label><button className={`icon-button notification-button ${noticeOpen ? "selected" : ""}`} aria-label="Notifications" onClick={() => setNoticeOpen((open) => !open)}><Bell size={18} /><i /></button><div className="topbar-divider" /><button className="top-user" aria-label="Se déconnecter" onClick={() => void onSignOut()} title="Se déconnecter"><span className="user-avatar small">{userEmail.slice(0, 1).toUpperCase() || "G"}</span><ChevronDown size={15} /></button></div>
          {noticeOpen && <div className="notification-popover"><div className="popover-head"><strong>À surveiller</strong><span>2 alertes</span></div><div className="notice-row"><span className="notice-icon warning"><Clock3 size={16} /></span><div><strong>Point d’eau à confirmer</strong><small>Logistique · échéance demain</small></div></div><div className="notice-row"><span className="notice-icon blue"><Users size={16} /></span><div><strong>Brief bénévoles à planifier</strong><small>Coordination · 12 déc.</small></div></div></div>}
        </header>

        <div className="page-content">
          <div className="page-title-row"><div><div className="eyebrow"><span className="eyebrow-line" />ESPACE DE COORDINATION</div><h1>{active === "overview" ? "Vue d’ensemble" : sectionTitle}</h1><p className="page-intro">{active === "overview" ? "Le point clair sur vos préparatifs, vos équipes et les prochaines étapes." : pageDescription(active)}</p></div><div className="title-actions"><div className="date-chip"><CalendarDays size={15} /><span>{today}</span></div><button className="button button-outline export-button" onClick={exportSummary}><Download size={16} /><span>Exporter</span></button><button className="button button-primary" onClick={() => active === "participants" ? void adjustGuestCount(1) : openModal()}><Plus size={17} /><span>{active === "participants" ? "Compter une arrivée" : "Nouvelle tâche"}</span></button></div></div>
          {operationalError && <div className="note-strip" role="alert"><Sparkles size={17} /><span><strong>Erreur de synchronisation :</strong> {operationalError}</span></div>}
          {taskError && <div className="note-strip" role="alert"><Sparkles size={17} /><span><strong>Modification non enregistrée :</strong> {taskError}</span></div>}
          {operationalLoading && <div className="note-strip" role="status"><Sparkles size={17} /><span>Chargement des tâches et équipes depuis l’espace partagé…</span></div>}
          {active === "overview" && <section className="event-hero" aria-label="Présentation de l’événement">
            <div className="event-hero-copy">
              <span className="hero-kicker"><i /> GAMOU · {event.location.toLocaleUpperCase("fr-FR")}</span>
              <h2>Une nuit de foi.<br /><em>Une organisation</em> qui rassemble.</h2>
              <p>Le comité et les équipes terrain, réunis autour de l’essentiel.</p>
              <div className="hero-event-meta"><span className="hero-countdown">{countdownLabel}</span><span className="hero-date"><strong>{new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(eventDay)}</strong><small>Jusqu’à l’aube</small></span><span className="hero-capacity"><Users size={15} /><span>Moins de 1 000 invités<br /><small>estimation du comité</small></span></span></div>
            </div>
            <div className="hero-visual" aria-label="Illustration abstraite du site de l’événement">
              <div className="hero-glow" /><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
              <div className="hero-platform"><div className="platform-grid" /><div className="hero-pavilion"><i /><b /><span /></div><div className="hero-path" /><span className="hero-node node-a"><i />ACCUEIL</span><span className="hero-node node-b"><i />ESPLANADE</span><span className="hero-node node-c"><i />ÉQUIPES</span></div>
              <div className="hero-visual-caption"><span>PLAN DU SITE</span><strong>À renseigner par le comité</strong></div>
            </div>
          </section>}
          {renderContent()}
          <footer className="page-footer"><span>Gamou Pilot <i>·</i> un espace pour mieux s’organiser, ensemble.</span><span><span className="footer-dot" />Tâches et équipes partagées · les autres modules restent à raccorder</span></footer>
        </div>
      </main>
      {modal && <div className="modal-backdrop" onMouseDown={(mouseEvent) => { if (mouseEvent.target === mouseEvent.currentTarget) closeModal(); }}><section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}><div className="modal-top"><div><span className="eyebrow"><span className="eyebrow-line" />TÂCHES PARTAGÉES</span><h2 id="modal-title">Ajouter une tâche</h2></div><button className="icon-button" onClick={closeModal} aria-label="Fermer"><X size={18} /></button></div><form onSubmit={createTask}><label className="form-field"><span>Intitulé de la tâche</span><input autoFocus required maxLength={90} value={taskTitle} onChange={(inputEvent) => setTaskTitle(inputEvent.target.value)} placeholder="Ex. Confirmer la réservation des tentes" /></label><label className="form-field"><span>Détails</span><textarea maxLength={1000} value={taskDetails} onChange={(inputEvent) => setTaskDetails(inputEvent.target.value)} placeholder="Informations utiles pour l’équipe" /></label><div className="form-grid"><label className="form-field"><span>Équipe responsable</span><select required={!canManageAllTasks} value={taskTeamId} onChange={(inputEvent) => setTaskTeamId(inputEvent.target.value)}><option value="">{canManageAllTasks ? "Sans équipe" : "Choisir une équipe"}</option>{eligibleTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label className="form-field"><span>Échéance</span><input type="date" value={taskDue} onChange={(inputEvent) => setTaskDue(inputEvent.target.value)} /></label></div><label className="form-field"><span>Priorité</span><select value={taskPriority} onChange={(inputEvent) => setTaskPriority(inputEvent.target.value as TaskPriority)}><option>Urgente</option><option>Haute</option><option>Moyenne</option><option>Basse</option></select></label>{taskError && <p className="modal-error" role="alert">{taskError}</p>}{!canManageAllTasks && !eligibleTeams.length && <p className="modal-note">Tu ne fais partie d’aucune équipe. Demande à la coordination de t’affecter avant de créer des tâches.</p>}<p className="modal-note">La tâche sera enregistrée dans l’espace Supabase partagé de l’événement.</p><div className="modal-actions"><button type="button" className="button button-outline" onClick={closeModal}>Annuler</button><button type="submit" className="button button-primary" disabled={taskBusy || (!canManageAllTasks && !eligibleTeams.length)}><Plus size={16} />{taskBusy ? "Enregistrement…" : "Créer la tâche"}</button></div></form></section></div>}
    </div>
  );
}

function pageDescription(section: Section) {
  const descriptions: Record<Section, string> = {
    overview: "Le point clair sur vos préparatifs, vos équipes et les prochaines étapes.",
    program: "Un déroulé partagé pour que chaque temps fort trouve sa place.",
    teams: "Des équipes identifiées, des responsabilités visibles, une coordination fluide.",
    tasks: "Les actions à mener, avec une échéance, un niveau de priorité et un responsable.",
    participants: "Un compteur d’arrivées partagé, sans registre nominatif.",
    logistics: "Matériel, espaces et services : gardez les besoins du site en vue.",
    budget: "Suivez l’enveloppe prévisionnelle, les dépenses et les contributions.",
    members: "Invitez les membres et attribuez-leur un niveau d’accès à l’événement.",
  };
  return descriptions[section];
}

function Overview({ tasks, filteredTasks, taskCompletion, activeTaskCount, checkedIn, countdownLabel, onOpenTasks, onOpenBudget, onOpenProgram, onAdvanceTask }: { tasks: Task[]; filteredTasks: Task[]; taskCompletion: number; activeTaskCount: number; checkedIn: number; countdownLabel: string; onOpenTasks: () => void; onOpenBudget: () => void; onOpenProgram: () => void; onAdvanceTask: (task: Task) => void }) {
  const cards = [
    { label: "Avant le rendez-vous", value: countdownLabel, note: "12 décembre · jusqu’à l’aube", icon: CalendarDays, tone: "green", trend: "Date communiquée", down: null },
    { label: "Invités arrivés", value: checkedIn.toLocaleString("fr-FR"), note: "Comptage agrégé · sans noms", icon: HandHeart, tone: "gold", trend: "Objectif < 1 000", down: null },
    { label: "Actions du comité", value: String(activeTaskCount).padStart(2, "0"), note: tasks.length ? `${tasks.filter((task) => task.status === "Bloqué").length} à débloquer` : "Aucune tâche saisie", icon: ClipboardCheck, tone: "blue", trend: tasks.length ? "Suivi partagé" : "À créer", down: null },
    { label: "Budget", value: "À saisir", note: "Aucun chiffre confirmé", icon: CircleDollarSign, tone: "violet", trend: "Non renseigné", down: null },
  ];
  const setupItems = ["Équipes & responsables", "Programme de la nuit", "Accueil & accès", "Ressources & budget"];
  return <>
    <div className="metrics-grid">{cards.map((card) => { const Icon = card.icon; return <article className="metric-card" key={card.label}><div className={`metric-icon ${card.tone}`}><Icon size={18} /></div><div className="metric-label">{card.label}</div><div className="metric-value">{card.value}</div><div className="metric-bottom"><span>{card.note}</span><span className="metric-trend subtle"><CircleDollarSign size={12} />{card.trend}</span></div></article>; })}</div>
    <div className="overview-grid">
      <Panel title="État de préparation" subtitle="Les éléments à compléter avant la soirée" action={<span className="period-tag"><span />POINT DE SITUATION</span>} className="progress-panel"><div className="setup-summary"><div className="setup-summary-mark"><Sparkles size={20} /></div><div><strong>On prépare le terrain, ensemble.</strong><p>Les données réelles apparaîtront ici au fur et à mesure que le comité les renseigne.</p></div></div><div className="setup-list">{setupItems.map((item) => <div className="setup-row" key={item}><span className="setup-row-icon"><Clock3 size={15} /></span><strong>{item}</strong><span className="setup-status">À renseigner</span></div>)}</div><div className="progress-foot"><span><span className="footer-dot" />Aucune donnée opérationnelle fictive</span><span>Édition du 12 déc. · 2026</span></div></Panel>
      <Panel title="Prochaines actions" subtitle="Ajoute les premières tâches décidées par le comité" action={<button className="text-action" onClick={onOpenTasks}>Voir le suivi <ArrowUpRight size={14} /></button>} className="next-panel"><div className="compact-task-list">{filteredTasks.length ? filteredTasks.slice(0, 4).map((task) => <div className="compact-task" key={task.id}><button className={`task-check ${task.status === "Terminé" ? "checked" : ""}`} onClick={() => onAdvanceTask(task)} aria-label={`Faire avancer la tâche : ${task.title}`}>{task.status === "Terminé" && <Check size={13} />}</button><div className="compact-task-main"><strong>{task.title}</strong><span>{task.team}</span></div><div className="compact-task-meta"><span className={`priority-dot ${task.priority.toLowerCase()}`} /><small>{task.due}</small></div></div>) : <div className="first-task-empty"><span className="empty-orbit"><ClipboardList size={20} /></span><strong>Le tableau est prêt pour vos décisions.</strong><span>Ajoute une première action avec un responsable et une échéance.</span><button className="button button-outline" onClick={onOpenTasks}>Ouvrir les tâches <ArrowUpRight size={14} /></button></div>}</div>{tasks.length > 0 && <div className="panel-bottom-note"><Clock3 size={14} /><span>{activeTaskCount} actions restent à suivre</span><button onClick={onOpenTasks}>Ouvrir le suivi</button></div>}</Panel>
    </div>
    <div className="lower-grid"><Panel title="Ressources & budget" subtitle="Pas de montant réel saisi pour le moment" action={<button className="text-action" onClick={onOpenBudget}>Préparer le budget <ArrowUpRight size={14} /></button>}><div className="module-placeholder"><span className="placeholder-icon"><CircleDollarSign size={20} /></span><div><strong>Construisons une vue claire des dépenses.</strong><p>Budget prévu, contributions reçues, engagements et justificatifs — chaque chiffre pourra être relié à une pièce.</p></div><button className="button button-outline" onClick={onOpenBudget}>Configurer</button></div></Panel><Panel title="Programme de la nuit" subtitle="Horaires et séquences à valider avec l’organisation" action={<button className="text-action" onClick={onOpenProgram}>Ouvrir le programme <ArrowUpRight size={14} /></button>}><div className="module-placeholder program-placeholder"><span className="placeholder-icon warm"><CalendarDays size={20} /></span><div><strong>Le déroulé du 12 décembre reste à renseigner.</strong><p>Ajoutez les temps forts, les lieux et les équipes responsables. Jusqu’à l’aube.</p></div><button className="button button-outline" onClick={onOpenProgram}>Préparer le programme</button></div></Panel></div>
  </>;
}
function TasksPage({ tasks, filter, setFilter, search, onAdvance, onDelete, onAdd, canManageAll, myTeamIds, busy }: { tasks: Task[]; filter: string; setFilter: (value: string) => void; search: string; onAdvance: (task: Task) => void; onDelete: (task: Task) => void; onAdd: () => void; canManageAll: boolean; myTeamIds: string[]; busy: boolean }) {
  const filters = ["Toutes", "À faire", "En cours", "Bloqué", "Terminé"];
  return <div className="module-stack"><div className="module-kpis"><div><span>Tâches partagées</span><strong>{tasks.length}</strong></div><div><span>En cours</span><strong>{tasks.filter((task) => task.status === "En cours").length}</strong></div><div><span>Bloquées</span><strong>{tasks.filter((task) => task.status === "Bloqué").length}</strong></div><button className="button button-primary" onClick={onAdd}><Plus size={16} />Nouvelle tâche</button></div><Panel title="Suivi opérationnel" subtitle="Données partagées avec les membres de l’événement. Cliquez sur le statut pour le faire évoluer." action={<span className="filter-label"><Filter size={14} />Filtrer</span>}><div className="filter-tabs">{filters.map((item) => <button key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div>{tasks.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>TÂCHE</th><th>ÉQUIPE</th><th>ÉCHÉANCE</th><th>PRIORITÉ</th><th>STATUT · CLIQUER POUR MODIFIER</th><th /></tr></thead><tbody>{tasks.map((task) => { const editable = canManageAll || (!!task.teamId && myTeamIds.includes(task.teamId)); return <tr key={task.id}><td><button disabled={!editable || busy} className={`task-check table-check ${task.status === "Terminé" ? "checked" : ""}`} onClick={() => void onAdvance(task)} aria-label={`Faire avancer la tâche : ${task.title}`}>{task.status === "Terminé" && <Check size={13} />}</button><strong>{task.title}</strong>{task.details && <small className="task-details-cell">{task.details}</small>}</td><td><span className="table-team">{task.team}</span></td><td>{task.due}</td><td><span className={`priority-label ${task.priority.toLowerCase()}`}><i className={`priority-dot ${task.priority.toLowerCase()}`} />{task.priority}</span></td><td><button disabled={!editable || busy} className="status-button" onClick={() => void onAdvance(task)} title={editable ? "Faire évoluer le statut" : "Seuls les responsables et membres de l’équipe peuvent modifier"}><StatusPill status={task.status} /></button></td><td>{canManageAll ? <button className="plain-icon-button" disabled={busy} onClick={() => void onDelete(task)} aria-label={`Supprimer la tâche ${task.title}`} title="Supprimer la tâche"><Trash2 size={15}/></button> : <span className="task-permission-hint">{editable ? "modifiable" : "lecture"}</span>}</td></tr>; })}</tbody></table></div> : <EmptySearch label={search || filter} />}<div className="table-caption"><span>Les changements sont enregistrés dans l’espace Supabase de l’événement.</span><span>{tasks.length} élément{tasks.length === 1 ? "" : "s"}</span></div></Panel></div>;
}

function ParticipantsPage({ event, count, loading, busy, error, onAdjust }: { event: GamouEvent; count: number; loading: boolean; busy: boolean; error: string; onAdjust: (delta: -1 | 1) => void }) {
  return <div className="module-stack guest-counter-page">
    <div className="event-day-card"><div className="event-day-icon"><CalendarDays size={21} /></div><div><span>{event.name}</span><strong>{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${event.event_date}T12:00:00`))} · jusqu’à l’aube</strong><small>{event.location} · compteur agrégé, sans registre nominatif</small></div><span className="status-pill positive"><span className="status-dot" />Partagé</span></div>
    <Panel title="Comptage des arrivées" subtitle="Un compteur agrégé, sans noms ni inscriptions individuelles." action={<span className="period-tag"><span />MODE COMPTEUR</span>} className="guest-counter-panel">
      <div className="guest-counter"><button className="counter-button" disabled={busy || loading || count === 0} onClick={() => onAdjust(-1)} aria-label="Retirer une arrivée">−</button><div className="counter-value"><span>ARRIVÉES COMPTÉES</span><strong>{loading ? "…" : count.toLocaleString("fr-FR")}</strong><small>compteur total · toutes entrées confondues</small></div><button className="counter-button add" disabled={busy || loading} onClick={() => onAdjust(1)} aria-label="Compter une arrivée"><Plus size={23} /></button></div>
      {error && <div className="counter-footnote" role="alert"><span className="local-dot" /><span>{error}</span></div>}
      <div className="counter-footnote"><span className="local-dot" /><span>{loading ? "Chargement du compteur partagé…" : "Compteur partagé avec les membres autorisés. Mise à jour automatique toutes les 8 secondes."}</span></div>
    </Panel>
    <div className="note-strip"><Sparkles size={17} /><span>Les nombres réels sont à renseigner le jour J. Pas de fausses inscriptions ni de données nominatives dans ce mode.</span></div>
  </div>;
}
