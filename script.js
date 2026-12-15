const STORAGE_KEY = "meuPlanner_estudos_v1";
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const dateFromISO = value => {
  if (!value) return new Date();
  const [y,m,d] = value.split("-").map(Number);
  return new Date(y,m-1,d);
};
const formatDate = value => dateFromISO(value).toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"});
const shortDate = value => dateFromISO(value).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2,8)}`;

const defaultData = {
  tasks: [],
  subjects: [
    {id:"mat",name:"Matemática",color:"#9b8cff"},
    {id:"por",name:"Português",color:"#61b8e8"},
    {id:"his",name:"História",color:"#f0ad65"},
    {id:"geo",name:"Geografia",color:"#57c9a5"},
    {id:"cie",name:"Ciências",color:"#ed7f9b"}
  ],
  exams: []
};
let data = loadData();
let currentFilter = "all";
let calendarDate = new Date();
let selectedDate = todayISO();

function loadData(){
  try{
    const saved = localStorage.getItem(STORAGE_KEY);
    if(!saved) return structuredClone(defaultData);
    const parsed = JSON.parse(saved);
    return {
      tasks:Array.isArray(parsed.tasks)?parsed.tasks:[],
      subjects:Array.isArray(parsed.subjects)?parsed.subjects:[],
      exams:Array.isArray(parsed.exams)?parsed.exams:[]
    };
  }catch(error){
    console.error("Não foi possível carregar os dados:",error);
    return structuredClone(defaultData);
  }
}
function saveData(){
  try{
    localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
  }catch(error){
    showToast("Não foi possível salvar. Exporte um backup dos seus dados.");
  }
}
function escapeHTML(value){
  return String(value ?? "").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function showToast(message){
  const toast=document.getElementById("toast");
  toast.textContent=message;toast.classList.add("show");
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2600);
}
function subjectById(id){return data.subjects.find(subject=>subject.id===id)}
function subjectName(id){return subjectById(id)?.name || "Sem matéria"}
function taskMarkup(task,showDate=true){
  const subject=subjectById(task.subjectId);
  return `<article class="task-row ${task.done?"completed":""}">
    <input class="task-check" type="checkbox" data-toggle-task="${task.id}" ${task.done?"checked":""} aria-label="Marcar tarefa como concluída">
    <div class="task-main"><div class="task-title">${escapeHTML(task.title)}</div>
      ${task.details?`<div class="task-details">${escapeHTML(task.details)}</div>`:""}
      <div class="task-meta">${subject?`<span class="tag" style="color:${subject.color};background:${subject.color}20">${escapeHTML(subject.name)}</span>`:""}
      ${showDate?`<span class="task-date">${shortDate(task.date)}</span>`:""}</div>
    </div>
    <div class="row-actions"><button class="small-action" data-edit-task="${task.id}" title="Editar">✎</button><button class="small-action delete" data-delete-task="${task.id}" title="Excluir">×</button></div>
  </article>`;
}
function emptyState(title,message){return `<div class="empty-state"><div class="empty-icon">✦</div><strong>${title}</strong>${message}</div>`}
function renderDashboard(){
  const today= todayISO();
  const todays=data.tasks.filter(task=>task.date===today);
  const done=todays.filter(task=>task.done).length;
  document.getElementById("todayCount").textContent=todays.length;
  document.getElementById("doneCount").textContent=done;
  document.getElementById("examCount").textContent=data.exams.filter(exam=>exam.date>=today).length;
  document.getElementById("subjectCount").textContent=data.subjects.length;
  const percent=todays.length?Math.round(done/todays.length*100):0;
  document.getElementById("progressPercent").textContent=`${percent}%`;
  document.getElementById("progressRing").style.background=`conic-gradient(var(--accent) ${percent*3.6}deg,#30313d 0deg)`;
  document.getElementById("progressCaption").textContent=todays.length?`${done} de ${todays.length} tarefas concluídas hoje.`:"Comece adicionando uma tarefa para hoje.";
  document.getElementById("todayTasks").innerHTML=todays.length?todays.map(task=>taskMarkup(task,false)).join(""):emptyState("Dia livre por enquanto","Adicione uma tarefa para montar seu plano de hoje.");
  const next=data.exams.filter(exam=>exam.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
  document.getElementById("nextExam").innerHTML=next?`<div><strong>${escapeHTML(next.title)}</strong><small>${escapeHTML(subjectName(next.subjectId))}</small></div><span class="exam-date">${shortDate(next.date)}</span>`:`<span class="muted">Nenhuma prova cadastrada.</span>`;
}
function renderTasks(){
  const search=document.getElementById("taskSearch").value.trim().toLowerCase();
  let tasks=[...data.tasks].sort((a,b)=>a.date.localeCompare(b.date));
  if(currentFilter==="pending")tasks=tasks.filter(task=>!task.done);
  if(currentFilter==="done")tasks=tasks.filter(task=>task.done);
  if(search)tasks=tasks.filter(task=>(task.title+" "+task.details+" "+subjectName(task.subjectId)).toLowerCase().includes(search));
  document.getElementById("allTasks").innerHTML=tasks.length?tasks.map(task=>taskMarkup(task)).join(""):emptyState("Nada por aqui ainda","Adicione uma tarefa ou ajuste os filtros.");
}
function renderSubjects(){
  const grid=document.getElementById("subjectsGrid");
  grid.innerHTML=data.subjects.length?data.subjects.map(subject=>{
    const count=data.tasks.filter(task=>task.subjectId===subject.id).length;
    return `<article class="subject-card"><h3><span class="subject-color" style="background:${subject.color}"></span>${escapeHTML(subject.name)}</h3><p>Organize os conteúdos e tarefas desta matéria.</p><div class="subject-bottom"><span>${count} tarefa(s) cadastrada(s)</span><div class="subject-actions"><button class="small-action" data-edit-subject="${subject.id}" title="Renomear">✎</button><button class="small-action delete" data-delete-subject="${subject.id}" title="Excluir">×</button></div></div></article>`;
  }).join(""):emptyState("Nenhuma matéria cadastrada","Adicione as matérias que você estuda.");
  updateSubjectOptions();
}
function renderExams(){
  const today=todayISO();
  const future=data.exams.filter(exam=>exam.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
  document.getElementById("examSummary").innerHTML=`<div class="exam-summary-card"><strong>${future.length}</strong><span>Provas futuras</span></div><div class="exam-summary-card"><strong>${data.exams.length}</strong><span>Total cadastrado</span></div>`;
  const sorted=[...data.exams].sort((a,b)=>a.date.localeCompare(b.date));
  document.getElementById("examsList").innerHTML=sorted.length?sorted.map(exam=>{
    const days=Math.ceil((dateFromISO(exam.date)-dateFromISO(today))/86400000);
    const label=days<0?"Realizada":days===0?"É hoje":`Faltam ${days} dia(s)`;
    return `<article class="exam-card"><div class="exam-card-top"><div><h3>${escapeHTML(exam.title)}</h3><span class="tag">${escapeHTML(subjectName(exam.subjectId))}</span></div><span class="exam-date">${shortDate(exam.date)}</span></div>${exam.content?`<p>${escapeHTML(exam.content)}</p>`:""}<div class="subject-bottom" style="margin-top:14px"><span>${label}</span><button class="small-action delete" data-delete-exam="${exam.id}">Excluir ×</button></div></article>`;
  }).join(""):emptyState("Nenhuma prova cadastrada","Adicione as datas das próximas avaliações.");
}
function renderCalendar(){
  const year=calendarDate.getFullYear(),month=calendarDate.getMonth();
  document.getElementById("calendarMonth").textContent=calendarDate.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  const first=new Date(year,month,1),startDay=first.getDay(),daysInMonth=new Date(year,month+1,0).getDate();
  const prevDays=new Date(year,month,0).getDate();
  const weekdays=["DOM","SEG","TER","QUA","QUI","SEX","SÁB"];
  let html=weekdays.map(day=>`<div class="calendar-weekday">${day}</div>`).join("");
  for(let i=0;i<42;i++){
    let day,cellMonth=month,cellYear=year;
    if(i<startDay){day=prevDays-startDay+i+1;cellMonth--;if(cellMonth<0){cellMonth=11;cellYear--}}
    else if(i>=startDay+daysInMonth){day=i-(startDay+daysInMonth)+1;cellMonth++;if(cellMonth>11){cellMonth=0;cellYear++}}
    else day=i-startDay+1;
    const iso=`${cellYear}-${String(cellMonth+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
    const taskExists=data.tasks.some(task=>task.date===iso);
    const examExists=data.exams.some(exam=>exam.date===iso);
    html+=`<button class="calendar-day ${cellMonth!==month?"muted-day":""} ${iso===selectedDate?"selected":""} ${iso===todayISO()?"today":""}" data-calendar-date="${iso}"><span class="day-number">${day}</span><span class="day-dots">${taskExists?'<i class="day-dot"></i>':""}${examExists?'<i class="day-dot exam-dot"></i>':""}</span></button>`;
  }
  document.getElementById("calendarGrid").innerHTML=html;
  document.getElementById("selectedDateTitle").textContent=dateFromISO(selectedDate).toLocaleDateString("pt-BR",{day:"numeric",month:"long"});
  const tasks=data.tasks.filter(task=>task.date===selectedDate);
  const exams=data.exams.filter(exam=>exam.date===selectedDate);
  let items=tasks.map(task=>taskMarkup(task,false)).join("");
  exams.forEach(exam=>items+=`<article class="task-row"><div class="task-main"><div class="task-title">◇ ${escapeHTML(exam.title)}</div><div class="task-meta"><span class="tag">${escapeHTML(subjectName(exam.subjectId))}</span><span class="task-date">Prova</span></div></div><button class="small-action delete" data-delete-exam="${exam.id}">×</button></article>`);
  document.getElementById("selectedDateItems").innerHTML=items||emptyState("Dia sem compromissos","Você não cadastrou tarefas ou provas para esta data.");
}
function updateSubjectOptions(){
  const options=data.subjects.map(subject=>`<option value="${subject.id}">${escapeHTML(subject.name)}</option>`).join("");
  document.getElementById("taskSubject").innerHTML='<option value="">Sem matéria específica</option>'+options;
  document.getElementById("examSubject").innerHTML='<option value="">Selecione uma matéria</option>'+options;
}
function renderAll(){renderDashboard();renderTasks();renderSubjects();renderExams();renderCalendar();saveData()}
function showView(name){
  document.querySelectorAll(".view").forEach(view=>view.classList.remove("active"));
  document.getElementById(name+"View").classList.add("active");
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.view===name));
  const labels={dashboard:"Visão geral",tasks:"Minhas tarefas",study:"Plano de estudos",exams:"Provas",calendar:"Calendário"};
  document.getElementById("pageName").textContent=labels[name];
  document.getElementById("sidebar").classList.remove("open");
  if(name==="calendar")renderCalendar();
}
function openModal(id){document.getElementById(id).classList.add("open")}
function closeModal(id){document.getElementById(id).classList.remove("open")}
let editingTaskId=null;
function openTaskModal(task=null,date=todayISO()){
  editingTaskId=task?.id||null;
  document.getElementById("modalTitle").textContent=task?"Editar tarefa":"Adicionar tarefa";
  document.getElementById("taskTitle").value=task?.title||"";
  document.getElementById("taskSubject").value=task?.subjectId||"";
  document.getElementById("taskDate").value=task?.date||date;
  document.getElementById("taskDetails").value=task?.details||"";
  openModal("modalBackdrop");setTimeout(()=>document.getElementById("taskTitle").focus(),50);
}
function deleteTask(id){
  if(!confirm("Excluir esta tarefa?"))return;
  data.tasks=data.tasks.filter(task=>task.id!==id);renderAll();showToast("Tarefa excluída.");
}
function deleteExam(id){
  if(!confirm("Excluir esta prova?"))return;
  data.exams=data.exams.filter(exam=>exam.id!==id);renderAll();showToast("Prova excluída.");
}
function deleteSubject(id){
  const subject=subjectById(id);if(!subject)return;
  if(!confirm(`Excluir a matéria "${subject.name}"? As tarefas e provas dela ficarão sem matéria.`))return;
  data.subjects=data.subjects.filter(item=>item.id!==id);
  data.tasks.forEach(task=>{if(task.subjectId===id)task.subjectId=""});
  data.exams.forEach(exam=>{if(exam.subjectId===id)exam.subjectId=""});
  renderAll();showToast("Matéria excluída.");
}

document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.go)));
document.querySelectorAll("[data-open-task]").forEach(button=>button.addEventListener("click",()=>openTaskModal()));
document.getElementById("mobileMenu").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.querySelectorAll(".close-modal").forEach(button=>button.addEventListener("click",()=>closeModal("modalBackdrop")));
document.querySelectorAll(".close-subject").forEach(button=>button.addEventListener("click",()=>closeModal("subjectBackdrop")));
document.querySelectorAll(".close-exam").forEach(button=>button.addEventListener("click",()=>closeModal("examBackdrop")));
document.querySelectorAll(".modal-backdrop").forEach(backdrop=>backdrop.addEventListener("click",event=>{if(event.target===backdrop)backdrop.classList.remove("open")}));

document.getElementById("taskForm").addEventListener("submit",event=>{
  event.preventDefault();
  const task={id:editingTaskId||uid(),title:document.getElementById("taskTitle").value.trim(),subjectId:document.getElementById("taskSubject").value,date:document.getElementById("taskDate").value,details:document.getElementById("taskDetails").value.trim(),done:false};
  if(!task.title||!task.date)return;
  if(editingTaskId){const old=data.tasks.find(item=>item.id===editingTaskId);task.done=old?.done||false;data.tasks=data.tasks.map(item=>item.id===editingTaskId?task:item)}
  else data.tasks.push(task);
  closeModal("modalBackdrop");renderAll();showToast(editingTaskId?"Tarefa atualizada!":"Tarefa salva!");
});
document.getElementById("taskSearch").addEventListener("input",renderTasks);
document.getElementById("taskFilters").addEventListener("click",event=>{
  const button=event.target.closest("[data-filter]");if(!button)return;
  currentFilter=button.dataset.filter;
  document.querySelectorAll(".filter-pill").forEach(item=>item.classList.toggle("selected",item===button));renderTasks();
});
document.getElementById("addSubjectBtn").addEventListener("click",()=>{document.getElementById("subjectModalTitle").textContent="Nova matéria";document.getElementById("subjectName").value="";document.getElementById("subjectColor").value="#9b8cff";openModal("subjectBackdrop")});
document.getElementById("subjectForm").addEventListener("submit",event=>{
  event.preventDefault();const name=document.getElementById("subjectName").value.trim();if(!name)return;
  data.subjects.push({id:uid(),name,color:document.getElementById("subjectColor").value});
  closeModal("subjectBackdrop");renderAll();showToast("Matéria adicionada!");
});
document.getElementById("addExamBtn").addEventListener("click",()=>{document.getElementById("examForm").reset();document.getElementById("examDate").value=todayISO();openModal("examBackdrop")});
document.getElementById("examForm").addEventListener("submit",event=>{
  event.preventDefault();const exam={id:uid(),title:document.getElementById("examTitle").value.trim(),subjectId:document.getElementById("examSubject").value,date:document.getElementById("examDate").value,content:document.getElementById("examContent").value.trim()};
  if(!exam.title||!exam.date)return;
  data.exams.push(exam);closeModal("examBackdrop");renderAll();showToast("Prova cadastrada!");
});
document.getElementById("prevMonth").addEventListener("click",()=>{calendarDate.setMonth(calendarDate.getMonth()-1);renderCalendar()});
document.getElementById("nextMonth").addEventListener("click",()=>{calendarDate.setMonth(calendarDate.getMonth()+1);renderCalendar()});
document.getElementById("addOnSelectedDate").addEventListener("click",()=>openTaskModal(null,selectedDate));

document.addEventListener("click",event=>{
  const toggle=event.target.closest("[data-toggle-task]");
  if(toggle){const task=data.tasks.find(item=>item.id===toggle.dataset.toggleTask);if(task){task.done=toggle.checked;renderAll()}return}
  const edit=event.target.closest("[data-edit-task]");
  if(edit){const task=data.tasks.find(item=>item.id===edit.dataset.editTask);if(task)openTaskModal(task);return}
  const del=event.target.closest("[data-delete-task]");
  if(del){deleteTask(del.dataset.deleteTask);return}
  const examDel=event.target.closest("[data-delete-exam]");
  if(examDel){deleteExam(examDel.dataset.deleteExam);return}
  const date=event.target.closest("[data-calendar-date]");
  if(date){selectedDate=date.dataset.calendarDate;calendarDate=dateFromISO(selectedDate);renderCalendar();return}
  const subjectDel=event.target.closest("[data-delete-subject]");
  if(subjectDel){deleteSubject(subjectDel.dataset.deleteSubject);return}
  const subjectEdit=event.target.closest("[data-edit-subject]");
  if(subjectEdit){
    const subject=subjectById(subjectEdit.dataset.editSubject);if(!subject)return;
    const newName=prompt("Novo nome da matéria:",subject.name);
    if(newName&&newName.trim()){subject.name=newName.trim();renderAll();showToast("Matéria atualizada!")}
  }
});

document.getElementById("exportBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const link=document.createElement("a");
  link.href=url;link.download=`meu-planner-backup-${todayISO()}.json`;link.click();URL.revokeObjectURL(url);
  showToast("Backup exportado!");
});
document.getElementById("importInput").addEventListener("change",async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    const imported=JSON.parse(await file.text());
    if(!imported||!Array.isArray(imported.tasks)||!Array.isArray(imported.subjects)||!Array.isArray(imported.exams))throw new Error("Formato inválido");
    if(!confirm("Importar este backup vai substituir os dados atuais. Continuar?"))return;
    data={tasks:imported.tasks,subjects:imported.subjects,exams:imported.exams};renderAll();showToast("Backup restaurado!");
  }catch(error){showToast("Esse arquivo não parece ser um backup válido.")}
  finally{event.target.value=""}
});

const now=new Date();
document.getElementById("todayLabel").textContent=now.toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});
document.getElementById("fullDate").textContent=now.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).toUpperCase();
renderAll();
