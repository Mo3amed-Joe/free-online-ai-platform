"use strict";
const { contextBridge, ipcRenderer } = require("electron");
if (process.isMainFrame && location.protocol === "file:") contextBridge.exposeInMainWorld("freeAI", Object.freeze({
  status: () => ipcRenderer.invoke("platform:status"),
  installAndStart: (options) => ipcRenderer.invoke("platform:install-and-start", options),
  start: () => ipcRenderer.invoke("platform:start"),
  stop: () => ipcRenderer.invoke("platform:stop"),
  diagnostics: () => ipcRenderer.invoke("platform:diagnostics"),
  openWeb: () => ipcRenderer.invoke("platform:open-web")
}));
