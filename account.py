import http.server, webbrowser, time, os
import requests
from minecraft_launcher_lib import microsoft_account as ms

REDIRECT="http://localhost:48731/"
class Notice(Exception): pass

def protect(data, encrypt):
    import clr
    clr.AddReference("System.Security")
    from System.Security.Cryptography import ProtectedData, DataProtectionScope
    from System import Array, Byte
    method=ProtectedData.Protect if encrypt else ProtectedData.Unprotect
    return bytes(method(Array[Byte](data),None,DataProtectionScope.CurrentUser))

def entitled(profile):
    res=requests.get("https://api.minecraftservices.com/entitlements/mcstore",
        headers={"Authorization":"Bearer "+profile["access_token"]},timeout=20)
    res.raise_for_status()
    if not profile.get("id") or not any(i.get("name") in ("product_minecraft","game_minecraft") for i in res.json().get("items",[])):
        raise Notice("Minecraft Java ownership could not be verified.")
    return profile

def login(root,client,fresh=False):
    if not client: raise Notice("Set the Microsoft application ID in Accounts first.")
    path=root/"session.bin"
    if fresh:
        url,state,verifier=ms.get_secure_login_data(client,REDIRECT)
        codes=[]
        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self,*args): pass
            def do_GET(self):
                try:
                    code=ms.parse_auth_code_url(REDIRECT.rstrip("/")+self.path,state)
                    if not code: raise ValueError()
                except Exception:
                    self.send_error(400,"Invalid or cancelled sign-in")
                    return
                codes.append(code)
                self.send_response(200)
                self.send_header("Content-Type","text/plain")
                self.end_headers()
                self.wfile.write(b"Return to Blood Launcher to finish signing in.")
        with http.server.HTTPServer(("127.0.0.1",48731),Handler) as server:
            server.timeout=1
            webbrowser.open(url)
            deadline=time.monotonic()+180
            while not codes and time.monotonic()<deadline: server.handle_request()
        if not codes: raise Notice("Sign-in timed out.")
        p=ms.complete_login(client,None,REDIRECT,codes[0],verifier)
    else:
        if not path.exists(): raise Notice("Sign in from Accounts first.")
        p=ms.complete_refresh(client,None,None,protect(path.read_bytes(),False).decode())
    entitled(p)
    tmp=path.with_suffix(".tmp")
    tmp.write_bytes(protect(p["refresh_token"].encode(),True))
    os.replace(tmp,path)
    return p
