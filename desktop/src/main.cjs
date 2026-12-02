const { app, BrowserWindow, ipcMain, shell, Menu } = require("electron");
const { spawn } = require("node:child_process");
const { promises: fs } = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const PRODUCT="Free Online AI Platform", WEB_URL="http://127.0.0.1:4173";
const API_HEALTH="http://127.0.0.1:3000/api/v1/health", WEB_HEALTH=WEB_URL+"/health";
let mainWindow,startPromise,platformRoot,setupLog="";
function sendProgress(message){if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send("platform:progress",String(message).slice(0,2000));}
function requestOk(url,timeout=2500){return new Promise(resolve=>{const request=http.get(url,response=>{response.resume();resolve(response.statusCode>=200&&response.statusCode<300);});request.setTimeout(timeout,()=>request.destroy());request.on("error",()=>resolve(false));});}
async function servicesHealthy(){return(await requestOk(API_HEALTH))&&(await requestOk(WEB_HEALTH));}
function getSourceRoot(){return path.join(process.resourcesPath,"platform-source");}
function getPlatformRoot(){return path.join(app.getPath("userData"),"platform");}
async function ensurePlatformSource(){
 const root=getPlatformRoot();try{await fs.access(path.join(root,"compose.yaml"));platformRoot=root;return root;}catch{}
 const source=getSourceRoot();await fs.access(path.join(source,"compose.yaml"));sendProgress("Preparing local platform files…");await fs.mkdir(path.dirname(root),{recursive:true,mode:0o700});
 await fs.cp(source,root,{recursive:true,force:false,errorOnExist:true,filter:src=>!src.includes(path.sep+".git"+path.sep)&&!src.includes(path.sep+"node_modules"+path.sep)&&!src.includes(path.sep+"tests"+path.sep)&&!src.includes(path.sep+"__tests__"+path.sep)});
 platformRoot=root;return root;
}
function runSetup(root){return new Promise((resolve,reject)=>{
 const windows=process.platform==="win32",command=windows?"pwsh":"bash";
 const args=windows?["-NoLogo","-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass","-File",path.join(root,"scripts","docker-setup.ps1")]:[path.join(root,"scripts","docker-setup.sh")];
 sendProgress("Starting Docker services. First launch builds the application image and may take several minutes…");setupLog="";
 const child=spawn(command,args,{cwd:root,windowsHide:true,env:{...process.env,DOCKER_BUILDKIT:"1"},stdio:["ignore","pipe","pipe"]});let settled=false;
 const timer=setTimeout(()=>{if(!settled){settled=true;child.kill();reject(new Error("Platform startup exceeded five minutes. Check Docker and retry."));}},300000);
 const collect=chunk=>{const value=chunk.toString();setupLog=(setupLog+value).slice(-12000);sendProgress(value);};
 child.stdout.on("data",collect);child.stderr.on("data",collect);
 child.once("error",error=>{if(settled)return;settled=true;clearTimeout(timer);reject(new Error(windows&&error.code==="ENOENT"?"PowerShell 7 (pwsh) was not found. Install PowerShell 7 and restart the desktop app.":"Could not start local platform: "+error.message));});
 child.once("close",code=>{if(settled)return;settled=true;clearTimeout(timer);if(code===0)resolve();else reject(new Error("Platform setup failed (exit "+code+"). Check Docker is installed and running.\n\n"+setupLog.slice(-5000)));});
 });}
async function startPlatform(){if(startPromise)return startPromise;startPromise=(async()=>{if(await servicesHealthy())return;const root=await ensurePlatformSource();await runSetup(root);if(!(await servicesHealthy()))throw new Error("Startup completed, but API and web health checks did not pass.");})();try{await startPromise;}finally{startPromise=undefined;}}
async function readBootstrapToken(){const root=platformRoot||getPlatformRoot();try{const envText=await fs.readFile(path.join(root,".env"),"utf8");const line=envText.split(/\r?\n/).find(entry=>entry.startsWith("BOOTSTRAP_TOKEN="));return line?line.slice("BOOTSTRAP_TOKEN=".length).trim():null;}catch{return null;}}
async function createWindow(){
 mainWindow=new BrowserWindow({width:1440,height:920,minWidth:960,minHeight:640,show:false,backgroundColor:"#0b1020",title:PRODUCT,webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,allowRunningInsecureContent:false}});
 mainWindow.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith("https://"))shell.openExternal(url);return{action:"deny"};});
 mainWindow.webContents.on("will-navigate",(event,url)=>{if(url!==WEB_URL&&!url.startsWith(WEB_URL+"/")&&!url.startsWith("file://"))event.preventDefault();});
 mainWindow.once("ready-to-show",()=>mainWindow.show());mainWindow.on("closed",()=>{mainWindow=null;});
 await mainWindow.loadFile(path.join(__dirname,"setup.html"));mainWindow.show();if(await servicesHealthy())await mainWindow.loadURL(WEB_URL);else sendProgress("Local platform is not running. Start it to continue.");
}
ipcMain.handle("platform:status",async()=>({healthy:await servicesHealthy(),platform:process.platform,root:getPlatformRoot()}));
ipcMain.handle("platform:start",async()=>{await startPlatform();if(mainWindow&&!mainWindow.isDestroyed())await mainWindow.loadURL(WEB_URL);return{healthy:true};});
ipcMain.handle("platform:bootstrap-token",async()=>readBootstrapToken());
ipcMain.handle("platform:open-folder",async()=>{const root=getPlatformRoot();await fs.mkdir(root,{recursive:true,mode:0o700});return shell.openPath(root);});
app.whenReady().then(async()=>{
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:PRODUCT,submenu:[{role:"about"},{type:"separator"},{role:"quit"}]},{label:"View",submenu:[{role:"reload"},{role:"togglefullscreen"}]},{label:"Help",submenu:[{label:"Documentation",click:()=>shell.openExternal("https://github.com/online-life/free-online-ai-platform/tree/main/docs")}]}]));
 await createWindow();app.on("activate",async()=>{if(BrowserWindow.getAllWindows().length===0)await createWindow();});
});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit();});
// Docker services deliberately remain running after the desktop window closes.
