export function createBackupImportController(dependencies) {
  const {
    restoreBackup, previewLegacyImport, validateLegacyImport, saveState,
    setState, setRecoveryBlocked, setActive, save, render, notify, storage
  } = dependencies;

  return async function importFile(event) {
const file=e.target.files?.[0];if(!file)return;try{const raw=await file.text();const parsed=JSON.parse(raw);let restored;if([1,2,3,4].includes(parsed.schemaVersion))restored=restoreBackup(parsed);else{const preview=previewLegacyImport(parsed);restored=validateLegacyImport(preview);localStorage.setItem("financial-power.recovery-backup.v1",raw);saveState(restored);}state=restored;recoveryBlocked=false;save();active="administration";render();}catch(err){notify("Importação recusada: "+err.message);}}
observeWritingFields();
observeModalPageLock();
initialiseReadabilityControls();
$("#menu-toggle").addEventListener("click",openCommandCenter);
$("#command-close").addEventListener("click",()=>closeCommandCenter(true));
$("#nav-scrim").addEventListener("click",()=>closeCommandCenter(true));
$("#command-content").addEventListener("click",handleCommandContentClick);
view.addEventListener("click",handleLearningModuleClick);
view.addEventListener("input",handleLearningModuleInput);
document.addEventListener("keydown",event=>{
    if(!document.body.classList.contains("command-menu-open"))return;
    if(event.key==="Escape"){event.preventDefault();closeCommandCenter(true);return;}
    if(event.key==="Tab"){
    const focusable=[...$("#command-center").querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(item=>item.offsetParent!==null);
    if(!focusable.length)return;
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
});
$("#month-filter").value=month;$("#month-filter").addEventListener("change",e=>{month=e.target.value||month;render();});
$("#today").textContent=new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium"
  };
}
