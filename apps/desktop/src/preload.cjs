"use strict";
const { contextBridge, ipcRenderer } = require("electron");
if (process.isMainFrame && location.protocol === "file:") contextBridge.exposeInMainWorld("freeAI", Object.freeze({
  status: () => ipcRenderer.invoke("platform:status"),
  installAndStart: () => ipcRenderer.invoke("platform:install-and-start"),
  start: () => ipcRenderer.invoke("platform:start"),
  stop: () => ipcRenderer.invoke("platform:stop"),
  diagnostics: () => ipcRenderer.invoke("platform:diagnostics"),
  openConfig: () => ipcRenderer.invoke("platform:open-config"),
  openWeb: () => ipcRenderer.invoke("platform:open-web")
}));
