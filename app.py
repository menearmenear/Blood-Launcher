import time
clock=time.perf_counter()
import webview, sys, os, threading, psutil, json, base64
from pathlib import Path
from engine import Engine, Notice, content, mc, core, ram

base=Path(__file__).resolve().parent
root=Path(os.environ["LOCALAPPDATA"])/"BloodLauncher"
if "--smoke" in sys.argv: root=Path.cwd()/"smoke-data"
e=Engine(root)
class Bridge:
    def state(self):
        return dict(**e.data,ram=ram,grids=[core.bl_grid(i) for i in range(5)],
            mods=[f.name for f in (e.game()/"mods").glob("*.jar*")],backup=(root/"backups"/(e.p["id"]+".zip")).exists())

    def tick(self):
        m=psutil.virtual_memory()
        return dict(status=e.status,busy=e.lock.locked(),progress=e.progress,maximum=e.maximum,log=list(e.log),
            cpu=psutil.cpu_percent(interval=.08),memory=m.percent,total=m.total//1048576,free=psutil.disk_usage(str(root)).free//1073741824,
            elapsed=int(time.time()-e.start) if e.proc else 0,java=psutil.Process(e.proc.pid).memory_info().rss//1048576 if e.proc and e.proc.poll() is None else 0)

    def action(self,op,x):
        if not e.lock.acquire(False): return "Another task is running."
        try:
            e.stage("Working…")
            e.stage(e.action(op,x))
            return ""
        except Notice as exc: e.stage(str(exc))
        except Exception as exc: e.stage(op+" failed • "+type(exc).__name__)
        finally: e.lock.release()
        return e.status

    def versions(self):
        return [[v["id"],v["type"]] for v in mc.utils.get_version_list()]

    def search(self,q,kind):
        return content.search(q[:100],kind,e.p)

    def folder(self,key):
        if key not in ["mods","screenshots","resourcepacks","shaderpacks","crash-reports","backups","saves",""]: return
        f=(root if key=="backups" else e.game())/key
        f.mkdir(exist_ok=True)
        os.startfile(f)

    def pictures(self):
        files=sorted((e.game()/"screenshots").glob("*.png"),key=lambda p:p.stat().st_mtime,reverse=True)
        return [base64.b64encode(f.read_bytes()).decode() for f in files[:6] if f.stat().st_size<5_000_000]

    def export_theme(self):
        f=root/"Blood-Studio.json"
        f.write_text(json.dumps(e.data["theme"],indent=2))
        os.startfile(root)

    def window(self,cmd):
        if cmd=="close" and not e.lock.locked(): window.destroy()
        if cmd=="min": window.minimize()
        if cmd=="full": window.toggle_fullscreen()

def page():
    read=lambda n:(base/"ui"/n).read_text("utf8")
    return read("index.html").replace("/*css*/",read("style.css")).replace("/*flow*/",read("flow.js")).replace("/*hud*/",read("hud.js")).replace("/*app*/",read("app.js"))

def capture(name):
    from System import Action
    from System.IO import File,FileMode
    from Microsoft.Web.WebView2.Core import CoreWebView2CapturePreviewImageFormat as Format
    stream=File.Open(str(root/name),FileMode.Create)
    tasks=[]
    def snap():
        tasks.append(window.native.webview.CoreWebView2.CapturePreviewAsync(Format.Png,stream))
    try:
        window.native.Invoke(Action(snap))
        tasks[0].Wait(5000)
    finally: stream.Close()

def smoke():
    window.events.loaded.wait(20)
    try:
        for _ in range(80):
            if window.evaluate_js("!!window.ready"): break
            time.sleep(.1)
        ready=time.perf_counter()-clock
        time.sleep(3)
        info=window.evaluate_js("JSON.stringify({ready:!!window.ready,renderer:flow.info(),text:document.body.innerText.slice(0,500),error:window.lastError})")
        proc=psutil.Process()
        rss=sum(x.memory_info().rss for x in [proc]+proc.children(recursive=True) if x.is_running())
        if not json.loads(info)["renderer"]["error"]:
            pic=window.evaluate_js("flow.capture()")
            if pic: (root/"fluid.jpg").write_bytes(base64.b64decode(pic))
        window.evaluate_js("let bb=document.querySelector('.play').getBoundingClientRect();hud.burst(bb.left+80,bb.top+30,true,bb);true")
        time.sleep(.35)
        capture("home.png")
        checks=window.evaluate_js("""(()=>{
            document.querySelector('.hero button:last-child').click()
            const clicked=!!document.querySelector('#version')&&hud.state()[0]>0
            const disabled=BloodFlow({getContext:()=>null}).info().backend
            apply({...theme,still:true})
            const cleared=hud.state().every(n=>n===0)
            apply(defaults)
            return JSON.stringify({clicked,disabled,cleared})
        })()""")
        tests=window.evaluate_js("smokePages()")
        (root/"report.json").write_text(json.dumps(dict(seconds=ready,rss=rss,ui=json.loads(info),tests=tests,checks=json.loads(checks)),indent=2))
    finally: window.destroy()

if __name__=="__main__":
    window=webview.create_window("Blood Launcher",html=page().replace("<script>","<script>window.testing=true;") if "--smoke" in sys.argv else page(),js_api=Bridge(),width=1190,height=770,min_size=(900,620),
        frameless=True,easy_drag=False,background_color="#08080B")
    window.events.closing+=lambda: not e.lock.locked()
    webview.start(smoke if "--smoke" in sys.argv else None,gui="edgechromium",debug="--debug" in sys.argv)
