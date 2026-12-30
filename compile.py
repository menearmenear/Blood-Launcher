"""Build the four leaf functions without the MSVC SDK. Fail closed on ABI changes."""
import pathlib, re, subprocess, sys, tempfile
blood, zig, dest = sys.argv[1:]
def run(*args):
    subprocess.run(args,check=True)

with tempfile.TemporaryDirectory() as tmp:
    d=pathlib.Path(tmp)
    run(blood,"build","blood_core.main","--emit","ir","-o",str(d/"ir"))
    src="\n".join(f.read_text() for f in (d/"ir").glob("*.ll"))
    result=[]
    for name,ret,params in [("ram","i32",["i32"]),("valid","i1",["i32"]*3),("grid","i32",["i32"]),("compatible","i1",["i32","i32","i1"])]:
        m=re.search(r"^define internal fastcc noundef "+ret+r" @blood\$blood_core_blood_core\."+name+r"\$\w+\((.*?)\).*?\{\n(.*?)^\}",src,re.M|re.S)
        assert m and m[1].split(", ")==[f"{t} noundef %arg_{i}" for i,t in enumerate(params)] and "@" not in m[2],name
        result.append(f"define {ret} @bl_{name}({m[1]}) {{\n{m[2]}}}")
    (d/"core.ll").write_text("\n".join(result))
    run(zig,"cc","-O2","-c",str(d/"core.ll"),"-o",str(d/"core.obj"))
    run(zig,"lld-link","/dll","/noentry","/nodefaultlib","/out:"+dest,"/implib:"+str(d/"bl.lib"),str(d/"core.obj"),*["/export:bl_"+n for n in ("ram","valid","grid","compatible")])
