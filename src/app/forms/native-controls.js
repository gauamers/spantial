// Native form controls shared by the app and dynamically mounted workspace dialogs.
// The custom select dismissal listener is delegated once per document to avoid
// retaining one document-level closure for every select ever rendered.
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function enhanceSelectInputs(root=document){
 root.querySelectorAll('select:not([data-select-ready])').forEach(select=>{
  select.dataset.selectReady="true";
  const wrapper=document.createElement("div");wrapper.className="custom-select-field";
  select.parentNode.insertBefore(wrapper,select);wrapper.append(select);
  const trigger=document.createElement("button");trigger.type="button";trigger.className="custom-select-trigger";trigger.setAttribute("aria-haspopup","listbox");trigger.setAttribute("aria-expanded","false");
  const popup=document.createElement("div");popup.className="custom-select-menu";popup.setAttribute("role","listbox");popup.hidden=true;
  if(select.id)trigger.setAttribute("aria-controls",select.id+"-options");
  popup.id=(select.id||("select-"+Math.random().toString(36).slice(2)))+"-options";
  const sync=()=>{const option=select.selectedOptions[0];trigger.innerHTML='<span>'+((option?.textContent||"Seleccionar").trim())+'</span><span class="custom-select-chevron" aria-hidden="true">⌄</span>';popup.querySelectorAll("[role=option]").forEach(item=>{const active=item.dataset.value===select.value;item.classList.toggle("is-selected",active);item.setAttribute("aria-selected",String(active));});};
  const wasRequired=select.required;select.required=false;select.classList.add("native-select-source");
  select.tabIndex=-1;select.setAttribute("aria-hidden","true");select.hidden=true;
  const fieldLabel=select.id
   ? document.querySelector('label[for="'+CSS.escape(select.id)+'"]')
   : select.closest("label");
  if(fieldLabel){
   if(!fieldLabel.id)fieldLabel.id=(select.id||"field-select")+"-label";
   fieldLabel.removeAttribute("for");
   trigger.setAttribute("aria-labelledby",fieldLabel.id);
  }else{
   trigger.setAttribute("aria-label",select.getAttribute("aria-label")||select.name||"Seleccionar opção");
  }
  if(select.id)trigger.id=select.id+"-trigger";
  const error=document.createElement("span");error.className="custom-select-error";error.textContent="Seleccione uma opção.";
  wrapper.append(trigger,popup,error);
  const paint=()=>{popup.innerHTML=[...select.options].map((option,index)=>'<button type="button" role="option" aria-selected="'+(option.selected?"true":"false")+'" class="custom-select-option '+(option.selected?"is-selected":"")+'" data-value="'+escapeHTML(option.value)+'" '+(option.disabled?"disabled":"")+'><span>'+escapeHTML(option.textContent.trim())+'</span>'+(option.selected?'<span class="custom-option-check" aria-hidden="true">✓</span>':"")+'</button>').join("");};
  const open=()=>{paint();popup.hidden=false;trigger.setAttribute("aria-expanded","true");};
  const close=()=>{popup.hidden=true;trigger.setAttribute("aria-expanded","false");};
  trigger.addEventListener("click",()=>popup.hidden?open():close());
  popup.addEventListener("click",event=>{const option=event.target.closest("[data-value]");if(!option)return;select.value=option.dataset.value;wrapper.classList.remove("is-invalid");select.dispatchEvent(new Event("input",{bubbles:true}));select.dispatchEvent(new Event("change",{bubbles:true}));sync();close();trigger.focus();});
  trigger.addEventListener("keydown",event=>{if(event.key==="Escape"){close();return;}if(event.key==="ArrowDown"||event.key==="Enter"||event.key===" "){event.preventDefault();if(popup.hidden)open();popup.querySelector('[role="option"]:not(:disabled)')?.focus();}});
  popup.addEventListener("keydown",event=>{const items=[...popup.querySelectorAll('[role="option"]:not(:disabled)')],index=items.indexOf(document.activeElement);if(event.key==="Escape"){close();trigger.focus();}else if(event.key==="ArrowDown"){event.preventDefault();items[Math.min(items.length-1,index+1)]?.focus();}else if(event.key==="ArrowUp"){event.preventDefault();(items[Math.max(0,index-1)]||trigger).focus();}else if(event.key==="Enter"||event.key===" "){event.preventDefault();document.activeElement?.click();}});
  select.addEventListener("change",()=>{sync();if(select.value)wrapper.classList.remove("is-invalid");if(!popup.hidden)paint();});
  const form=select.closest("form");if(form&&wasRequired)form.addEventListener("submit",event=>{if(!select.value){event.preventDefault();wrapper.classList.add("is-invalid");trigger.focus();}},true);
  document.addEventListener("click",event=>{if(!wrapper.contains(event.target))close();});
  sync();
 });
}

