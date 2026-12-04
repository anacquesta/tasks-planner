"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, Archive, ArrowDownUp, CalendarDays, Check, ChevronDown, ChevronRight, CircleAlert, Clock3, Code2, ExternalLink, Layers3, Link2, Plus, Pencil, RefreshCw, Save, Trash2, Users, X } from "lucide-react";

type Dev = { id: string; name: string; capacity: number };
type Task = { id: string; key: string; title: string; url: string; developerId: string; hours: number };
type Sprint = { id: string; name: string; start: string; end: string; developers: Dev[]; tasks: Task[]; createdAt: string };
type Store = { sprints: Sprint[] };
const empty: Store = { sprints: [] };
const uid = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
const date = (value: string) => value ? new Date(value + "T12:00:00").toLocaleDateString("pt-BR") : "—";
const parseJira = (raw: string) => {
  const value = raw.trim();
  const match = value.match(/([A-Z][A-Z0-9]+-\d+)/i);
  if (!match) return null;
  const key = match[1].toUpperCase();
  let url = value.match(/https?:\/\/[^\s)\]]+/i)?.[0] || `https://${"edp.atlassian.net"}/browse/${key}`;
  url = url.replace(/[.,;]+$/, "");
  const label = value.match(/\[\[([A-Z][A-Z0-9]+-\d+)\]\s*([^\]]*?)(?:\s*-\s*Jira)?\]\s*\(/i);
  const title = label?.[2]?.trim() || key;
  return { key, url, title };
};

