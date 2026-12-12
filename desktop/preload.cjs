const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("alongra", {
  send: (message) => ipcRenderer.send("action", message),
  listen: (fn) => ipcRenderer.on("view", (_, data) => fn(data)),
});