export function enhanceDateInputs(root=document){
 root.querySelectorAll('input[type="date"]:not([data-calendar-ready])').forEach(input=>{
  input.dataset.calendarReady="true";
  const wrapper=document.createElement("div");
  wrapper.className="custom-date-field";
  input.parentNode.insertBefore(wrapper,input);
  wrapper.append(input);
  const display=document.createElement("input");
  const wasRequired=input.required;
  display.type="text";display.className="custom-date-display";
  display.id=input.id?input.id+"-display":"custom-date-display-"+Math.random().toString(36).slice(2);
  display.placeholder="Selecionar data";display.setAttribute("aria-label","Data seleccionada");
  const dateLabel=input.id?document.querySelector('label[for="'+CSS.escape(input.id)+'"]'):input.closest("label");
  if(dateLabel){
   if(!dateLabel.id)dateLabel.id=display.id+"-label";
   dateLabel.htmlFor=display.id;
   display.setAttribute("aria-labelledby",dateLabel.id);
  }
  display.required=wasRequired;display.autocomplete="off";
  const trigger=document.createElement("button");
  trigger.type="button";trigger.className="custom-date-trigger";trigger.setAttribute("aria-label","Abrir calendário");trigger.innerHTML='<span aria-hidden="true">▦</span>';
  const popup=document.createElement("div");popup.className="custom-calendar";popup.hidden=true;
  const sync=()=>{display.value=input.value?new Date(input.value+"T12:00:00").toLocaleDateString("pt-BR"):"";display.setCustomValidity(wasRequired&&!input.value?"Seleccione uma data.":"");};
  input.type="hidden";input.required=false;input.tabIndex=-1;input.setAttribute("aria-hidden","true");
  wrapper.append(display,trigger,popup);sync();
  let shown=new Date(input.value?input.value+"T12:00:00":Date.now());shown.setDate(1);
  const paint=()=>{
   const year=shown.getFullYear(),month=shown.getMonth();
   const first=new Date(year,month,1),offset=(first.getDay()+6)%7,days=new Date(year,month+1,0).getDate();
   const today=new Date();const selected=input.value;
   const cells=Array.from({length:offset},()=>'<span class="calendar-blank"></span>');
   for(let day=1;day<=days;day++){
    const key=year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
    const cls=[key===selected?"is-selected":"",year===today.getFullYear()&&month===today.getMonth()&&day===today.getDate()?"is-today":""].filter(Boolean).join(" ");
    cells.push('<button type="button" class="calendar-day '+cls+'" data-date="'+key+'">'+day+'</button>');
   }
   popup.innerHTML='<div class="calendar-head"><button type="button" data-calendar-step="-1" aria-label="Mês anterior">‹</button><strong>'+shown.toLocaleDateString("pt-BR",{month:"long",year:"numeric"})+'</strong><button type="button" data-calendar-step="1" aria-label="Próximo mês">›</button></div><div class="calendar-weekdays"><span>SEG</span><span>TER</span><span>QUA</span><span>QUI</span><span>SEX</span><span>SÁB</span><span>DOM</span></div><div class="calendar-days">'+cells.join("")+'</div><div class="calendar-foot"><button type="button" data-calendar-today>Hoje</button><button type="button" data-calendar-clear>Limpar</button></div>';
  };
  const open=()=>{shown=new Date(input.value?input.value+"T12:00:00":Date.now());shown.setDate(1);paint();popup.hidden=false;trigger.setAttribute("aria-expanded","true");};
  trigger.addEventListener("click",()=>popup.hidden?open():(popup.hidden=true,trigger.setAttribute("aria-expanded","false")));
  display.addEventListener("click",open);
  popup.addEventListener("click",event=>{
   const step=event.target.closest("[data-calendar-step]");
   if(step){shown.setMonth(shown.getMonth()+Number(step.dataset.calendarStep));paint();return;}
   const day=event.target.closest("[data-date]");
   if(day){input.value=day.dataset.date;sync();input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");return;}
   if(event.target.closest("[data-calendar-today]")){const d=new Date();input.value=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");return;}
   if(event.target.closest("[data-calendar-clear]")){input.value="";sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;trigger.setAttribute("aria-expanded","false");}
  });
  input.addEventListener("change",sync);
  const form=input.closest("form");
  display.addEventListener("change",()=>{const match=display.value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(match){const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);const candidate=new Date(year,month-1,day);if(candidate.getFullYear()===year&&candidate.getMonth()===month-1&&candidate.getDate()===day){input.value=year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");sync();return;}}if(display.value.trim()){display.setCustomValidity("Use o formato DD/MM/AAAA ou escolha uma data no calendário.");}});
  if(form)form.addEventListener("submit",event=>{sync();if(wasRequired&&!input.value){event.preventDefault();display.focus();display.reportValidity();}},true);
 });
}

export function enhanceMonthInputs(root=document){
 root.querySelectorAll('input[type="month"]:not([data-month-ready])').forEach(input=>{
  input.dataset.monthReady="true";
  const wrapper=document.createElement("div");wrapper.className="custom-month-field";
  input.parentNode.insertBefore(wrapper,input);wrapper.append(input);
  const display=document.createElement("button");display.type="button";display.className="custom-month-display";
  display.setAttribute("aria-label","Escolher mês de referência");
  const popup=document.createElement("div");popup.className="custom-calendar custom-month-calendar";popup.hidden=true;
  input.type="hidden";input.tabIndex=-1;input.setAttribute("aria-hidden","true");
  wrapper.append(display,popup);
  let year=Number((input.value||new Date().toISOString().slice(0,7)).slice(0,4));
  const names=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const sync=()=>{const parts=input.value.split("-");display.textContent=parts.length===2?names[Number(parts[1])-1]+" de "+parts[0]:"Escolher período";};
  const paint=()=>{const selected=input.value;popup.innerHTML='<div class="calendar-head"><button type="button" data-year="-1" aria-label="Ano anterior">‹</button><strong>'+year+'</strong><button type="button" data-year="1" aria-label="Próximo ano">›</button></div><div class="month-grid">'+names.map((name,index)=>{const value=year+"-"+String(index+1).padStart(2,"0");return '<button type="button" class="calendar-month '+(value===selected?"is-selected":"")+'" data-month="'+value+'">'+name.slice(0,3)+'</button>';}).join("")+'</div><div class="calendar-foot"><button type="button" data-current-month>Mês actual</button></div>';};
  display.addEventListener("click",()=>{year=Number((input.value||new Date().toISOString().slice(0,7)).slice(0,4));paint();popup.hidden=!popup.hidden;});
  popup.addEventListener("click",event=>{const step=event.target.closest("[data-year]");if(step){year+=Number(step.dataset.year);paint();return;}const month=event.target.closest("[data-month]");if(month){input.value=month.dataset.month;sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;return;}if(event.target.closest("[data-current-month]")){input.value=new Date().toISOString().slice(0,7);sync();input.dispatchEvent(new Event("change",{bubbles:true}));popup.hidden=true;}});
  sync();
 });
}

export function initialiseNativeFormControls(root = document) {
  const observedRoot = root.body || root;
  const observer = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches?.("select")) enhanceSelectInputs(node.parentNode);
    if (node.matches?.('input[type="date"]')) enhanceDateInputs(node.parentNode);
    if (node.matches?.('input[type="month"]')) enhanceMonthInputs(node.parentNode);
    enhanceSelectInputs(node);
    enhanceDateInputs(node);
    enhanceMonthInputs(node);
  })));
  const dismissOutside = event => {
    observedRoot.querySelectorAll?.(".custom-select-field").forEach(wrapper => {
      if (wrapper.contains(event.target)) return;
      const popup = wrapper.querySelector(".custom-select-menu");
      const trigger = wrapper.querySelector(".custom-select-trigger");
      if (popup) popup.hidden = true;
      trigger?.setAttribute("aria-expanded", "false");
    });
  };
  observer.observe(observedRoot, { childList: true, subtree: true });
  root.addEventListener("click", dismissOutside);
  enhanceSelectInputs(root);
  enhanceDateInputs(root);
  enhanceMonthInputs(root);
  return () => {
    observer.disconnect();
    root.removeEventListener("click", dismissOutside);
  };
}