export default function Home() {
  const [store, setStore] = useState<Store>(empty);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"overview" | "team" | "history">("overview");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [showSprint, setShowSprint] = useState(false);
  const [showDev, setShowDev] = useState(false);
  const [editingDev, setEditingDev] = useState<string | null>(null);
  const [showTask, setShowTask] = useState(false);
  const [sprintForm, setSprintForm] = useState({ name: "", start: "", end: "" });
  const [devForm, setDevForm] = useState({ name: "", capacity: "40" });
  const [taskForm, setTaskForm] = useState({ link: "", developerId: "", hours: "" });
  const [editingTask, setEditingTask] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/data", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os dados.");
      const next = data as Store;
      setStore(next);
      setSelected(current => next.sprints.some(s => s.id === current) ? current : next.sprints[0]?.id || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const persist = async (next: Store) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível salvar.");
      setStore(next); setNotice("Alterações salvas no GitHub.");
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao salvar."); return false; }
    finally { setSaving(false); }
  };

  const sprint = store.sprints.find(s => s.id === selected);
  const used = (devId: string) => sprint?.tasks.filter(t => t.developerId === devId).reduce((sum, t) => sum + t.hours, 0) || 0;
  const totalCapacity = sprint?.developers.reduce((sum, d) => sum + d.capacity, 0) || 0;
  const totalUsed = sprint?.tasks.reduce((sum, t) => sum + t.hours, 0) || 0;
  const remaining = totalCapacity - totalUsed;
  const tasksCount = sprint?.tasks.length || 0;
  const utilization = totalCapacity ? Math.min(100, totalUsed / totalCapacity * 100) : 0;
  const sortedSprints = useMemo(() => [...store.sprints].sort((a,b) => b.start.localeCompare(a.start)), [store.sprints]);

  const createSprint = async (event: FormEvent) => {
    event.preventDefault();
    if (!sprintForm.name.trim() || !sprintForm.start || !sprintForm.end || sprintForm.end < sprintForm.start) return;
    const nextSprint: Sprint = { id: uid(), name: sprintForm.name.trim(), start: sprintForm.start, end: sprintForm.end, developers: [], tasks: [], createdAt: new Date().toISOString() };
    if (await persist({ sprints: [nextSprint, ...store.sprints] })) { setSelected(nextSprint.id); setSprintForm({name:"",start:"",end:""}); setShowSprint(false); setTab("overview"); }
  };
  const addDeveloper = async (event: FormEvent) => {
    event.preventDefault(); if (!sprint || !devForm.name.trim() || Number(devForm.capacity) < 0) return;
    const next = { ...store, sprints: store.sprints.map(s => s.id === sprint.id ? { ...s, developers: [...s.developers, { id: uid(), name: devForm.name.trim(), capacity: Number(devForm.capacity) }] } : s) };
    if (await persist(next)) { setDevForm({name:"",capacity:"40"}); setShowDev(false); }
  };
  const addTask = async (event: FormEvent) => {
    event.preventDefault(); if (!sprint) return;
    const parsed = parseJira(taskForm.link);
    const hours = Number(taskForm.hours);
    if (!parsed || !taskForm.developerId || !Number.isFinite(hours) || hours <= 0) return;
    if (sprint.tasks.some(t => t.key === parsed.key && t.id !== editingTask)) { setError("Essa task já está cadastrada nesta sprint."); return; }
    const title = parsed.key;
    const task: Task = { id: editingTask || uid(), key: parsed.key, title: parsed.title, url: parsed.url, developerId: taskForm.developerId, hours };
    const tasks = editingTask ? sprint.tasks.map(t => t.id === editingTask ? { ...task, title: t.title } : t) : [...sprint.tasks, task];
    const next = { ...store, sprints: store.sprints.map(s => s.id === sprint.id ? { ...s, tasks } : s) };
    if (await persist(next)) { setTaskForm({link:"",developerId:"",hours:""}); setEditingTask(null); setShowTask(false); }
  };
  const removeTask = async (id: string) => {
    if (!sprint || !window.confirm("Remover esta task da sprint?")) return;
    await persist({ ...store, sprints: store.sprints.map(s => s.id === sprint.id ? { ...s, tasks: s.tasks.filter(t => t.id !== id) } : s) });
  };
  const editTask = (task: Task) => { setEditingTask(task.id); setTaskForm({link:task.url,developerId:task.developerId,hours:String(task.hours)}); setShowTask(true); };
  const removeDev = async (id: string) => {
    if (!sprint || sprint.tasks.some(t => t.developerId === id)) { setError("Transfira ou remova as tasks deste dev antes de excluí-lo."); return; }
    if (!window.confirm("Remover desenvolvedor?")) return;
    await persist({ ...store, sprints: store.sprints.map(s => s.id === sprint.id ? { ...s, developers: s.developers.filter(d => d.id !== id) } : s) });
  };
  const removeSprint = async (id: string) => {
    if (!window.confirm("Excluir esta sprint e todas as suas tasks?")) return;
    const next = { sprints: store.sprints.filter(s => s.id !== id) };
    if (await persist(next)) setSelected(next.sprints[0]?.id || "");
  };
  const toggle = (id: string) => setExpanded(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-icon"><Layers3 size={21}/></span><span>Sprint<span className="brand-light">Manager</span></span></a>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav-item ${tab === "overview" ? "active" : ""}`} onClick={() => setTab("overview")}><Activity size={18}/> Visão geral</button>
      <button className={`nav-item ${tab === "team" ? "active" : ""}`} onClick={() => setTab("team")}><Users size={18}/> Desenvolvedores</button>
      <button className={`nav-item ${tab === "history" ? "active" : ""}`} onClick={() => setTab("history")}><Archive size={18}/> Histórico</button>
      <div className="sidebar-bottom"><span className="online-dot"/> Dados compartilhados<br/><small>Sincronizados pelo GitHub</small></div>
    </aside>
    <section className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><Layers3 size={20}/> Sprint Manager</div>
        <div className="breadcrumb">Workspace <span>/</span> {tab === "overview" ? "Visão geral" : tab === "team" ? "Desenvolvedores" : "Histórico"}</div>
        <button className="icon-button" onClick={load} title="Atualizar dados"><RefreshCw size={17}/></button>
      </header>
      <div className="content">
        {error && <div className="alert error"><CircleAlert size={17}/>{error}<button onClick={() => setError("")}><X size={15}/></button></div>}
        {notice && <div className="alert success"><Check size={17}/>{notice}<button onClick={() => setNotice("")}><X size={15}/></button></div>}
        {loading ? <div className="loading"><span className="spinner"/> Carregando dados da equipe…</div> : <>
          {tab === "overview" && <>
            <div className="page-heading"><div><div className="eyebrow">PLANEJAMENTO DE SPRINT</div><h1>Visão geral</h1><p>Acompanhe a capacidade e distribua o trabalho da equipe.</p></div><button className="button primary" onClick={() => setShowSprint(true)}><Plus size={17}/> Nova sprint</button></div>
            {sprint ? <>
              <div className="sprint-toolbar"><div className="sprint-select-wrap"><Layers3 size={18}/><select value={selected} onChange={e => setSelected(e.target.value)}>{sortedSprints.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><ChevronDown size={15}/></div><div className="date-range"><CalendarDays size={15}/>{date(sprint.start)} – {date(sprint.end)}</div><button className="button ghost danger-text" onClick={() => removeSprint(sprint.id)} title="Excluir sprint"><Trash2 size={16}/></button></div>
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon violet"><Users size={18}/></div><div className="stat-label">Desenvolvedores</div><div className="stat-value">{sprint.developers.length}</div><div className="stat-foot">Na sprint atual</div></div>
                <div className="stat-card"><div className="stat-icon blue"><Clock3 size={18}/></div><div className="stat-label">Capacidade total</div><div className="stat-value">{totalCapacity}<small>h</small></div><div className="stat-foot">Horas disponíveis</div></div>
                <div className="stat-card"><div className="stat-icon orange"><ArrowDownUp size={18}/></div><div className="stat-label">Horas alocadas</div><div className="stat-value">{totalUsed}<small>h</small></div><div className="stat-foot">{tasksCount} tasks atribuídas</div></div>
                <div className="stat-card"><div className="stat-icon green"><Check size={18}/></div><div className="stat-label">Horas restantes</div><div className={`stat-value ${remaining < 0 ? "negative" : ""}`}>{remaining}<small>h</small></div><div className="stat-foot">{remaining < 0 ? "Capacidade excedida" : "Disponíveis para alocação"}</div></div>
              </div>
              <section className="panel allocation-panel"><div className="panel-heading"><div><h2>Alocação da equipe</h2><p>Horas utilizadas em relação à capacidade de cada pessoa</p></div><button className="button secondary" onClick={() => {setEditingDev(null);setDevForm({name:"",capacity:"40"});setShowDev(true);}}><Plus size={16}/> Adicionar dev</button></div>
                {sprint.developers.length === 0 ? <div className="empty-inline"><Users size={25}/><strong>Comece adicionando os desenvolvedores</strong><span>Defina a capacidade de horas de cada pessoa nesta sprint.</span><button className="button primary" onClick={() => {setEditingDev(null);setDevForm({name:"",capacity:"40"});setShowDev(true);}}>Adicionar primeiro dev</button></div> : <div className="dev-list">{sprint.developers.map(dev => { const spent = used(dev.id); const pct = dev.capacity ? spent / dev.capacity * 100 : spent > 0 ? 101 : 0; const over = pct > 100; const devTasks = sprint.tasks.filter(t => t.developerId === dev.id); return <div className="dev-row" key={dev.id}><div className="dev-avatar">{dev.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</div><div className="dev-main"><div className="dev-line"><strong>{dev.name}</strong><span className={`hours-label ${over ? "over" : ""}`}>{dev.capacity-spent}h livres <i>/</i> {dev.capacity}h</span></div><div className="progress-track"><div className={`progress-fill ${over ? "over" : ""}`} style={{width:`${Math.min(100,pct)}%`}}/></div><div className="dev-subline"><span>{devTasks.length} {devTasks.length === 1 ? "task" : "tasks"}</span><span>{spent}h utilizadas · {Math.round(pct)}%</span></div></div><button className="icon-button small" onClick={() => editDeveloper(dev)} title="Editar desenvolvedor e capacidade"><Pencil size={15}/></button><button className="icon-button small" onClick={() => toggle(dev.id)} title="Ver tasks">{expanded.includes(dev.id) ? <ChevronDown size={17}/> : <ChevronRight size={17}/>}</button></div>; })}</div>}
              </section>
              <section className="panel tasks-panel"><div className="panel-heading"><div><h2>Tasks por desenvolvedor</h2><p>Abra cada pessoa para visualizar suas atribuições.</p></div><button className="button primary" onClick={() => {setEditingTask(null);setTaskForm({link:"",developerId:sprint.developers[0]?.id||"",hours:""});setShowTask(true);}} disabled={!sprint.developers.length}><Plus size={16}/> Adicionar task</button></div>
                {!sprint.developers.length ? <div className="empty-inline compact">Adicione desenvolvedores para começar a distribuir tasks.</div> : <div className="accordion-list">{sprint.developers.map(dev => { const devTasks = sprint.tasks.filter(t => t.developerId === dev.id); const open = expanded.includes(dev.id); return <div className="accordion-item" key={dev.id}><button className="accordion-trigger" onClick={() => toggle(dev.id)}><span className="accordion-left"><span className="mini-avatar">{dev.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</span><span><strong>{dev.name}</strong><small>{devTasks.length} tasks · {used(dev.id)}h de {dev.capacity}h</small></span></span><span className="accordion-right"><b>{dev.capacity-used(dev.id)}h livres</b>{open ? <ChevronDown size={18}/> : <ChevronRight size={18}/>}</span></button>{open && <div className="task-list">{devTasks.length === 0 ? <div className="no-tasks">Nenhuma task atribuída a este desenvolvedor.</div> : devTasks.map(task => <div className="task-card" key={task.id}><div className="task-card-main"><span className="task-key">{task.key}</span><strong>{task.title}</strong><a href={task.url} target="_blank" rel="noreferrer">Abrir no Jira <ExternalLink size={13}/></a></div><div className="task-actions"><span className="task-hours">{task.hours}h</span><button className="icon-button small" onClick={() => editTask(task)} title="Editar ou realocar task"><ArrowDownUp size={15}/></button><button className="icon-button small danger-text" onClick={() => removeTask(task.id)} title="Excluir task"><Trash2 size={15}/></button></div></div>)}</div>}</div>; })}</div>}
              </section>
            </> : <div className="empty-state"><div className="empty-art"><Layers3 size={32}/></div><h2>Nenhuma sprint criada ainda</h2><p>Crie sua primeira sprint para cadastrar a equipe e começar a distribuir as tasks.</p><button className="button primary" onClick={() => setShowSprint(true)}><Plus size={17}/> Criar primeira sprint</button></div>}
          </>}
          {tab === "team" && <><div className="page-heading"><div><div className="eyebrow">CAPACIDADE E DISTRIBUIÇÃO</div><h1>Desenvolvedores</h1><p>Gerencie os integrantes e suas horas na sprint selecionada.</p></div>{sprint && <button className="button primary" onClick={() => {setEditingDev(null);setDevForm({name:"",capacity:"40"});setShowDev(true);}}><Plus size={17}/> Adicionar dev</button>}</div>{sprint ? <><div className="sprint-toolbar"><div className="sprint-select-wrap"><Layers3 size={18}/><select value={selected} onChange={e=>setSelected(e.target.value)}>{sortedSprints.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><ChevronDown size={15}/></div><span className="muted">{sprint.developers.length} integrantes</span></div><div className="team-grid">{sprint.developers.map(dev=>{const spent=used(dev.id),pct=dev.capacity?spent/dev.capacity*100:spent>0?101:0;return <div className="team-card" key={dev.id}><div className="team-card-top"><div className="dev-avatar large">{dev.name.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</div><button className="icon-button small" onClick={()=>editDeveloper(dev)} title="Editar desenvolvedor e capacidade"><Pencil size={15}/></button><button className="icon-button small danger-text" onClick={()=>removeDev(dev.id)} title="Remover dev"><Trash2 size={16}/></button></div><h3>{dev.name}</h3><p>{sprint.tasks.filter(t=>t.developerId===dev.id).length} tasks atribuídas</p><div className="progress-track"><div className={`progress-fill ${pct>100?"over":""}`} style={{width:`${Math.min(100,pct)}%`}}/></div><div className="team-hours"><strong>{dev.capacity-spent}h</strong><span>livres de {dev.capacity}h</span></div><button className="text-button" onClick={()=>{setTab("overview");setExpanded(v=>v.includes(dev.id)?v:[...v,dev.id]);}}>Ver tasks <ChevronRight size={14}/></button></div>})}{!sprint.developers.length&&<div className="empty-inline">Nenhum desenvolvedor cadastrado nesta sprint.</div>}</div></>:<div className="empty-state"><h2>Crie uma sprint primeiro</h2><button className="button primary" onClick={()=>setShowSprint(true)}>Nova sprint</button></div>}</>}
          {tab === "history" && <><div className="page-heading"><div><div className="eyebrow">REGISTROS ANTERIORES</div><h1>Histórico de sprints</h1><p>Consulte a distribuição e as estimativas salvas em cada sprint.</p></div><button className="button primary" onClick={()=>setShowSprint(true)}><Plus size={17}/> Nova sprint</button></div><div className="panel history-panel">{sortedSprints.length ? sortedSprints.map(s=>{const capacity=s.developers.reduce((a,d)=>a+d.capacity,0),hours=s.tasks.reduce((a,t)=>a+t.hours,0);return <button className="history-row" key={s.id} onClick={()=>{setSelected(s.id);setTab("overview");}}><span className="history-icon"><CalendarDays size={19}/></span><span className="history-info"><strong>{s.name}</strong><small>{date(s.start)} – {date(s.end)} · {s.developers.length} devs · {s.tasks.length} tasks</small></span><span className="history-total">{hours}h <small>/ {capacity}h</small></span><ChevronRight size={18}/></button>}) : <div className="empty-inline">As sprints criadas aparecerão aqui.</div>}</div></>}
        </>}
      </div>
      <footer className="footer"><span>SPRINT MANAGER</span><span>Dados compartilhados · GitHub</span></footer>
    </section>
    {showSprint && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowSprint(false);}}><form className="modal" onSubmit={createSprint}><div className="modal-head"><div><span className="eyebrow">NOVA ETAPA</span><h2>Criar sprint</h2></div><button type="button" className="icon-button" onClick={()=>setShowSprint(false)}><X size={18}/></button></div><label>Nome da sprint<input required autoFocus placeholder="Ex.: Sprint 25" value={sprintForm.name} onChange={e=>setSprintForm({...sprintForm,name:e.target.value})}/></label><div className="form-grid"><label>Data de início<input type="date" required value={sprintForm.start} onChange={e=>setSprintForm({...sprintForm,start:e.target.value})}/></label><label>Data de término<input type="date" required min={sprintForm.start} value={sprintForm.end} onChange={e=>setSprintForm({...sprintForm,end:e.target.value})}/></label></div><div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setShowSprint(false)}>Cancelar</button><button className="button primary" disabled={saving}><Plus size={16}/> Criar sprint</button></div></form></div>}
    {showDev && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowDev(false);}}><form className="modal" onSubmit={saveDeveloper}><div className="modal-head"><div><span className="eyebrow">EQUIPE DA SPRINT</span><h2>{editingDev ? "Editar desenvolvedor" : "Adicionar desenvolvedor"}</h2></div><button type="button" className="icon-button" onClick={()=>setShowDev(false)}><X size={18}/></button></div><label>Nome completo<input required autoFocus placeholder="Ex.: Ana Silva" value={devForm.name} onChange={e=>setDevForm({...devForm,name:e.target.value})}/></label><label>Capacidade de horas<input required type="number" min="0" step="0.5" placeholder="0" value={devForm.capacity} onChange={e=>setDevForm({...devForm,capacity:e.target.value})}/></label><div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setShowDev(false)}>Cancelar</button><button className="button primary" disabled={saving}><Save size={16}/> {editingDev ? "Salvar alterações" : "Adicionar"}</button></div></form></div>}
    {showTask && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowTask(false);}}><form className="modal" onSubmit={addTask}><div className="modal-head"><div><span className="eyebrow">DISTRIBUIÇÃO DE TRABALHO</span><h2>{editingTask?"Editar task":"Adicionar task"}</h2></div><button type="button" className="icon-button" onClick={()=>setShowTask(false)}><X size={18}/></button></div><label>Link da task do Jira<div className="input-with-icon"><Link2 size={16}/><input required autoFocus placeholder="https://empresa.atlassian.net/browse/PROJ-123" value={taskForm.link} onChange={e=>setTaskForm({...taskForm,link:e.target.value})}/></div></label>{parseJira(taskForm.link)&&<div className="parsed-preview"><Check size={15}/> Código identificado: <strong>{parseJira(taskForm.link)?.key}</strong></div>}<label>Desenvolvedor responsável<select required value={taskForm.developerId} onChange={e=>setTaskForm({...taskForm,developerId:e.target.value})}><option value="">Selecione um desenvolvedor</option>{sprint?.developers.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label>Horas estimadas<input required type="number" min="0.5" step="0.5" placeholder="Ex.: 8" value={taskForm.hours} onChange={e=>setTaskForm({...taskForm,hours:e.target.value})}/></label><p className="form-hint">O código será extraído do link. Você pode alterar o responsável para realocar esta task a outro desenvolvedor e ajustar as horas estimadas.</p><div className="modal-actions"><button type="button" className="button secondary" onClick={()=>setShowTask(false)}>Cancelar</button><button className="button primary" disabled={saving}><Save size={16}/> {editingTask?"Salvar alterações":"Adicionar task"}</button></div></form></div>}
    {saving && <div className="saving-pill"><span className="spinner"/> Salvando no GitHub…</div>}
  </main>;
}
