const {contextBridge,ipcRenderer}=require("electron");
if (process.isMainFrame && location.protocol === "file:") contextBridge.exposeInMainWorld("freeAI",Object.freeze({
 status:()=>ipcRenderer.invoke("platform:status"),start:()=>ipcRenderer.invoke("platform:start"),
 bootstrapToken:()=>ipcRenderer.invoke("platform:bootstrap-token"),openFolder:()=>ipcRenderer.invoke("platform:open-folder"),
 onProgress:callback=>{if(typeof callback!=="function")return()=>{};const listener=(_event,message)=>callback(String(message));ipcRenderer.on("platform:progress",listener);return()=>ipcRenderer.removeListener("platform:progress",listener);}
}));
