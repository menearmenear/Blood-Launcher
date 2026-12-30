import ctypes as c, re, os, shutil, subprocess, time, uuid, json, threading
from pathlib import Path
from collections import deque
import minecraft_launcher_lib as mc
import psutil, requests
import account, content
from account import Notice

core=c.CDLL(str(Path(__file__).with_name("core.dll").resolve()))
core.bl_valid.restype=core.bl_compatible.restype=c.c_bool
loaders=["vanilla","fabric","quilt","forge","neoforge"]
ram=core.bl_ram(psutil.virtual_memory().total//1048576)
def profile():
    return dict(id=uuid.uuid4().hex,name="Survival",version="1.21.1",loader="vanilla",build="",java="",memory=ram,width=1280,height=720,seconds=0)

def validate(p):
    if not re.fullmatch("[a-f0-9]{32}",p["id"]) or not 1<=len(p["name"].strip())<=42: raise Notice("Invalid instance name or ID.")
    if p["loader"] not in loaders or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.+ -]{0,79}",p["version"]) or not re.fullmatch(r"[a-zA-Z0-9_+.-]{0,80}",p["build"]): raise Notice("Check version and loader.")
    if p["java"] and (not Path(p["java"]).is_absolute() or Path(p["java"]).name.lower() not in ("java.exe","javaw.exe") or not Path(p["java"]).is_file()): raise Notice("Select an existing Java executable.")
    vals=[p[k] for k in ("memory","width","height")]
    if not all(type(i)==int and 0<i<100000 for i in vals) or not core.bl_valid(*vals): raise Notice("Use 512–65536 MiB and 640×360 to 7680×4320.")
    return p

def command(p,version,game,cache,user):
    opts=dict(username=user["name"],uuid=user["id"],token=user["access_token"],gameDirectory=str(game),
        jvmArguments=["-Xmx%dM"%p["memory"]],customResolution=True,resolutionWidth=str(p["width"]),resolutionHeight=str(p["height"]),
        launcherName="Blood",launcherVersion="0.1")
    if p["java"]: opts["executablePath"]=p["java"]
    return mc.command.get_minecraft_command(version,str(cache),opts)

def restore(path,dest):
    with __import__("zipfile").ZipFile(path) as z:
        if sum(f.file_size for f in z.infolist())>16*1024**3: raise Notice("Backup too large.")
        for f in z.infolist():
            out=content.safe(dest,f.filename.rstrip("/"))
            if not f.is_dir():
                out.parent.mkdir(parents=True,exist_ok=True)
                with z.open(f) as src,out.open("xb") as dst: shutil.copyfileobj(src,dst)

