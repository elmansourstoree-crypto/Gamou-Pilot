import { useMemo, useState } from "react";
import { ArrowUpRight, Boxes, CalendarDays, Check, ClipboardList, Eye, HandHeart, Layers3, MapPin, PackageCheck, ShieldPlus, Users } from "lucide-react";
import type { GamouEvent } from "@/lib/supabase";
import "./site-visualizer.css";

type LayerId = "access" | "teams" | "relief" | "logistics";
type Props = {
  event: GamouEvent;
  guestCount: number;
  guestCountLoading: boolean;
  taskCount: number;
  teamCount: number;
  dataLoading: boolean;
  onOpenTasks: () => void;
  onOpenTeams: () => void;
  onOpenLogistics: () => void;
  onOpenParticipants: () => void;
};

const layerInfo: { id: LayerId; label: string; icon: typeof MapPin }[] = [
  { id: "access", label: "Accès", icon: ArrowUpRight },
  { id: "teams", label: "Équipes", icon: Users },
  { id: "relief", label: "Secours & eau", icon: ShieldPlus },
  { id: "logistics", label: "Logistique", icon: Boxes },
];

function SitePlan({ layers, mode, onSelect }: { layers: LayerId[]; mode: "3d" | "2d"; onSelect: (label: string) => void }) {
  const show = (id: LayerId) => layers.includes(id);
  const tentSites = [
    { x: 214, y: 145 }, { x: 286, y: 145 }, { x: 214, y: 204 }, { x: 286, y: 204 },
    { x: 560, y: 144 }, { x: 632, y: 144 }, { x: 560, y: 203 }, { x: 632, y: 203 },
  ];
  return <svg className="site-plan-svg" viewBox="0 0 840 430" role="img" aria-label={`Maquette ${mode === "3d" ? "isométrique" : "simplifiée"} et indicative du site du Gamou`}>
    <defs>
      <linearGradient id="site-ground" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8f8ee"/><stop offset="1" stopColor="#dbe9d9"/></linearGradient>
      <linearGradient id="site-platform" x1="0" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#edf2df"/><stop offset="1" stopColor="#cedec9"/></linearGradient>
      <linearGradient id="site-stage-roof" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8e3a9"/><stop offset="1" stopColor="#d5a34d"/></linearGradient>
      <linearGradient id="site-tent-roof" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#fffdf3"/><stop offset="1" stopColor="#dbe9d9"/></linearGradient>
      <pattern id="site-grid" width="27" height="27" patternUnits="userSpaceOnUse"><path d="M27 0H0V27" fill="none" stroke="#91ac91" strokeOpacity=".18" strokeWidth=".7"/></pattern>
      <filter id="site-shadow" x="-30%" y="-40%" width="170%" height="190%"><feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#294f3d" floodOpacity=".17"/></filter>
      <filter id="site-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <ellipse cx="424" cy="372" rx="333" ry="29" fill="#234c38" opacity=".12"/>
    <rect x="47" y="30" width="746" height="354" rx="32" fill="url(#site-ground)" stroke="#fff" strokeWidth="5" filter="url(#site-shadow)"/>
    <rect x="54" y="37" width="732" height="340" rx="27" fill="url(#site-grid)" opacity=".8"/>
    <path d="M66 94C182 67 224 94 322 79S507 53 770 75" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" opacity=".7"/>
    <path d="M73 329C224 286 292 340 399 307S607 283 772 325" fill="none" stroke="#fff" strokeWidth="15" strokeLinecap="round" opacity=".72"/>
    <path d="M128 53C115 137 134 252 104 358M737 52C716 145 755 251 735 356" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" opacity=".68"/>
    <path d="M83 266C181 249 245 263 326 248S553 222 748 250" fill="none" stroke="#c3d4b9" strokeWidth="2" strokeDasharray="7 7" opacity=".8"/>
    <path d="M194 91C190 157 197 227 183 305M654 92C648 154 662 226 652 300" fill="none" stroke="#b5cfb5" strokeWidth="2" strokeDasharray="7 7" opacity=".78"/>
    <path d="M392 104C390 143 394 181 392 224" fill="none" stroke="#d2a64e" strokeWidth="4" strokeDasharray="7 8" strokeLinecap="round" opacity=".77"/>
    <path d="M447 234C445 265 442 287 438 323" fill="none" stroke="#d2a64e" strokeWidth="4" strokeDasharray="7 8" strokeLinecap="round" opacity=".77"/>
    <g className={mode === "2d" ? "site-extrusions is-flat" : "site-extrusions"}>
      <path d="M321 125l75-20 83 25-76 24z" fill="#f2dfaa" stroke="#f8edcc" strokeWidth="2"/>
      <path d="M321 125v27l82 25v-25z" fill="#bb8d3f"/><path d="M403 152v25l76-25v-27z" fill="#d1a34e"/>
      <path d="M321 125l75-20 83 25-76 24z" fill="url(#site-stage-roof)" stroke="#fff2ca" strokeWidth="2"/>
      <path d="M348 124l49-13 51 15-50 14z" fill="#fdf3d2" opacity=".88"/>
      <path d="M373 128l25-7 26 8-26 8z" fill="#275a43"/>
      <path d="M378 132v19l20 6v-21z" fill="#326949"/><path d="M398 136v21l22-7v-21z" fill="#214d39"/>
      <path d="M382 137l16-4 17 5-17 5z" fill="#87bd8d"/>
    </g>
    {tentSites.map((tent, index) => <g key={index} className={mode === "2d" ? "site-building is-flat" : "site-building"} transform={`translate(${tent.x} ${tent.y})`}>
      <ellipse cx="21" cy="21" rx="29" ry="14" fill="#496946" opacity=".12"/>
      <path className="site-extrusion" d="M0 8l22 9v20L0 28z" fill="#a9bda0"/>
      <path className="site-extrusion" d="M22 17l22-9v20l-22 9z" fill="#c5d4bb"/>
      <path d="M-4 9l25-12 26 11-25 12z" fill="url(#site-tent-roof)" stroke="#c6d7c2" strokeWidth="1.2"/>
      <path d="M18 6l3-9 4 9" fill="none" stroke="#d6ad60" strokeWidth="1.5"/>
      {index < 2 && <path d="M6 11l13-6 15 6-13 7z" fill="#e7c779" opacity=".78"/>}
    </g>)}
    <g className={mode === "2d" ? "site-building is-flat" : "site-building"} transform="translate(500 273)">
      <ellipse cx="34" cy="27" rx="44" ry="19" fill="#496946" opacity=".12"/>
      <path className="site-extrusion" d="M3 10l30 12v23L3 32z" fill="#6c9e7a"/><path className="site-extrusion" d="M33 22l31-12v22L33 45z" fill="#4e825f"/>
      <path d="M0 10L32-3l35 13-34 14z" fill="#b6d7ae" stroke="#f1f7e9" strokeWidth="2"/><path d="M26 12l7-10 7 10" fill="none" stroke="#397357" strokeWidth="2"/>
    </g>
    <g className={show("access") ? "map-layer" : "map-layer is-hidden"}>
      <g className="map-hotspot" role="button" tabIndex={0} aria-label="Entrée indicative, position à valider" onClick={() => onSelect("Entrée indicative · position à valider par le comité")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Entrée indicative · position à valider par le comité"); }}>
        <circle cx="97" cy="194" r="18" fill="#e9f6ec" stroke="#fff" strokeWidth="5"/><path d="M90 194h14m-6-6 6 6-6 6" fill="none" stroke="#248052" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><text x="70" y="229">ACCÈS</text>
      </g>
      <g className="map-hotspot" role="button" tabIndex={0} aria-label="Sortie indicative, position à valider" onClick={() => onSelect("Sortie indicative · position à valider par le comité")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Sortie indicative · position à valider par le comité"); }}>
        <circle cx="747" cy="193" r="18" fill="#e9f6ec" stroke="#fff" strokeWidth="5"/><path d="M739 193h14m-6-6 6 6-6 6" fill="none" stroke="#248052" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><text x="718" y="229">SORTIE</text>
      </g>
      <path d="M116 194C182 194 214 222 276 222S353 220 392 185M450 201C529 225 583 195 728 193" fill="none" stroke="#4b9a68" strokeWidth="3" strokeDasharray="3 8" strokeLinecap="round" opacity=".9"/>
    </g>
    {show("teams") && <g className="map-layer">
      {[[248,105],[589,105],[246,283],[590,284]].map(([x,y], index) => <g key={index} className="map-hotspot" role="button" tabIndex={0} aria-label="Zone d’équipe indicative" onClick={() => onSelect("Zone d’équipe illustrative · à affecter depuis le module Équipes")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Zone d’équipe illustrative · à affecter depuis le module Équipes"); }}><circle cx={x} cy={y} r="11" fill="#4387bc" stroke="#fff" strokeWidth="3" filter="url(#site-glow)"/><circle cx={x} cy={y} r="3" fill="#fff"/></g>)}
    </g>}
    {show("relief") && <g className="map-layer">
      <g className="map-hotspot" role="button" tabIndex={0} aria-label="Poste de secours indicatif" onClick={() => onSelect("Poste de secours · emplacement illustratif à valider")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Poste de secours · emplacement illustratif à valider"); }}><circle cx="687" cy="292" r="15" fill="#fff" stroke="#d46e5d" strokeWidth="2"/><path d="M687 284v16m-8-8h16" stroke="#d46e5d" strokeWidth="3" strokeLinecap="round"/><text x="670" y="318">SECOURS</text></g>
      {[[152,119],[709,117]].map(([x,y], index) => <g key={index} className="map-hotspot" role="button" tabIndex={0} aria-label="Point d’eau indicatif" onClick={() => onSelect("Point d’eau · emplacement illustratif à valider")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Point d’eau · emplacement illustratif à valider"); }}><circle cx={x} cy={y} r="11" fill="#e8f6fb" stroke="#fff" strokeWidth="3"/><path d={`M${x} ${y-6}c-3 4-5 6-5 8a5 5 0 0010 0c0-2-2-4-5-8z`} fill="#3d9ab1"/></g>)}
    </g>}
    {show("logistics") && <g className="map-layer">
      <g className="map-hotspot" role="button" tabIndex={0} aria-label="Zone logistique indicative" onClick={() => onSelect("Zone logistique · besoins à renseigner dans le module Logistique")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect("Zone logistique · besoins à renseigner dans le module Logistique"); }}><circle cx="536" cy="292" r="15" fill="#fff8e8" stroke="#d6a54b" strokeWidth="2"/><path d="M528 287h16v12h-16zM531 284h10v3h-10z" fill="#bc8936"/><text x="510" y="319">LOGISTIQUE</text></g>
    </g>}
    <g className="map-label"><rect x="333" y="198" width="166" height="27" rx="13.5"/><text x="416" y="216" textAnchor="middle">ESPLANADE · SCÈNE</text></g>
    <text className="map-small-label" x="216" y="253">ACCUEIL · TENTES INDICATIVES</text><text className="map-small-label" x="560" y="253">ESPACE ÉQUIPES</text>
    <g className="north-mark" transform="translate(751 56)"><circle r="17"/><path d="M0 9V-7m-6 6 6-7 6 7"/><text x="0" y="-22" textAnchor="middle">N</text></g>
  </svg>;
}

export default function SiteVisualizer({ event, guestCount, guestCountLoading, taskCount, teamCount, dataLoading, onOpenTasks, onOpenTeams, onOpenLogistics, onOpenParticipants }: Props) {
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const [layers, setLayers] = useState<LayerId[]>(["access", "teams", "relief", "logistics"]);
  const [selectedPoint, setSelectedPoint] = useState("");
  const eventDate = useMemo(() => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${event.event_date}T12:00:00`)), [event.event_date]);
  const toggleLayer = (layer: LayerId) => setLayers((current) => current.includes(layer) ? current.filter((item) => item !== layer) : [...current, layer]);
  return <section className="site-command" aria-labelledby="site-command-title">
    <header className="site-command-head">
      <div className="site-command-title"><span className="site-command-icon"><Layers3 size={18}/></span><div><div className="site-command-kicker"><span/> PLAN OPÉRATIONNEL · MAQUETTE</div><h2 id="site-command-title">Visualisation du site</h2><p>{event.location} <span>·</span> {eventDate}</p></div></div>
      <div className="site-plan-validation"><span className="validation-dot"/>Schéma illustratif <b>·</b> emplacements à valider</div>
    </header>
    <div className="site-command-grid">
      <div className={`site-map-card mode-${mode}`}>
        <div className="site-map-toolbar"><div className="site-map-context"><MapPin size={14}/><span>PLAN DU GAMOU</span><i>CONCEPT</i></div><div className="site-view-toggle" role="group" aria-label="Mode d’affichage du plan"><button className={mode === "3d" ? "selected" : ""} onClick={() => setMode("3d")} aria-pressed={mode === "3d"}><Boxes size={13}/>3D</button><button className={mode === "2d" ? "selected" : ""} onClick={() => setMode("2d")} aria-pressed={mode === "2d"}><Eye size={13}/>2D</button></div></div>
        <div className="site-map-stage"><SitePlan mode={mode} layers={layers} onSelect={setSelectedPoint}/><span className="map-expand-button" aria-hidden="true" title="Plan schématique"><Eye size={14}/></span>{selectedPoint && <div className="map-selection-note"><MapPin size={13}/><span>{selectedPoint}</span><button onClick={() => setSelectedPoint("")} aria-label="Fermer le détail">×</button></div>}</div>
        <div className="site-layer-toolbar"><span className="layer-label"><Layers3 size={13}/>COUCHES</span>{layerInfo.map((layer) => { const Icon = layer.icon; const active = layers.includes(layer.id); return <button key={layer.id} className={`site-layer-chip ${active ? "active" : ""}`} aria-pressed={active} onClick={() => toggleLayer(layer.id)}><Icon size={13}/>{layer.label}{active && <Check size={11}/>}</button>; })}</div>
        <div className="site-map-disclaimer"><span>ⓘ</span>Les zones, accès et itinéraires sont indicatifs. Le comité devra valider le plan réel avant le jour J.</div>
      </div>
      <aside className="site-live-rail" aria-label="Indicateurs opérationnels réels">
        <div className="live-rail-head"><span>ESPACE PARTAGÉ</span><span className="live-badge"><i/>SUPABASE</span></div>
        <p className="live-rail-intro">Indicateurs saisis par le comité, sans données de démonstration.</p>
        <button className="live-stat" onClick={onOpenTasks}><span className="live-stat-icon task"><ClipboardList size={16}/></span><span className="live-stat-copy"><small>TÂCHES</small><strong>{dataLoading ? "…" : taskCount.toLocaleString("fr-FR")}</strong><em>Ouvrir le suivi <ArrowUpRight size={11}/></em></span></button>
        <button className="live-stat" onClick={onOpenTeams}><span className="live-stat-icon team"><Users size={16}/></span><span className="live-stat-copy"><small>ÉQUIPES</small><strong>{dataLoading ? "…" : teamCount.toLocaleString("fr-FR")}</strong><em>Voir les équipes <ArrowUpRight size={11}/></em></span></button>
        <button className="live-stat" onClick={onOpenParticipants}><span className="live-stat-icon supply"><HandHeart size={16}/></span><span className="live-stat-copy"><small>ARRIVÉES COMPTÉES</small><strong>{guestCountLoading ? "…" : guestCount.toLocaleString("fr-FR")}</strong><em>Ouvrir le compteur <ArrowUpRight size={11}/></em></span></button>
        <button className="site-rail-action" onClick={onOpenLogistics}><PackageCheck size={14}/>Mettre à jour la logistique<ArrowUpRight size={12}/></button>
        <div className="site-rail-footer"><CalendarDays size={14}/><span>Gamou · {eventDate}</span></div>
      </aside>
    </div>
  </section>;
}
