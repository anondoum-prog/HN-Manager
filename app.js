const MATERIALS = 2960, LABOR = 1245;
const QUARTERS = ["Α","Β","Γ","Δ"];
const STORAGE_KEY = "hn-manager-v2";
let db = loadDB(), activeQuarter = 0, activeCategory = "materials";

const $ = id => document.getElementById(id);
const euro = n => new Intl.NumberFormat("el-GR",{style:"currency",currency:"EUR"}).format(n);
const fmt = n => euro(n);
const qName = i => `Τρίμηνο ${QUARTERS[i]}`;

function blankYear(year){
  const quarters = QUARTERS.map((_,i)=>({
    closed:false, transferred:false,
    balances:{
      materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},
      labor:{cash:LABOR*.2,credit:LABOR*.8}
    },
    expenses:[]
  }));
  return {year,quarters};
}
function loadDB(){try{const v=JSON.parse(localStorage.getItem(STORAGE_KEY));if(v)return v;const old=JSON.parse(localStorage.getItem("hn-manager-prototype-v1"));return {active:"default",companies:[{id:"default",name:"Κύρια εταιρεία",funds:[],years:old?.years||{}}]}}catch{return {active:"default",companies:[{id:"default",name:"Κύρια εταιρεία",funds:[],years:{}}]}}}
function company(){return db.companies.find(c=>c.id===db.active)}
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}catch{alert("Η αποθήκευση απέτυχε. Μην κλείσεις τη σελίδα.")}}
function yearData(){const y=Number($("yearSelect").value);return company().years[y]||(company().years[y]=blankYear(y))}
function base(){return {materials:{cash:592,credit:2368},labor:{cash:249,credit:996}}}
function rebuild(y){y.quarters.forEach((q,i)=>{q.opening=base();if(i&&y.quarters[i-1].closed){const prev=y.quarters[i-1];for(const c of ["materials","labor"])for(const t of ["cash","credit"])q.opening[c][t]+=i===3?Math.min(0,prev.balances[c][t]):prev.balances[c][t]}recalcQuarter(q)})}
function companyOptions(){const el=$("companySelect");el.replaceChildren();db.companies.forEach(c=>el.add(new Option(c.name,c.id)));el.value=db.active}
function funds(){const el=$("fundSelect");el.replaceChildren(new Option("Χωρίς φορέα",""));company().funds.forEach(f=>el.add(new Option(f,f)))}
function stats(){const sums=new Map(company().funds.map(f=>[f,0]));yearData().quarters.forEach(q=>q.expenses.filter(e=>e.status!=="draft").forEach(e=>{const f=e.fund||"Χωρίς φορέα";sums.set(f,(sums.get(f)||0)+e.amount)}));$("fundStats").innerHTML=[...sums].sort((a,b)=>b[1]-a[1]).map(([f,v])=>`<div class="statrow"><strong>${escapeHTML(f)}</strong><span>${fmt(v)} · ${(v/16820*100).toFixed(1)}%</span><div class="statbar"><i style="width:${Math.min(100,v/16820*100)}%"></i></div></div>`).join("")||"Δεν υπάρχουν φορείς ακόμη."}
function sumAnnual(){
  let cash=0,credit=0;
  yearData().quarters.forEach((q,i)=>{
    // Closed quarters A-C have already transferred their balances forward.
    // Keep the final quarter's closing balance visible in the annual summary.
    if(!q.closed || i===3){
      ["materials","labor"].forEach(c=>{cash+=q.balances[c].cash;credit+=q.balances[c].credit});
    }
  });
  return {cash,credit,total:cash+credit};
}
function paintAnnual(){
  const b=sumAnnual();
  for(const [c,id] of [["materials","annualMaterials"],["labor","annualLabor"]]) $(id).textContent=fmt(yearData().quarters.reduce((n,q,i)=>n+(!q.closed||i===3?q.balances[c].cash+q.balances[c].credit:0),0));
  $("annualCash").textContent=fmt(b.cash);
  $("annualCredit").textContent=fmt(b.credit);
  $("annualTotal").textContent=fmt(b.total);
  [$("annualCash"),$("annualCredit"),$("annualTotal")].forEach(el=>el.classList.toggle("negative",parseFloat(el.textContent.replace(/[^\d,-]/g,"").replace(".","").replace(",","."))<0));
}
function initYears(){
  const sel=$("yearSelect"), current=new Date().getFullYear();
  for(let y=current-2;y<=current+3;y++){const o=document.createElement("option");o.value=y;o.textContent=y;sel.append(o)}
  sel.value=current;
  if(!company().years[current]) company().years[current]=blankYear(current);
  save();
}
function renderHome(){
  rebuild(yearData());companyOptions();stats();
  $("homeView").classList.remove("hidden");$("quarterView").classList.add("hidden");
  paintAnnual();
  const grid=$("quarterGrid");grid.innerHTML="";
  yearData().quarters.forEach((q,i)=>{
    const total=q.balances.materials.cash+q.balances.materials.credit+q.balances.labor.cash+q.balances.labor.credit;
    const btn=document.createElement("button");btn.className="quarter-card"+(q.closed?" closed":"");
    btn.innerHTML=`<strong>${qName(i)}</strong><span>${q.expenses.length} καταχωρημένες δαπάνες</span><b class="mini-total">${fmt(total)}</b>`;
    btn.addEventListener("click",()=>openQuarter(i));grid.append(btn);
  });
}
function openQuarter(i){
  activeQuarter=i;$("homeView").classList.add("hidden");$("quarterView").classList.remove("hidden");
  const q=yearData().quarters[i];
  $("quarterTitle").textContent=qName(i);$("quarterEyebrow").textContent=qName(i).toUpperCase();
  $("quarterStatus").textContent=q.closed?"Οριστικοποιημένο":"Σε εξέλιξη";
  $("quarterStatus").style.background=q.closed?"#e8f4ee":"#edf2f7";
  $("finalizeButton").disabled=q.closed;
  $("undoQuarterButton").classList.toggle("hidden",!q.closed);
  $("undoQuarterButton").disabled=!!yearData().quarters[activeQuarter+1]?.closed;
  $("finalizeButton").textContent=q.closed?"Το τρίμηνο έχει οριστικοποιηθεί":"Έλεγχος και οριστικοποίηση";
  renderQuarter();
}
function setBalance(id,n){const el=$(id);el.textContent=fmt(n);el.classList.toggle("negative",n<0)}
function renderQuarter(){
  const q=yearData().quarters[activeQuarter];
  setBalance("materialsCash",q.balances.materials.cash);setBalance("materialsCredit",q.balances.materials.credit);
  setBalance("materialsTotal",q.balances.materials.cash+q.balances.materials.credit);
  setBalance("laborCash",q.balances.labor.cash);setBalance("laborCredit",q.balances.labor.credit);
  setBalance("laborTotal",q.balances.labor.cash+q.balances.labor.credit);
  $("expenseCount").textContent=`${q.expenses.length} δαπάνες`;
  const list=$("expenseList");list.innerHTML="";
  if(!q.expenses.length){list.innerHTML='<div class="empty-state">Δεν υπάρχουν ακόμη δαπάνες σε αυτό το τρίμηνο.</div>';return}
  [...q.expenses].reverse().forEach(e=>{
    const row=document.createElement("div");row.className="expense-item";
    const category=e.category==="materials"?"Υλικά":"Εργασία", payment=e.payment==="cash"?"Μετρητά":"Επί πιστώσει";
    if(!e.status)e.status="posted";
    const status=e.status==="draft"?"Πρόχειρη":e.status==="reversed"?"Αναιρεμένη":"Οριστικοποιημένη";
    row.innerHTML=`<div class="expense-main"><strong>${escapeHTML(e.description)}</strong><span>${category} · ${payment} · ${escapeHTML(e.date)} · ${status} · ${escapeHTML(e.fund||"Χωρίς φορέα")}${e.notes?" · "+escapeHTML(e.notes):""}${e.receiptName?" · 📎 "+escapeHTML(e.receiptName):""}</span></div><div class="expense-amount">${fmt(e.amount)}</div><div class="expense-actions"><button class="text-button" data-edit="${e.id}">Επεξεργασία</button>${e.status==="draft"?`<button class="text-button" data-post="${e.id}">Οριστικοποίηση</button>`:e.status==="posted"?`<button class="text-button" data-undo="${e.id}">Αναίρεση</button>`:""}<button class="text-button" data-delete="${e.id}">Διαγραφή</button></div>`;
    if(q.closed)row.querySelector(".expense-actions").remove();else if(e.status!=="draft")row.querySelectorAll("[data-edit],[data-delete]").forEach(b=>b.remove());
    list.append(row);
  });
  list.querySelectorAll("[data-post]").forEach(b=>b.addEventListener("click",()=>postExpense(b.dataset.post)));
  list.querySelectorAll("[data-undo]").forEach(b=>b.addEventListener("click",()=>undoExpense(b.dataset.undo)));
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editExpense(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteExpense(b.dataset.delete)));
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openExpense(category,id=null){
  const q=yearData().quarters[activeQuarter];if(q.closed)return;
  activeCategory=category;
  $("expenseForm").reset();funds();$("expenseId").value="";
  $("expenseDate").value=new Date().toISOString().slice(0,10);
  $("receipt").value="";
  if(id){
    const e=q.expenses.find(x=>x.id===id);if(!e)return;
    $("expenseId").value=e.id;$("description").value=e.description;$("amount").value=e.amount;
    $("expenseDate").value=e.date;$("paymentType").value=e.payment;$("notes").value=e.notes||"";
    activeCategory=e.category;$("fundSelect").value=e.fund||"";
  }
  $("expenseDialog").showModal();renderProjection();
}
function editExpense(id){const e=yearData().quarters[activeQuarter].expenses.find(x=>x.id===id);if(e)openExpense(e.category,id)}
function recalcQuarter(q){
  // Rebuild balances from the quarter's opening allocations and recorded expenses.
  // Stored opening balances include transfers from the previous quarter.
  const opening=q.opening || {materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},labor:{cash:LABOR*.2,credit:LABOR*.8}};
  q.balances=JSON.parse(JSON.stringify(opening));
  q.expenses.filter(e=>e.status!=="draft").forEach(e=>{
    let cash=q.balances[e.category].cash, credit=q.balances[e.category].credit, left=e.amount;
    if(e.payment==="credit"){
      const used=Math.min(Math.max(credit,0),left);credit-=used;left-=used;
      const cashUsed=Math.min(Math.max(cash,0),left);cash-=cashUsed;left-=cashUsed;
      if(left>0)credit-=left; // debt retains the requested payment type
    }else{
      const used=Math.min(Math.max(cash,0),left);cash-=used;left-=used;
      const creditUsed=Math.min(Math.max(credit,0),left);credit-=creditUsed;left-=creditUsed;
      if(left>0)cash-=left;
    }
    q.balances[e.category]={cash,credit};
  });
}
function saveExpense(ev){
  ev.preventDefault();const q=yearData().quarters[activeQuarter];if(q.closed)return;
  const id=$("expenseId").value, file=$("receipt").files[0];
  const existing=id?q.expenses.find(x=>x.id===id):null;
  const e={id:id||crypto.randomUUID(),description:$("description").value.trim(),amount:Number($("amount").value),date:$("expenseDate").value,payment:$("paymentType").value,category:activeCategory,fund:$("fundSelect").value,notes:$("notes").value.trim(),receiptName:file?file.name:(existing?.receiptName||""),status:existing?.status||"draft"};
  if(!e.description||!e.date||!Number.isFinite(e.amount)||e.amount<=0)return;
  if(existing&&existing.status!=="draft")return;if(existing)Object.assign(existing,e);else q.expenses.push(e);
  recalcQuarter(q);save();$("expenseDialog").close();renderQuarter();paintAnnual();toast("Η δαπάνη αποθηκεύτηκε.");
}
function projectedBalances(q, candidate){
  const copy=JSON.parse(JSON.stringify(q));
  if(candidate){
    const ix=copy.expenses.findIndex(x=>x.id===candidate.id);
    if(ix>=0)copy.expenses[ix]={...candidate,status:"posted"};
    else copy.expenses.push({...candidate,status:"posted"});
  }
  recalcQuarter(copy);return copy.balances;
}
function renderProjection(){
  const amount=Number($("amount").value), desc=$("description").value.trim();
  const box=$("projectionBox");
  if(!Number.isFinite(amount)||amount<=0){box.textContent="Συμπλήρωσε ποσό για να δεις τα προβλεπόμενα υπόλοιπα.";return}
  const q=yearData().quarters[activeQuarter], id=$("expenseId").value;
  const existing=id?q.expenses.find(x=>x.id===id):null;
  const candidate={id:id||"preview",amount,payment:$("paymentType").value,category:activeCategory,status:"posted"};
  const before=JSON.parse(JSON.stringify(q.balances));
  const after=projectedBalances(q,candidate);
  const oldStatus=existing?.status;
  // Annual projection replaces this quarter's current contribution with projected contribution.
  const annual=sumAnnual();
  let annualCash=annual.cash, annualCredit=annual.credit;
  if(!q.closed){["materials","labor"].forEach(c=>{annualCash+=after[c].cash-before[c].cash;annualCredit+=after[c].credit-before[c].credit})}
  box.innerHTML=`<strong>Προβλεπόμενα υπόλοιπα μετά την οριστικοποίηση</strong><div class="projection-grid"><div><b>Τρέχον τρίμηνο</b><span>Μετρητά: ${fmt(after.materials.cash+after.labor.cash)}</span><span>Πίστωση: ${fmt(after.materials.credit+after.labor.credit)}</span><span>Σύνολο: ${fmt(after.materials.cash+after.materials.credit+after.labor.cash+after.labor.credit)}</span></div><div><b>Ολόκληρο έτος</b><span>Μετρητά: ${fmt(annualCash)}</span><span>Πίστωση: ${fmt(annualCredit)}</span><span>Σύνολο: ${fmt(annualCash+annualCredit)}</span></div></div><small>Υπολογισμός με βάση την πρόχειρη δαπάνη και τους κανόνες κάλυψης μετρητών/πίστωσης.</small>`;
}
function projectionText(q,e){const b=projectedBalances(q,e),a=sumAnnual();let cash=a.cash,credit=a.credit;for(const c of ["materials","labor"]){cash+=b[c].cash-q.balances[c].cash;credit+=b[c].credit-q.balances[c].credit}return ["Τρίμηνο: "+fmt(b.materials.cash+b.materials.credit+b.labor.cash+b.labor.credit),"Έτος: "+fmt(cash+credit),"Έτος μετρητά: "+fmt(cash),"Έτος πίστωση: "+fmt(credit)].join("\n")}
function postExpense(id){
 const q=yearData().quarters[activeQuarter],e=q.expenses.find(x=>x.id===id);if(!e||q.closed)return;
 if(!confirm("Οριστικοποίηση δαπάνης;\n"+projectionText(q,e)))return; e.status="posted";recalcQuarter(q);save();renderQuarter();paintAnnual();toast("Η δαπάνη οριστικοποιήθηκε.");
}
function undoExpense(id){
 const q=yearData().quarters[activeQuarter],e=q.expenses.find(x=>x.id===id);if(!e||q.closed)return;
 if(!confirm("Να αναιρεθεί η οριστικοποίηση αυτής της δαπάνης; Θα επιστρέψει στα πρόχειρα."))return;
 e.status="draft";recalcQuarter(q);save();renderQuarter();paintAnnual();toast("Η οριστικοποίηση αναιρέθηκε.");
}
function deleteExpense(id){
  if(!confirm("Να διαγραφεί αυτή η δαπάνη;"))return;
  const q=yearData().quarters[activeQuarter];if(q.closed||q.expenses.find(e=>e.id===id)?.status!=="draft")return;q.expenses=q.expenses.filter(e=>e.id!==id);recalcQuarter(q);save();renderQuarter();paintAnnual();toast("Η δαπάνη διαγράφηκε.");
}
function canClose(){const qs=yearData().quarters,q=qs[activeQuarter];if(q.closed)return false;if(qs.slice(0,activeQuarter).some(x=>!x.closed)){alert("Κλείσε πρώτα τα προηγούμενα τρίμηνα.");return false}if(q.expenses.some(e=>e.status==="draft")){alert("Οριστικοποίησε ή διέγραψε πρώτα τις πρόχειρες δαπάνες.");return false}return true}
function finalizePreview(){if(!canClose())return;const q=yearData().quarters[activeQuarter];let lost=0,rows="";for(const c of ["materials","labor"])for(const t of ["cash","credit"]){const v=q.balances[c][t],transfer=activeQuarter===3?0:activeQuarter===2?Math.min(0,v):v;if(activeQuarter===2)lost+=Math.max(0,v);rows+=`<tr><td>${c==="materials"?"Υλικά":"Εργασία"} / ${t==="cash"?"Μετρητά":"Πίστωση"}</td><td>${fmt(v)}</td><td>${fmt(transfer)}</td></tr>`}$("finalizeIntro").textContent="Έλεγχος "+qName(activeQuarter);$("finalizeDetails").innerHTML=`<table class="review-table"><tr><th>Κατηγορία</th><th>Υπόλοιπο</th><th>Μεταφορά</th></tr>${rows}</table><p>Πλεόνασμα που χάνεται: ${fmt(lost)}</p>`;$("previewAnnualTotal").textContent=fmt(sumAnnual().total-lost);$("finalizeDialog").showModal()}
function confirmFinalize(){if(!canClose())return;yearData().quarters[activeQuarter].closed=true;rebuild(yearData());save();$("finalizeDialog").close();openQuarter(activeQuarter);toast("Το τρίμηνο οριστικοποιήθηκε.")}
function undoQuarter(){const qs=yearData().quarters;if(!qs[activeQuarter].closed)return;if(qs.slice(activeQuarter+1).some(q=>q.closed)){alert("Αναίρεσε πρώτα τα επόμενα τρίμηνα.");return}if(!confirm("Αναίρεση κλεισίματος;"))return;qs[activeQuarter].closed=false;rebuild(yearData());save();openQuarter(activeQuarter);toast("Το κλείσιμο αναιρέθηκε.")}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
document.querySelectorAll(".add-expense").forEach(b=>b.addEventListener("click",()=>openExpense(b.dataset.category)));
$("expenseForm").addEventListener("submit",saveExpense);
$("backHome").addEventListener("click",renderHome);
$("finalizeButton").addEventListener("click",finalizePreview);
$("confirmFinalize").addEventListener("click",confirmFinalize);
$("undoQuarterButton").addEventListener("click",undoQuarter);
["amount","description","paymentType"].forEach(id=>$(id).addEventListener("input",renderProjection));
["amount","description","paymentType"].forEach(id=>$(id).addEventListener("change",renderProjection));
$("yearSelect").addEventListener("change",()=>{if(!company().years[$("yearSelect").value])company().years[$("yearSelect").value]=blankYear(Number($("yearSelect").value));save();renderHome()});
$("addCompany").onclick=()=>{const name=prompt("Όνομα εταιρείας")?.trim();if(!name)return;const id=crypto.randomUUID();db.companies.push({id,name,funds:[],years:{}});db.active=id;renderHome();save()};$("companySelect").onchange=()=>{db.active=$("companySelect").value;renderHome();save()};$("addFund").onclick=()=>{const f=prompt("Όνομα φορέα")?.trim();if(f&&!company().funds.includes(f)){company().funds.push(f);save();stats()}};initYears();renderHome();