class Engine:
    def __init__(self,root):
        self.root=root
        root.mkdir(parents=True,exist_ok=True)
        self.cache=root/"shared"
        self.path=root/"state.json"
        self.lock=threading.Lock()
        self.status="Ready"
        self.log=deque(maxlen=120)
        self.progress=self.maximum=0
        self.proc=None
        self.start=0
        self.data=dict(schema=1,instances=[profile()],client="",user="",theme={})
        if self.path.exists():
            try:
                d=json.loads(self.path.read_text("utf8"))
                if d.get("schema",1)!=1 or not d["instances"]: raise ValueError()
                for p in d["instances"]: validate(p)
                self.data.update(d)
            except Exception:
                shutil.copy(self.path,root/("recovery-"+uuid.uuid4().hex+".json"))
                self.status="Unreadable settings preserved in recovery file."
        self.save()

    @property
    def p(self): return self.data["instances"][0]

    def game(self,p=None):
        folder=self.root/"instances"/(p or self.p)["id"]
        folder.mkdir(parents=True,exist_ok=True)
        return folder

    def save(self):
        tmp=self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data,indent=2),"utf8")
        tmp.replace(self.path)

    def stage(self,msg):
        self.status=str(msg)[:150]
        self.log.append(self.status)
        self.progress=self.maximum=0

    def launch(self,play):
        p=validate(self.p)
        game=self.game()
        if play:
            self.stage("Checking Minecraft ownership")
            user=account.login(self.root,self.data["client"])
        cb=dict(setStatus=self.stage,setProgress=lambda n:setattr(self,"progress",n),setMax=lambda n:setattr(self,"maximum",n))
        v=p["version"]
        self.stage("Resolving "+v)
        if v not in {i["id"] for i in mc.utils.get_version_list()}: raise Notice("Version missing from official manifest.")
        for attempt in range(3):
            try:
                mc.install.install_minecraft_version(v,self.cache,callback=cb)
                break
            except (requests.ConnectionError, requests.Timeout):
                if attempt==2: raise
                self.stage("Retrying installation from verified cache")
                time.sleep(2**attempt)
        if p["loader"]!="vanilla":
            loader=mc.mod_loader.get_mod_loader(p["loader"])
            lv=p["build"] or loader.get_latest_loader_version(v)
            if lv not in loader.get_loader_versions(v,False): raise Notice("Unsupported loader build.")
            runtime=mc.runtime.get_version_runtime_information(v,self.cache)
            java=p["java"] or (mc.runtime.get_executable_path(runtime["name"],self.cache) if runtime else None)
            v=loader.install(v,self.cache,loader_version=lv,callback=cb,java=java)
            p["build"]=lv
            self.save()
        if not play: return "Installation complete"
        self.stage("Starting Java")
        cmd=command(p,v,game,self.cache,user)
        self.proc=subprocess.Popen(cmd,cwd=game,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
        self.start=time.time()
        self.stage("Playing • "+p["name"])
        for line in self.proc.stdout:
            s=line.decode("utf8","replace").replace(user["access_token"],"[hidden]")
            if not re.search("token|authorization|bearer|session id",s,re.I): self.log.append(s.strip()[:350])
        code=self.proc.wait()
        self.proc=None
        p["seconds"]+=int(time.time()-self.start)
        self.save()
        return "Game closed" if not code else "Java exited with code %s • check crash-reports"%code

    def action(self,op,x):
        if op in ("play","prepare"): return self.launch(op=="play")
        items=self.data["instances"]
        if op=="signin":
            client=str(uuid.UUID(x))
            self.stage("Continue in your browser")
            user=account.login(self.root,client,True)
            self.data.update(client=client,user=user["name"])
        elif op=="logout":
            (self.root/"session.bin").unlink(missing_ok=True)
            self.data.update(user="")
        elif op=="select":
            items.insert(0,items.pop(next(i for i,p in enumerate(items) if p["id"]==x)))
        elif op in ("edit","new"):
            p=profile() if op=="new" else self.p.copy()
            for k in ("name","version","loader","build","java","memory","width","height"): p[k]=x[k]
            validate(p)
            if op=="new": items.insert(0,p)
            else: items[0]=p
        elif op in ("duplicate","restore"):
            p=dict(self.p,id=uuid.uuid4().hex,name=self.p["name"][:32]+" copy",seconds=0)
            if op=="duplicate": shutil.copytree(self.game(),self.game(p),dirs_exist_ok=True)
            else: restore(self.root/"backups"/(self.p["id"]+".zip"),self.game(p))
            items.insert(0,p)
        elif op=="backup":
            d=self.root/"backups"
            d.mkdir(exist_ok=True)
            tmp=shutil.make_archive(str(d/"temp"),"zip",self.game())
            os.replace(tmp,d/(self.p["id"]+".zip"))
        elif op=="toggle":
            if not x.endswith((".jar",".jar.disabled")) or "/" in x: raise Notice("Invalid mod.")
            f=content.safe(self.game(),"mods/"+x)
            f.rename(f.with_suffix("") if x.endswith(".disabled") else f.with_name(x+".disabled"))
        elif op=="install":
            kind=x["kind"]
            if kind=="mod" and self.p["loader"]=="vanilla": raise Notice("Select a modded instance.")
            target=content.install(x["id"],kind,self.p,self.game())
            if kind=="modpack":
                p=dict(profile(),version=self.p["version"],name=target.stem[:42])
                dest=self.game(p)
                try:
                    deps=content.pack(target,dest)
                    for k,v in deps.items():
                        if k!="minecraft":
                            p["loader"]={"fabric-loader":"fabric","quilt-loader":"quilt","forge":"forge","neoforge":"neoforge"}[k]
                            p["build"]=v
                    if not core.bl_compatible(loaders.index(self.p["loader"]),loaders.index(p["loader"]),deps["minecraft"]==p["version"]): raise Notice("Pack version or loader differs. Select a matching instance or use vanilla for automatic loader selection.")
                    items.insert(0,validate(p))
                except Exception:
                    shutil.rmtree(dest,ignore_errors=True)
                    raise
        elif op=="theme":
            if x.get("schema")!=1 or len(json.dumps(x))>4000: raise Notice("Invalid preset.")
            self.data["theme"]=x
        else: raise Notice("Unknown operation")
        self.save()
        return "Saved"
