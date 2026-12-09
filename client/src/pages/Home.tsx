import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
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
  Users,
  WalletCards,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./gamou-dashboard.css";
import "./gamou-redesign.css";

type Section = "overview" | "program" | "teams" | "tasks" | "participants" | "logistics" | "budget";
type TaskStatus = "Terminé" | "En cours" | "À faire" | "Bloqué";
type Task = { id: number; title: string; team: string; due: string; priority: "Haute" | "Moyenne" | "Basse"; status: TaskStatus };
type Participant = { id: number; name: string; initials: string; category: string; group: string; registered: string; checkedIn: boolean };
type NavItem = { id: Section; label: string; icon: typeof LayoutDashboard };

const navGroups: { label: string; items: NavItem[] }[] = [
  { label: "PILOTAGE", items: [
    { id: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
    { id: "program", label: "Programme", icon: CalendarDays },
    { id: "teams", label: "Équipes", icon: Users },
    { id: "tasks", label: "Tâches", icon: ClipboardList },
  ] },
  { label: "OPÉRATIONS", items: [
    { id: "participants", label: "Participants", icon: HandHeart },
    { id: "logistics", label: "Logistique", icon: Truck },
  ] },
  { label: "FINANCES", items: [
    { id: "budget", label: "Budget", icon: WalletCards },
  ] },
];

const initialTasks: Task[] = [
  { id: 1, title: "Valider le plan de circulation", team: "Accueil & sécurité", due: "10 déc.", priority: "Haute", status: "En cours" },
  { id: 2, title: "Confirmer les besoins en sonorisation", team: "Technique", due: "11 déc.", priority: "Haute", status: "À faire" },
  { id: 3, title: "Finaliser le planning des bénévoles", team: "Coordination", due: "12 déc.", priority: "Moyenne", status: "En cours" },
  { id: 4, title: "Recenser le matériel disponible", team: "Logistique", due: "08 déc.", priority: "Basse", status: "Terminé" },
  { id: 5, title: "Valider les points d’eau", team: "Accueil & services", due: "09 déc.", priority: "Haute", status: "Bloqué" },
  { id: 6, title: "Préparer le brief des responsables", team: "Coordination", due: "14 déc.", priority: "Moyenne", status: "À faire" },
];

const initialParticipants: Participant[] = [
  { id: 1, name: "Aminata Ndiaye", initials: "AN", category: "Bénévole", group: "Accueil", registered: "02 déc. 2026", checkedIn: true },
  { id: 2, name: "Mamadou Fall", initials: "MF", category: "Invité", group: "Organisation", registered: "01 déc. 2026", checkedIn: false },
  { id: 3, name: "Fatou Diop", initials: "FD", category: "Bénévole", group: "Logistique", registered: "30 nov. 2026", checkedIn: true },
  { id: 4, name: "Ibrahima Sarr", initials: "IS", category: "Participant", group: "Délégation", registered: "28 nov. 2026", checkedIn: false },
  { id: 5, name: "Mariama Ba", initials: "MB", category: "Bénévole", group: "Restauration", registered: "27 nov. 2026", checkedIn: false },
  { id: 6, name: "Cheikh Sy", initials: "CS", category: "Invité", group: "Organisation", registered: "25 nov. 2026", checkedIn: false },
];

const teams = [
  { name: "Coordination générale", lead: "Aïssatou Mbaye", members: 8, color: "mint", initials: "CG", progress: 82, next: "Brief des responsables · 14 déc." },
  { name: "Accueil & sécurité", lead: "Moussa Diouf", members: 24, color: "blue", initials: "AS", progress: 68, next: "Plan de circulation · 10 déc." },
  { name: "Logistique & site", lead: "Fatou Sène", members: 16, color: "amber", initials: "LS", progress: 54, next: "Inventaire final · 12 déc." },
  { name: "Programme & protocole", lead: "Cheikh Ba", members: 11, color: "violet", initials: "PP", progress: 76, next: "Validation du déroulé · 13 déc." },
  { name: "Restauration & santé", lead: "Mame Fall", members: 18, color: "rose", initials: "RS", progress: 41, next: "Estimation des repas · 15 déc." },
  { name: "Communication", lead: "Abdoulaye Kane", members: 7, color: "teal", initials: "CO", progress: 89, next: "Message aux participants · 09 déc." },
];

const program = [
  { time: "08:00", title: "Ouverture du site & accueil", place: "Entrée principale", owner: "Équipe Accueil", type: "Organisation", done: true },
  { time: "10:30", title: "Accueil des délégations", place: "Espace protocole", owner: "Protocole", type: "Accueil", done: false },
  { time: "13:00", title: "Prière & temps de recueillement", place: "Grande esplanade", owner: "Coordination", type: "Temps spirituel", done: false },
  { time: "15:00", title: "Causerie religieuse", place: "Grande esplanade", owner: "Comité programme", type: "Programme", done: false },
  { time: "18:30", title: "Récital & chants religieux", place: "Grande esplanade", owner: "Équipe technique", type: "Programme", done: false },
  { time: "21:00", title: "Clôture & rangement progressif", place: "Ensemble du site", owner: "Toutes les équipes", type: "Organisation", done: false },
];

const logistics = [
  { name: "Sonorisation & éclairage", detail: "Scène, micros, alimentation électrique", team: "Technique", ready: 72, status: "En cours", icon: Sparkles },
  { name: "Tentes & espaces d’accueil", detail: "Espace invités, zones d’ombre, signalétique", team: "Logistique & site", ready: 58, status: "À confirmer", icon: MapPin },
  { name: "Eau & sanitaires", detail: "Points d’eau, toilettes, entretien", team: "Accueil & services", ready: 45, status: "À suivre", icon: PackageCheck },
  { name: "Transport & circulation", detail: "Navettes, accès, stationnement", team: "Accueil & sécurité", ready: 81, status: "En cours", icon: Truck },
  { name: "Restauration", detail: "Repas bénévoles et invités", team: "Restauration", ready: 36, status: "À confirmer", icon: HandHeart },
  { name: "Premiers secours", detail: "Équipe santé, poste et matériel", team: "Santé", ready: 90, status: "Prêt bientôt", icon: CheckCircle2 },
];

const budgetItems = [
  { name: "Accueil & hébergement", planned: 3500000, spent: 2480000, color: "#356c56" },
  { name: "Restauration", planned: 4200000, spent: 3170000, color: "#d0a45b" },
  { name: "Technique & scène", planned: 2800000, spent: 1920000, color: "#6687b5" },
  { name: "Transport & sécurité", planned: 2400000, spent: 1460000, color: "#8e78a8" },
  { name: "Communication & divers", planned: 2100000, spent: 1010000, color: "#cf8066" },
];

const budgetTrend = [
  { month: "Août", dépenses: 1.1, recettes: 1.6 },
  { month: "Sept.", dépenses: 2.3, recettes: 3.4 },
  { month: "Oct.", dépenses: 4.2, recettes: 5.6 },
  { month: "Nov.", dépenses: 7.1, recettes: 7.3 },
  { month: "Déc.", dépenses: 10.04, recettes: 8.4 },
];

const currency = (amount: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
const shortCurrency = (amount: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(amount / 1_000_000)} M`;

function useLocalState<T,>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = window.localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage local indisponible */ }
  }, [key, value]);
  return [value, setValue] as const;
}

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

export default function Home() {
  const [active, setActive] = useState<Section>("overview");
  const [tasks, setTasks] = useLocalState<Task[]>("gamou-pilot-tasks-v1", initialTasks);
  const [participants, setParticipants] = useLocalState<Participant[]>("gamou-pilot-participants-v1", initialParticipants);
  const [search, setSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState("Toutes");
  const [modal, setModal] = useState<"task" | "participant" | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskTeam, setTaskTeam] = useState("Coordination générale");
  const [taskDue, setTaskDue] = useState("2026-12-15");
  const [taskPriority, setTaskPriority] = useState<Task["priority"]>("Moyenne");
  const [participantName, setParticipantName] = useState("");
  const [participantCategory, setParticipantCategory] = useState("Bénévole");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  function openModal(next: "task" | "participant") {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setModal(next);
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
  const sectionTitle = navGroups.flatMap((group) => group.items).find((item) => item.id === active)?.label ?? "Vue d’ensemble";
  const searchValue = search.trim().toLocaleLowerCase("fr");
  const filteredTasks = useMemo(() => tasks.filter((task) => {
    const matchesText = !searchValue || `${task.title} ${task.team} ${task.status}`.toLocaleLowerCase("fr").includes(searchValue);
    const matchesStatus = taskFilter === "Toutes" || task.status === taskFilter;
    return matchesText && matchesStatus;
  }), [tasks, searchValue, taskFilter]);
  const filteredParticipants = useMemo(() => participants.filter((person) => !searchValue || `${person.name} ${person.group} ${person.category}`.toLocaleLowerCase("fr").includes(searchValue)), [participants, searchValue]);
  const completedTasks = tasks.filter((task) => task.status === "Terminé").length;
  const taskCompletion = Math.round((completedTasks / Math.max(tasks.length, 1)) * 100);
  const checkedIn = participants.filter((person) => person.checkedIn).length;
  const activeTaskCount = tasks.filter((task) => task.status !== "Terminé").length;

  function changeSection(section: Section) {
    setActive(section);
    setMobileOpen(false);
    setSearch("");
  }

  function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskTitle.trim()) return;
    const dueLabel = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(`${taskDue}T12:00:00`));
    const newTask: Task = { id: Date.now(), title: taskTitle.trim(), team: taskTeam, due: dueLabel, priority: taskPriority, status: "À faire" };
    setTasks((current) => [newTask, ...current]);
    setTaskTitle("");
    closeModal();
  }

  function createParticipant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!participantName.trim()) return;
    const name = participantName.trim();
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
    setParticipants((current) => [{ id: Date.now(), name, initials, category: participantCategory, group: "À affecter", registered: new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date()), checkedIn: false }, ...current]);
    setParticipantName("");
    closeModal();
  }

  function toggleAttendance(id: number) {
    setParticipants((current) => current.map((person) => person.id === id ? { ...person, checkedIn: !person.checkedIn } : person));
  }

  function advanceTask(task: Task) {
    const order: TaskStatus[] = ["À faire", "En cours", "Terminé"];
    const next = task.status === "Bloqué" ? "En cours" : order[(order.indexOf(task.status) + 1) % order.length];
    setTasks((current) => current.map((entry) => entry.id === task.id ? { ...entry, status: next } : entry));
  }

  function exportSummary() {
    const rows = [["Type", "Élément", "Équipe / catégorie", "Échéance / inscription", "Priorité / statut"],
      ...tasks.map((task) => ["Tâche", task.title, task.team, task.due, `${task.priority} · ${task.status}`]),
      ...participants.map((person) => ["Participant", person.name, `${person.category} · ${person.group}`, person.registered, person.checkedIn ? "Présence confirmée" : "À accueillir"])];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "gamou-pilot-suivi.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function renderContent() {
    if (active === "overview") return <Overview tasks={tasks} filteredTasks={filteredTasks} participants={participants} taskCompletion={taskCompletion} activeTaskCount={activeTaskCount} checkedIn={checkedIn} onOpenTasks={() => changeSection("tasks")} onAdvanceTask={advanceTask} />;
    if (active === "tasks") return <TasksPage tasks={filteredTasks} filter={taskFilter} setFilter={setTaskFilter} search={search} onAdvance={advanceTask} onAdd={() => openModal("task")} />;
    if (active === "teams") return <TeamsPage />;
    if (active === "program") return <ProgramPage />;
    if (active === "participants") return <ParticipantsPage participants={filteredParticipants} checkedIn={checkedIn} search={search} onAdd={() => openModal("participant")} onToggle={toggleAttendance} />;
    if (active === "logistics") return <LogisticsPage />;
    return <BudgetPage />;
  }

  return (
    <div className="gp-shell">
      <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-top"><BrandMark /><button className="mobile-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu"><X size={18} /></button></div>
        <div className="event-switch"><div className="event-avatar">T</div><div className="event-copy"><span>ÉDITION ACTIVE</span><strong>Gamou de Tivaouane</strong><small>Données de démonstration</small></div><ChevronDown size={15} /></div>
        <nav id="primary-navigation" className="side-nav" aria-label="Navigation principale">
          {navGroups.map((group) => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={`nav-link ${active === item.id ? "active" : ""}`} aria-current={active === item.id ? "page" : undefined} onClick={() => changeSection(item.id)}><Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.id === "tasks" && <span className="nav-count">{activeTaskCount}</span>}</button>;
          })}</div>)}
        </nav>
        <div className="sidebar-bottom"><div className="local-note"><span className="local-dot" /><div><strong>Mode démonstration</strong><small>Modifications enregistrées sur cet appareil</small></div></div><div className="sidebar-user"><div className="user-avatar">AM</div><div><strong>Aïssatou Mbaye</strong><small>Coordination générale</small></div><Ellipsis size={19} /></div></div>
      </aside>
      {mobileOpen && <button className="mobile-scrim" aria-label="Fermer la navigation" onClick={() => setMobileOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu" aria-expanded={mobileOpen} aria-controls="primary-navigation"><Menu size={20} /></button>
          <div className="breadcrumb"><span>Gamou de Tivaouane</span><span className="crumb-sep">/</span><strong>{sectionTitle}</strong></div>
          <div className="topbar-actions"><label className="global-search"><Search size={17} /><input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher…" aria-label="Rechercher dans le module" /><kbd>⌘ K</kbd></label><button className={`icon-button notification-button ${noticeOpen ? "selected" : ""}`} aria-label="Notifications" onClick={() => setNoticeOpen((open) => !open)}><Bell size={18} /><i /></button><div className="topbar-divider" /><button className="top-user" aria-label="Profil de l’organisatrice"><span className="user-avatar small">AM</span><ChevronDown size={15} /></button></div>
          {noticeOpen && <div className="notification-popover"><div className="popover-head"><strong>À surveiller</strong><span>2 alertes</span></div><div className="notice-row"><span className="notice-icon warning"><Clock3 size={16} /></span><div><strong>Point d’eau à confirmer</strong><small>Logistique · échéance demain</small></div></div><div className="notice-row"><span className="notice-icon blue"><Users size={16} /></span><div><strong>Brief bénévoles à planifier</strong><small>Coordination · 12 déc.</small></div></div></div>}
        </header>

        <div className="page-content">
          <div className="page-title-row"><div><div className="eyebrow"><span className="eyebrow-line" />ESPACE DE COORDINATION</div><h1>{active === "overview" ? "Vue d’ensemble" : sectionTitle}</h1><p className="page-intro">{active === "overview" ? "Le point clair sur vos préparatifs, vos équipes et les prochaines étapes." : pageDescription(active)}</p></div><div className="title-actions"><div className="date-chip"><CalendarDays size={15} /><span>{today}</span></div><button className="button button-outline export-button" onClick={exportSummary}><Download size={16} /><span>Exporter</span></button><button className="button button-primary" onClick={() => openModal(active === "participants" ? "participant" : "task")}><Plus size={17} /><span>{active === "participants" ? "Ajouter une personne" : "Nouvelle tâche"}</span></button></div></div>
          {active === "overview" && <div className="edition-banner"><div className="banner-icon"><Sparkles size={21} /></div><div className="banner-copy"><strong>Chaque détail compte. L’essentiel est au même endroit.</strong><span>La date de l’édition est à confirmer · Les chiffres affichés sont des données fictives de démonstration.</span></div><div className="banner-status"><span className="status-dot" />PRÉPARATIFS EN COURS</div></div>}
          {renderContent()}
          <footer className="page-footer"><span>Gamou Pilot <i>·</i> un espace pour mieux s’organiser, ensemble.</span><span><span className="footer-dot" />Données locales de démonstration</span></footer>
        </div>
      </main>
      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1}><div className="modal-top"><div><span className="eyebrow"><span className="eyebrow-line" />MODE DÉMONSTRATION</span><h2 id="modal-title">{modal === "task" ? "Ajouter une tâche" : "Ajouter une personne"}</h2></div><button className="icon-button" onClick={closeModal} aria-label="Fermer"><X size={18} /></button></div>{modal === "task" ? <form onSubmit={createTask}><label className="form-field"><span>Intitulé de la tâche</span><input autoFocus required maxLength={90} value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Ex. Confirmer la réservation des tentes" /></label><div className="form-grid"><label className="form-field"><span>Équipe responsable</span><select value={taskTeam} onChange={(event) => setTaskTeam(event.target.value)}>{teams.map((team) => <option key={team.name}>{team.name}</option>)}</select></label><label className="form-field"><span>Échéance</span><input type="date" value={taskDue} onChange={(event) => setTaskDue(event.target.value)} /></label></div><label className="form-field"><span>Priorité</span><select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as Task["priority"])}><option>Haute</option><option>Moyenne</option><option>Basse</option></select></label><p className="modal-note">La tâche sera enregistrée localement dans ce navigateur.</p><div className="modal-actions"><button type="button" className="button button-outline" onClick={closeModal}>Annuler</button><button type="submit" className="button button-primary"><Plus size={16} />Créer la tâche</button></div></form> : <form onSubmit={createParticipant}><label className="form-field"><span>Nom complet</span><input autoFocus required maxLength={70} value={participantName} onChange={(event) => setParticipantName(event.target.value)} placeholder="Ex. Aminata Ndiaye" /></label><label className="form-field"><span>Catégorie</span><select value={participantCategory} onChange={(event) => setParticipantCategory(event.target.value)}><option>Bénévole</option><option>Participant</option><option>Invité</option><option>Responsable</option></select></label><p className="modal-note">Cette inscription est une donnée de démonstration, enregistrée sur cet appareil.</p><div className="modal-actions"><button type="button" className="button button-outline" onClick={closeModal}>Annuler</button><button type="submit" className="button button-primary"><Plus size={16} />Ajouter la personne</button></div></form>}</section></div>}
    </div>
  );
}

function pageDescription(section: Section) {
  const descriptions: Record<Section, string> = {
    overview: "Le point clair sur vos préparatifs, vos équipes et les prochaines étapes.",
    program: "Un déroulé partagé pour que chaque temps fort trouve sa place.",
    teams: "Des équipes identifiées, des responsabilités visibles, une coordination fluide.",
    tasks: "Les actions à mener, avec une échéance, un niveau de priorité et un responsable.",
    participants: "Une vue de démonstration des inscriptions et de l’accueil des participants.",
    logistics: "Matériel, espaces et services : gardez les besoins du site en vue.",
    budget: "Suivez l’enveloppe prévisionnelle, les dépenses et les contributions.",
  };
  return descriptions[section];
}

function Overview({ tasks, filteredTasks, participants, taskCompletion, activeTaskCount, checkedIn, onOpenTasks, onAdvanceTask }: { tasks: Task[]; filteredTasks: Task[]; participants: Participant[]; taskCompletion: number; activeTaskCount: number; checkedIn: number; onOpenTasks: () => void; onAdvanceTask: (task: Task) => void }) {
  const cards = [
    { label: "Tâches actives", value: String(activeTaskCount).padStart(2, "0"), note: `${tasks.filter((task) => task.status === "Bloqué").length} point à débloquer`, icon: ClipboardCheck, tone: "green", trend: "−2 cette semaine", down: true },
    { label: "Équipes mobilisées", value: "06", note: "84 bénévoles référencés", icon: Users, tone: "blue", trend: "+8 bénévoles", down: false },
    { label: "Inscriptions démo", value: "1 248", note: `${checkedIn} présences confirmées`, icon: HandHeart, tone: "gold", trend: "+12 % cette semaine", down: false },
    { label: "Budget engagé", value: "10,04 M", note: "sur 15 M FCFA prévus", icon: CircleDollarSign, tone: "violet", trend: "67 % de l’enveloppe", down: null },
  ];
  return <>
    <div className="metrics-grid">{cards.map((card) => { const Icon = card.icon; return <article className="metric-card" key={card.label}><div className={`metric-icon ${card.tone}`}><Icon size={18} /></div><div className="metric-label">{card.label}</div><div className="metric-value">{card.value}<span>{card.label === "Budget engagé" ? " FCFA" : ""}</span></div><div className="metric-bottom"><span>{card.note}</span><span className={`metric-trend ${card.down === null ? "subtle" : card.down ? "down" : "up"}`}>{card.down === null ? <CircleDollarSign size={12} /> : card.down ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{card.trend}</span></div></article>; })}</div>
    <div className="overview-grid"><Panel title="Avancement des préparatifs" subtitle="Vue consolidée des grands volets" action={<span className="period-tag"><span />ÉDITION ACTIVE</span>} className="progress-panel"><div className="overall-progress"><div className="progress-number">68<span>%</span></div><div><strong>Une belle dynamique collective</strong><p>Les préparatifs avancent sur les principaux chantiers.</p></div><div className="progress-complete"><span>{taskCompletion}%</span><small>des tâches terminées</small></div></div><div className="progress-divider" /><div className="workstream-list">{[{ label: "Programme & protocole", value: 82, color: "green" }, { label: "Équipes & bénévoles", value: 74, color: "blue" }, { label: "Logistique du site", value: 59, color: "gold" }, { label: "Budget & partenariats", value: 67, color: "violet" }].map((stream) => <div className="workstream" key={stream.label}><div className="workstream-label"><span>{stream.label}</span><strong>{stream.value}%</strong></div><ProgressBar value={stream.value} tone={stream.color} /></div>)}</div><div className="progress-foot"><span><span className="footer-dot" />Données de démonstration</span><span>Dernière mise à jour : aujourd’hui</span></div></Panel>
      <Panel title="Les prochaines étapes" subtitle="Gardez le rythme sur les échéances proches" action={<button className="text-action" onClick={onOpenTasks}>Toutes les tâches <ArrowUpRight size={14} /></button>} className="next-panel"><div className="compact-task-list">{filteredTasks.slice(0, 4).map((task) => <div className="compact-task" key={task.id}><button className={`task-check ${task.status === "Terminé" ? "checked" : ""}`} onClick={() => onAdvanceTask(task)} aria-label={`Faire avancer la tâche : ${task.title}`}>{task.status === "Terminé" && <Check size={13} />}</button><div className="compact-task-main"><strong>{task.title}</strong><span>{task.team}</span></div><div className="compact-task-meta"><span className={`priority-dot ${task.priority.toLowerCase()}`} /><small>{task.due}</small></div></div>)}</div><div className="panel-bottom-note"><Clock3 size={14} /><span>{activeTaskCount} tâches restent à suivre</span><button onClick={onOpenTasks}>Ouvrir le suivi</button></div></Panel>
    </div>
    <div className="lower-grid"><Panel title="Budget prévisionnel" subtitle="Dépenses engagées et recettes · FCFA" action={<button className="plain-icon-button" aria-label="Plus d’options budget"><Ellipsis size={19} /></button>}><div className="budget-summary"><div><span className="chart-legend"><i className="legend-green" />Dépenses engagées</span><strong>10,04 <small>M</small></strong></div><div><span className="chart-legend"><i className="legend-gold" />Recettes reçues</span><strong>8,40 <small>M</small></strong></div></div><div className="chart-holder budget-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={budgetTrend} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}><defs><linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356c56" stopOpacity={0.18} /><stop offset="95%" stopColor="#356c56" stopOpacity={0} /></linearGradient><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d0a45b" stopOpacity={0.17} /><stop offset="95%" stopColor="#d0a45b" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#efeee8" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#93958f", fontSize: 11 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#93958f", fontSize: 10 }} tickFormatter={(value) => `${value}M`} /><Tooltip formatter={(value) => [`${value} M FCFA`, ""]} contentStyle={{ border: "1px solid #e8e7df", borderRadius: 10, fontSize: 12 }} /><Area type="monotone" dataKey="dépenses" stroke="#356c56" strokeWidth={2.2} fill="url(#spendFill)" /><Area type="monotone" dataKey="recettes" stroke="#d0a45b" strokeWidth={2.2} fill="url(#incomeFill)" /></AreaChart></ResponsiveContainer></div><div className="budget-foot"><span>Enveloppe prévue <strong>15,00 M FCFA</strong></span><span className="budget-remain">Reste <strong>4,96 M</strong></span></div></Panel>
      <Panel title="Temps forts du programme" subtitle="Repères de la journée · déroulé de démonstration" action={<span className="date-chip small-chip"><CalendarDays size={13} />Jour de l’événement</span>}><div className="mini-program">{program.slice(0, 4).map((item, index) => <div className="mini-program-row" key={item.time}><div className="mini-time">{item.time}</div><div className={`timeline-dot ${item.done ? "done" : ""}`}><span /></div><div className="mini-program-copy"><strong>{item.title}</strong><span><MapPin size={11} />{item.place}</span></div>{index === 0 && <span className="program-live">Préparation</span>}</div>)}</div><div className="program-foot"><span><span className="legend-circle green-circle" />Organisation</span><span><span className="legend-circle gold-circle" />Temps forts</span></div></Panel></div>
  </>;
}

function TasksPage({ tasks, filter, setFilter, search, onAdvance, onAdd }: { tasks: Task[]; filter: string; setFilter: (value: string) => void; search: string; onAdvance: (task: Task) => void; onAdd: () => void }) {
  const filters = ["Toutes", "À faire", "En cours", "Bloqué", "Terminé"];
  return <div className="module-stack"><div className="module-kpis"><div><span>Tâches au total</span><strong>{tasks.length}</strong></div><div><span>En cours</span><strong>{tasks.filter((task) => task.status === "En cours").length}</strong></div><div><span>À débloquer</span><strong>{tasks.filter((task) => task.status === "Bloqué").length}</strong></div><button className="button button-primary" onClick={onAdd}><Plus size={16} />Nouvelle tâche</button></div><Panel title="Tableau de suivi" subtitle="Faites avancer une tâche en cliquant sur son indicateur de statut." action={<span className="filter-label"><Filter size={14} />Filtrer</span>}><div className="filter-tabs">{filters.map((item) => <button key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div>{tasks.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>TÂCHE</th><th>ÉQUIPE</th><th>ÉCHÉANCE</th><th>PRIORITÉ</th><th>STATUT · CLIQUER POUR MODIFIER</th><th /></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td><button className={`task-check table-check ${task.status === "Terminé" ? "checked" : ""}`} onClick={() => onAdvance(task)} aria-label={`Faire avancer ${task.title}`}>{task.status === "Terminé" && <Check size={13} />}</button><strong>{task.title}</strong></td><td><span className="table-team">{task.team}</span></td><td>{task.due}</td><td><span className={`priority-label ${task.priority.toLowerCase()}`}><i className={`priority-dot ${task.priority.toLowerCase()}`} />{task.priority}</span></td><td><button className="status-button" onClick={() => onAdvance(task)} title="Cliquer pour faire avancer cette tâche"><StatusPill status={task.status} /></button></td><td><button className="plain-icon-button" aria-label={`Options pour ${task.title}`}><Ellipsis size={18} /></button></td></tr>)}</tbody></table></div> : <EmptySearch label={search || filter} />}<div className="table-caption"><span>Les modifications de ce tableau sont locales à votre navigateur.</span><span>{tasks.length} élément{tasks.length === 1 ? "" : "s"}</span></div></Panel></div>;
}

function TeamsPage() {
  return <div className="module-stack"><div className="module-kpis"><div><span>Équipes actives</span><strong>06</strong></div><div><span>Bénévoles référencés</span><strong>84</strong></div><div><span>Responsables</span><strong>06</strong></div><div className="module-kpi-note"><span className="footer-dot" />Répartition fictive pour la démonstration</div></div><div className="team-grid">{teams.map((team) => <article className="team-card" key={team.name}><div className="team-card-top"><div className={`team-mark ${team.color}`}>{team.initials}</div><button className="plain-icon-button" aria-label={`Options équipe ${team.name}`}><Ellipsis size={19} /></button></div><h2>{team.name}</h2><div className="team-lead"><div className="mini-avatar">{team.lead.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div><span>Responsable</span><strong>{team.lead}</strong></div></div><div className="team-members"><Users size={15} /><strong>{team.members}</strong><span>personnes mobilisées</span></div><div className="team-progress-label"><span>Avancement</span><strong>{team.progress}%</strong></div><ProgressBar value={team.progress} tone={team.color === "amber" ? "gold" : team.color === "blue" ? "blue" : "green"} /><div className="team-next"><CalendarDays size={14} /><span>{team.next}</span></div></article>)}</div></div>;
}

function ProgramPage() {
  return <div className="module-stack"><div className="event-day-card"><div className="event-day-icon"><CalendarDays size={21} /></div><div><span>ÉDITION DE DÉMONSTRATION</span><strong>Date à confirmer</strong><small>Lieu indicatif : Tivaouane · programme exemple à adapter par l’organisation</small></div><span className="status-pill warning"><span className="status-dot" />À valider</span></div><Panel title="Déroulé prévisionnel" subtitle="Horaires et emplacements à confirmer avec les responsables" action={<span className="period-tag"><span />6 SÉQUENCES</span>}><div className="full-timeline">{program.map((item, index) => <article className="timeline-item" key={item.time}><div className="timeline-clock"><strong>{item.time}</strong><span>{index === 0 ? "MATIN" : index < 3 ? "JOURNÉE" : "SOIRÉE"}</span></div><div className="timeline-rail"><span className={item.done ? "done" : ""} />{index < program.length - 1 && <i />}</div><div className="timeline-content"><div className="timeline-title-row"><h3>{item.title}</h3><span className={`program-type ${item.type === "Temps spirituel" ? "spiritual" : item.type === "Programme" ? "featured" : ""}`}>{item.type}</span></div><div className="timeline-meta"><span><MapPin size={13} />{item.place}</span><span><Users size={13} />{item.owner}</span></div></div><button className="plain-icon-button" aria-label={`Options : ${item.title}`}><Ellipsis size={19} /></button></article>)}</div></Panel><div className="note-strip"><Sparkles size={17} /><span>Les horaires et séquences sont des exemples de démonstration. Ajustez-les aux décisions de votre comité d’organisation.</span></div></div>;
}

function ParticipantsPage({ participants, checkedIn, search, onAdd, onToggle }: { participants: Participant[]; checkedIn: number; search: string; onAdd: () => void; onToggle: (id: number) => void }) {
  return <div className="module-stack"><div className="module-kpis"><div><span>Personnes inscrites · démo</span><strong>{participants.length.toLocaleString("fr-FR")}</strong></div><div><span>Bénévoles</span><strong>84</strong></div><div><span>Présences confirmées</span><strong>{checkedIn}</strong></div><button className="button button-primary" onClick={onAdd}><Plus size={16} />Ajouter une personne</button></div><Panel title="Registre des participants" subtitle="Jeu de données fictif · utilisez les statuts pour simuler l’accueil." action={<span className="period-tag"><span />EXEMPLE</span>}>{participants.length ? <div className="table-wrap"><table className="data-table participant-table"><thead><tr><th>PERSONNE</th><th>CATÉGORIE</th><th>GROUPE</th><th>INSCRIT·E LE</th><th>ACCUEIL · CLIQUER</th></tr></thead><tbody>{participants.map((person) => <tr key={person.id}><td><div className="participant-name"><span className="participant-avatar">{person.initials}</span><strong>{person.name}</strong></div></td><td><span className="category-tag">{person.category}</span></td><td>{person.group}</td><td>{person.registered}</td><td><button className={`attendance-button ${person.checkedIn ? "arrived" : ""}`} onClick={() => onToggle(person.id)}><span>{person.checkedIn && <Check size={11} />}</span>{person.checkedIn ? "Présence confirmée" : "À accueillir"}</button></td></tr>)}</tbody></table></div> : <EmptySearch label={search} />}<div className="table-caption"><span>Les personnes ajoutées sont enregistrées localement sur cet appareil.</span><span>{participants.length} fiche{participants.length === 1 ? "" : "s"}</span></div></Panel></div>;
}

function LogisticsPage() {
  return <div className="module-stack"><div className="module-kpis"><div><span>Postes logistiques</span><strong>06</strong></div><div><span>Avancement moyen</span><strong>64%</strong></div><div><span>À confirmer</span><strong>02</strong></div><div className="module-kpi-note"><span className="footer-dot" />Responsables à renseigner</div></div><div className="logistics-grid">{logistics.map((item) => { const Icon = item.icon; return <article className="logistics-card" key={item.name}><div className="logistics-card-top"><div className="logistics-icon"><Icon size={18} /></div><StatusPill status={item.status} /></div><h2>{item.name}</h2><p>{item.detail}</p><div className="logistics-owner"><span>ÉQUIPE RÉFÉRENTE</span><strong>{item.team}</strong></div><div className="logistics-progress-head"><span>Préparation</span><strong>{item.ready}%</strong></div><ProgressBar value={item.ready} tone={item.ready >= 80 ? "green" : item.ready < 50 ? "gold" : "blue"} /></article>; })}</div><Panel title="Points à confirmer" subtitle="Éléments logistiques qui méritent un suivi rapproché"><div className="confirm-list"><div><span className="confirm-bullet amber" /><div><strong>Finaliser les besoins en eau et sanitaires</strong><small>Équipe Accueil & services · à préciser avec le site</small></div><span className="date-chip small-chip">09 déc.</span></div><div><span className="confirm-bullet red" /><div><strong>Valider l’organisation des repas bénévoles</strong><small>Équipe Restauration · estimer les effectifs définitifs</small></div><span className="date-chip small-chip">15 déc.</span></div></div></Panel></div>;
}

function BudgetPage() {
  const planned = budgetItems.reduce((sum, item) => sum + item.planned, 0);
  const spent = budgetItems.reduce((sum, item) => sum + item.spent, 0);
  const revenues = 8400000;
  const pieData = budgetItems.map((item) => ({ name: item.name, value: item.planned, color: item.color }));
  return <div className="module-stack"><div className="module-kpis"><div><span>Budget prévisionnel</span><strong>{shortCurrency(planned)} <small>FCFA</small></strong></div><div><span>Dépenses engagées</span><strong>{shortCurrency(spent)} <small>FCFA</small></strong></div><div><span>Recettes reçues</span><strong>{shortCurrency(revenues)} <small>FCFA</small></strong></div><div className="module-kpi-note"><span className="footer-dot" />Valeurs fictives à remplacer</div></div><div className="budget-page-grid"><Panel title="Répartition de l’enveloppe" subtitle="Budget prévisionnel par poste · FCFA" className="budget-breakdown"><div className="budget-donut-wrap"><div className="donut-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={3} stroke="none">{pieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip formatter={(value) => [currency(Number(value)), "Prévisionnel"]} contentStyle={{ border: "1px solid #e8e7df", borderRadius: 10, fontSize: 12 }} /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{shortCurrency(planned)}</strong><span>FCFA prévus</span></div></div><div className="donut-legend">{budgetItems.map((item) => <div key={item.name}><span><i style={{ backgroundColor: item.color }} />{item.name}</span><strong>{shortCurrency(item.planned)}</strong></div>)}</div></div></Panel><Panel title="Suivi des dépenses" subtitle={`${currency(spent)} engagés sur ${currency(planned)}`}><div className="budget-line-items">{budgetItems.map((item) => { const pct = Math.round((item.spent / item.planned) * 100); return <div className="budget-line-item" key={item.name}><div className="budget-item-label"><span><i style={{ backgroundColor: item.color }} />{item.name}</span><strong>{pct}%</strong></div><ProgressBar value={pct} tone={pct > 75 ? "gold" : "green"} /><div className="budget-item-amount"><span>Engagé {currency(item.spent)}</span><span>Prévu {currency(item.planned)}</span></div></div>; })}</div><div className="budget-total"><span>Enveloppe restante</span><strong>{currency(planned - spent)}</strong></div></Panel></div><Panel title="Historique mensuel" subtitle="Évolution indicative des dépenses et contributions reçues"><div className="budget-summary"><div><span className="chart-legend"><i className="legend-green" />Dépenses</span><strong>{shortCurrency(spent)} <small>FCFA</small></strong></div><div><span className="chart-legend"><i className="legend-gold" />Recettes</span><strong>{shortCurrency(revenues)} <small>FCFA</small></strong></div></div><div className="chart-holder budget-chart expanded-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={budgetTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}><defs><linearGradient id="spendFillBudget" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#356c56" stopOpacity={0.18} /><stop offset="95%" stopColor="#356c56" stopOpacity={0} /></linearGradient><linearGradient id="incomeFillBudget" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d0a45b" stopOpacity={0.17} /><stop offset="95%" stopColor="#d0a45b" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#efeee8" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#93958f", fontSize: 12 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "#93958f", fontSize: 11 }} tickFormatter={(value) => `${value}M`} /><Tooltip formatter={(value) => [`${value} M FCFA`, ""]} contentStyle={{ border: "1px solid #e8e7df", borderRadius: 10, fontSize: 12 }} /><Area type="monotone" dataKey="dépenses" stroke="#356c56" strokeWidth={2.4} fill="url(#spendFillBudget)" /><Area type="monotone" dataKey="recettes" stroke="#d0a45b" strokeWidth={2.4} fill="url(#incomeFillBudget)" /></AreaChart></ResponsiveContainer></div><div className="budget-foot"><span>Écart recettes / dépenses <strong>{currency(revenues - spent)}</strong></span><span className="budget-remain">Exercice <strong>Édition démo</strong></span></div></Panel></div>;
}
