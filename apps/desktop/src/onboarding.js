"use strict";
const message=document.getElementById("message"),install=document.getElementById("install"),start=document.getElementById("start"),info=document.getElementById("platform-info");
function setBusy(busy){install.disabled=busy;start.disabled=busy}
function showError(error){message.textContent=error?.message||String(error)}
async function refresh(){try{const status=await window.freeAI.status();info.textContent=`Desktop · ${status.platform} · ${status.arch}`;
if(status.web&&status.api){message.textContent="Your local platform is running. Open your workspace.";start.textContent="Open workspace"}
else if(status.cli){message.textContent="CLI detected. Start your local platform to continue."}
else{message.textContent=status.bootstrapAvailable?"This app includes the free-ai command. Installing downloads the verified stable platform release; if none is published yet, install stops safely.":"The platform command is missing from this installation. Reinstall the app, or connect to a server below.";install.disabled=!status.bootstrapAvailable}
}catch(error){showError(error)}}
install.addEventListener("click",async()=>{setBusy(true);message.textContent="Verifying the stable release and starting local services…";try{await window.freeAI.installAndStart();await window.freeAI.openWeb()}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
start.addEventListener("click",async()=>{if(start.textContent==="Open workspace")return window.freeAI.openWeb().catch(showError);setBusy(true);message.textContent="Starting local services…";try{await window.freeAI.start();await window.freeAI.openWeb()}catch(error){showError(error)}finally{setBusy(false);await refresh()}});
const server=document.getElementById("server"),connect=document.getElementById("connect"),forget=document.getElementById("forget");
document.getElementById("remote").addEventListener("submit",async(event)=>{event.preventDefault();connect.disabled=true;message.textContent="Checking the server…";try{await window.freeAI.connectServer(server.value)}catch(error){showError(error)}finally{connect.disabled=false}});
forget.addEventListener("click",async()=>{await window.freeAI.forgetServer();server.value="";forget.hidden=true;message.textContent="Saved server address removed."});
window.freeAI.settings().then((s)=>{if(s.serverUrl){server.value=s.serverUrl;forget.hidden=false}}).catch(()=>{});
refresh();
