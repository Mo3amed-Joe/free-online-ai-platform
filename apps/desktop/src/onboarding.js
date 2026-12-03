"use strict";
const message=document.getElementById("message"),install=document.getElementById("install"),start=document.getElementById("start"),config=document.getElementById("config"),info=document.getElementById("platform-info");
function setBusy(busy){install.disabled=busy;start.disabled=busy}
function showError(error){message.textContent=error?.message||String(error)}
async function refresh(){try{const status=await window.freeAI.status();info.textContent=`Desktop · ${status.platform} · ${status.arch}`;
if(status.web&&status.api){message.textContent="Your local platform is running. Open your workspace.";start.textContent="Open workspace"}
else if(status.installed){message.textContent="Platform source is installed. Configure DATABASE_URL for PostgreSQL 16+ and then start the platform.";start.textContent="Start platform"}
else{message.textContent=status.bootstrapAvailable?"A verified platform source package is bundled with this desktop installer. Install it to prepare the local runtime.":"The bundled platform source package is unavailable in this desktop build.";install.disabled=!status.bootstrapAvailable}
start.disabled=!status.installed;
config.disabled=!status.installed;
install.disabled=status.installed||!status.bootstrapAvailable;
}catch(error){showError(error)}}
config.addEventListener("click",async()=>{try{await window.freeAI.openConfig();message.textContent="Set DATABASE_URL to your PostgreSQL 16+ service, save the file, then start the platform."}catch(error){showError(error)}});
install.addEventListener("click",async()=>{setBusy(true);message.textContent="Verifying the bundled source archive, preparing dependencies and building the local platform…";try{const result=await window.freeAI.installAndStart();if(result?.needsDatabase){await window.freeAI.openConfig();message.textContent="Platform prepared. Set DATABASE_URL to your PostgreSQL 16+ database, save the file, then choose Start platform."}else{await window.freeAI.openWeb()}}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
start.addEventListener("click",async()=>{if(start.textContent==="Open workspace")return window.freeAI.openWeb().catch(showError);setBusy(true);message.textContent="Starting local services…";try{await window.freeAI.start();await window.freeAI.openWeb()}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
refresh();
