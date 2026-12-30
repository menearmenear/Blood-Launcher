import requests, hashlib, json, zipfile, shutil, re
from pathlib import Path
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor
from account import Notice

HEAD={"User-Agent":"menearmenear/Blood-Launcher/0.1 (github.com/menearmenear/Blood-Launcher)"}
API="https://api.modrinth.com/v2/"
def api(route,**params):
    r=requests.get(API+route,params=params,headers=HEAD,timeout=25)
    r.raise_for_status()
    return r.json()

def search(query,kind,p):
    facets=[["project_type:"+kind],["versions:"+p["version"]]]
    if kind=="mod": facets.append(["categories:"+p["loader"]])
    return [dict(id=i["project_id"],title=i["title"],text=i["description"],count=i["downloads"]) for i in
            api("search",query=query,facets=json.dumps(facets),limit=16,index="downloads")["hits"]]

def safe(root,name):
    if not name or "\\" in name or ":" in name or any(not x or x in (".","..") or x.endswith((" ",".")) or Path(x).is_reserved() for x in name.split("/")):
        raise Notice("Unsafe archive path.")
    target=(root/name).resolve()
    if not target.is_relative_to(root.resolve()): raise Notice("Path outside instance.")
    return target

def check(data,digest):
    if hashlib.sha512(data).hexdigest()!=digest: raise Notice("Content checksum mismatch.")
    return data

def download(url,digest,target):
    if not url.startswith("https://cdn.modrinth.com/"): raise Notice("Only Modrinth CDN files are supported.")
    with requests.get(url,headers=HEAD,timeout=40,allow_redirects=False,stream=True) as r:
        if r.status_code!=200: raise Notice("Modrinth download failed.")
        data=bytearray()
        for part in r.iter_content(131072):
            data.extend(part)
            if len(data)>268435456: raise Notice("File exceeds 256 MiB.")
    check(data,digest)
    target.parent.mkdir(parents=True,exist_ok=True)
    tmp=target.with_name(target.name+".part")
    with tmp.open("xb") as out: out.write(data)
    tmp.rename(target)

def pack(path,root):
    with zipfile.ZipFile(path) as z:
        if sum(i.file_size for i in z.infolist())>536870912: raise Notice("Pack too large.")
        index=json.loads(z.read("modrinth.index.json"))
        deps=index["dependencies"]
        if index["game"]!="minecraft" or index["formatVersion"]!=1: raise Notice("Unsupported pack.")
        def fetch(f):
            if f.get("env",{}).get("client")=="unsupported": return
            name=f["path"]
            if name.split("/")[0] not in ("mods","config","resourcepacks","shaderpacks","defaultconfigs"):
                raise Notice("Pack needs unsupported files.")
            download(f["downloads"][0],f["hashes"]["sha512"],safe(root,name))
        if len(index["files"])>1000: raise Notice("Too many files.")
        with ThreadPoolExecutor(5) as pool: list(pool.map(fetch,index["files"]))
        for prefix in ("overrides/","client-overrides/"):
            for i in z.infolist():
                if not i.filename.startswith(prefix) or i.is_dir(): continue
                name=i.filename[len(prefix):]
                if name.split("/")[0] not in ("mods","config","resourcepacks","shaderpacks","defaultconfigs","options.txt"):
                    raise Notice("Unsupported override "+name[:60])
                out=safe(root,name)
                out.parent.mkdir(exist_ok=True,parents=True)
                with z.open(i) as src,out.open("wb") as dest: shutil.copyfileobj(src,dest)
        return deps

def install(project,kind,p,root,seen=None,version=None):
    if seen is None: seen=set()
    if project in seen: return
    if len(seen)>60 or not re.fullmatch("[A-Za-z0-9]+",project): raise Notice("Invalid dependency.")
    seen.add(project)
    params={"game_versions":json.dumps([p["version"]])}
    if kind=="mod": params["loaders"]=json.dumps([p["loader"]])
    versions=api("project/"+project+"/version",**params)
    v=next((x for x in versions if not version or x["id"]==version),None)
    if not v: raise Notice("No matching version for "+project)
    file=next((i for i in v["files"] if i["primary"]),v["files"][0])
    folder,ext={"mod":("mods",".jar"),"modpack":("packs",".mrpack"),"resourcepack":("resourcepacks",".zip"),"shader":("shaderpacks",".zip")}[kind]
    name=file["filename"]
    if "/" in name or not name.endswith(ext): raise Notice("Unexpected file format.")
    if kind=="mod":
        for dep in v["dependencies"]:
            if dep["dependency_type"]=="required":
                install(dep["project_id"],kind,p,root,seen,dep.get("version_id"))
    target=safe(root,folder+"/"+name)
    if target.exists(): check(target.read_bytes(),file["hashes"]["sha512"])
    else: download(file["url"],file["hashes"]["sha512"],target)
    return target
