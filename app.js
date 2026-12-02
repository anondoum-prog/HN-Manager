const MATERIALS = 2960, LABOR = 1245;
const QUARTERS = ["Α","Β","Γ","Δ"];
const STORAGE_KEY = "hn-manager-prototype-v1";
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
function loadDB(){
  try{return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {years:{}}}
  catch{return {years:{}}}
}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(db))}
function yearData(){
  const y=Number($("yearSelect").value);
  if(!db.years[y]) db.years[y]=blankYear(y);
  return db.years[y];
}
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
  $("annualCash").textContent=fmt(b.cash);
  $("annualCredit").textContent=fmt(b.credit);
  $("annualTotal").textContent=fmt(b.total);
  [$("annualCash"),$("annualCredit"),$("annualTotal")].forEach(el=>el.classList.toggle("negative",parseFloat(el.textContent.replace(/[^\d,-]/g,"").replace(".","").replace(",","."))<0));
}
function initYears(){
  const sel=$("yearSelect"), current=new Date().getFullYear();
  for(let y=current-2;y<=current+3;y++){const o=document.createElement("option");o.value=y;o.textContent=y;sel.append(o)}
  sel.value=current;
  if(!db.years[current]) db.years[current]=blankYear(current);
  save();
}
function renderHome(){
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
    row.innerHTML=`<div class="expense-main"><strong>${escapeHTML(e.description)}</strong><span>${category} · ${payment} · ${e.date}${e.notes?" · "+escapeHTML(e.notes):""}${e.receiptName?" · 📎 "+escapeHTML(e.receiptName):""}</span></div><div class="expense-amount">${fmt(e.amount)}</div><div class="expense-actions"><button class="text-button" data-edit="${e.id}">Επεξεργασία</button><button class="text-button" data-delete="${e.id}">Διαγραφή</button></div>`;
    list.append(row);
  });
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editExpense(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteExpense(b.dataset.delete)));
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openExpense(category,id=null){
  const q=yearData().quarters[activeQuarter];if(q.closed)return;
  activeCategory=category;
  $("expenseForm").reset();$("expenseId").value="";
  $("expenseDate").value=new Date().toISOString().slice(0,10);
  $("receipt").value="";
  if(id){
    const e=q.expenses.find(x=>x.id===id);if(!e)return;
    $("expenseId").value=e.id;$("description").value=e.description;$("amount").value=e.amount;
    $("expenseDate").value=e.date;$("paymentType").value=e.payment;$("notes").value=e.notes||"";
    activeCategory=e.category;
  }
  $("expenseDialog").showModal();
}
function editExpense(id){const e=yearData().quarters[activeQuarter].expenses.find(x=>x.id===id);if(e)openExpense(e.category,id)}
function recalcQuarter(q){
  // Rebuild balances from the quarter's opening allocations and recorded expenses.
  // Stored opening balances include transfers from the previous quarter.
  const opening=q.opening || {materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},labor:{cash:LABOR*.2,credit:LABOR*.8}};
  q.balances=JSON.parse(JSON.stringify(opening));
  q.expenses.forEach(e=>{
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
  const e={id:id||crypto.randomUUID(),description:$("description").value.trim(),amount:Number($("amount").value),date:$("expenseDate").value,payment:$("paymentType").value,category:activeCategory,notes:$("notes").value.trim(),receiptName:file?file.name:(existing?.receiptName||"")};
  if(!e.description||!e.date||!Number.isFinite(e.amount)||e.amount<=0)return;
  if(existing)Object.assign(existing,e);else q.expenses.push(e);
  recalcQuarter(q);save();$("expenseDialog").close();renderQuarter();paintAnnual();toast("Η δαπάνη αποθηκεύτηκε.");
}
function deleteExpense(id){
  if(!confirm("Να διαγραφεί αυτή η δαπάνη;"))return;
  const q=yearData().quarters[activeQuarter];q.expenses=q.expenses.filter(e=>e.id!==id);recalcQuarter(q);save();renderQuarter();paintAnnual();toast("Η δαπάνη διαγράφηκε.");
}
function finalizePreview(){
  const q=yearData().quarters[activeQuarter];if(q.closed)return;
  const next=yearData().quarters[activeQuarter+1];
  $("finalizeIntro").textContent=`Θα οριστικοποιήσεις το ${qName(activeQuarter)}. Έλεγξε τα τελικά υπόλοιπα και τη μεταφορά τους.`;
  let rows="";
  ["materials","labor"].forEach((c)=>{
    const name=c==="materials"?"Υλικά":"Εργασία", b=q.balances[c];
    rows+=`<tr><td>${name}</td><td>${fmt(b.cash)}</td><td>${fmt(b.credit)}</td><td>${fmt(b.cash+b.credit)}</td></tr>`;
  });
  $("finalizeDetails").innerHTML=`<table class="review-table"><thead><tr><th>Κατηγορία</th><th>Μετρητά</th><th>Πίστωση</th><th>Σύνολο</th></tr></thead><tbody>${rows}</tbody></table><p class="modal-intro">${next?`Μεταφορά στο ${qName(activeQuarter+1)}: τα υπόλοιπα των υλικών και της εργασίας περνούν χωριστά, μετρητά σε μετρητά και πίστωση σε πίστωση.`:"Τελευταίο τρίμηνο του έτους: δεν υπάρχει επόμενο τρίμηνο για μεταφορά."}</p>`;
  $("previewAnnualTotal").textContent=fmt(sumAnnual().total);
  $("confirmFinalize").disabled=false;
  $("finalizeDialog").showModal();
}
function confirmFinalize(){
  const yd=yearData(),q=yd.quarters[activeQuarter];if(q.closed)return;
  if(activeQuarter<3){
    const next=yd.quarters[activeQuarter+1];
    if(!next.opening)next.opening={materials:{cash:MATERIALS*.2,credit:MATERIALS*.8},labor:{cash:LABOR*.2,credit:LABOR*.8}};
    ["materials","labor"].forEach(c=>{
      next.opening[c].cash+=q.balances[c].cash;
      next.opening[c].credit+=q.balances[c].credit;
    });
    recalcQuarter(next);
  }
  q.closed=true;q.transferred=true;save();$("finalizeDialog").close();openQuarter(activeQuarter);paintAnnual();toast("Το τρίμηνο οριστικοποιήθηκε.");
}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
document.querySelectorAll(".add-expense").forEach(b=>b.addEventListener("click",()=>openExpense(b.dataset.category)));
$("expenseForm").addEventListener("submit",saveExpense);
$("backHome").addEventListener("click",renderHome);
$("finalizeButton").addEventListener("click",finalizePreview);
$("confirmFinalize").addEventListener("click",confirmFinalize);
$("yearSelect").addEventListener("change",()=>{if(!db.years[$("yearSelect").value])db.years[$("yearSelect").value]=blankYear(Number($("yearSelect").value));save();renderHome()});
initYears();renderHome();
