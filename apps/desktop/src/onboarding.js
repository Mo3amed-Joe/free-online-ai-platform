"use strict";
const message=document.getElementById("message"),install=document.getElementById("install"),start=document.getElementById("start"),config=document.getElementById("config"),info=document.getElementById("platform-info");
function setBusy(busy){install.disabled=busy;start.disabled=busy}
function showError(error){message.textContent=error?.message||String(error)}
async function refresh(){try{const status=await window.freeAI.status();info.textContent=`Desktop · ${status.platform} · ${status.arch}`;
if(status.web&&status.api){message.textContent="Your local platform is running. Open your workspace.";start.textContent="Open workspace"}
else if(status.cli){message.textContent="CLI detected. Configure DATABASE_URL for PostgreSQL 16+ using the configuration button, then start the platform."}
else{message.textContent=status.bootstrapAvailable?"The desktop app can install the free-ai command automatically, then download the verified stable platform release.":"Install Node.js 22 or newer (npm included) to bootstrap the platform from this desktop app.";install.disabled=!status.bootstrapAvailable}
}catch(error){showError(error)}}
config.addEventListener("click",async()=>{try{await window.freeAI.openConfig();message.textContent="Set DATABASE_URL to your PostgreSQL 16+ service, save the file, then start the platform."}catch(error){showError(error)}});\ninstall.addEventListener("click",async()=>{setBusy(true);message.textContent="Installing the CLI, verifying the stable release and starting local services…";try{await window.freeAI.installAndStart();await window.freeAI.openWeb()}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
start.addEventListener("click",async()=>{if(start.textContent==="Open workspace")return window.freeAI.openWeb().catch(showError);setBusy(true);message.textContent="Starting local services…";try{await window.freeAI.start();await window.freeAI.openWeb()}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
refresh();
