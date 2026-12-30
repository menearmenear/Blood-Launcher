import tempfile, unittest, zipfile, json, hashlib
from unittest.mock import patch, Mock
from engine import Engine, Notice, command, validate, profile, core, Path, content, account, restore, mc

class Launcher(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.e=Engine(self.root)

    def test_policy(self):
        self.assertEqual([core.bl_ram(i) for i in [3000,5000,9000,17000]],[1024,2048,4096,6144])
        self.assertFalse(core.bl_valid(512,639,360))
        self.assertFalse(core.bl_compatible(1,2,True))
        self.assertTrue(core.bl_compatible(1,1,True))
        self.assertFalse(core.bl_compatible(1,1,False))
        self.assertEqual(core.bl_grid(1),128)

    def test_archive(self):
        f=self.root/"pack.zip"
        with zipfile.ZipFile(f,"w") as z:z.writestr("../outside.txt","fail")
        self.assertRaises(Notice,restore,f,self.root/"other")
        for n in ("C:/foo","mods/../bad","/evil","mods/AUX.txt","mods/a:b","mods\\bad"):
            self.assertRaises(Notice,content.safe,self.root,n)

    def test_backup(self):
        f=self.e.game()/"options.txt"
        f.write_text("abc")
        self.e.action("backup",None)
        self.e.action("restore",None)
        self.assertNotEqual(f.parent,self.e.game())
        self.assertEqual((self.e.game()/f.name).read_text(),"abc")

    def test_state(self):
        p=self.e.p
        self.e.action("new",dict(p,name="New"))
        self.assertEqual(len(self.e.data["instances"]),2)
        self.e.action("select",p["id"])
        self.assertEqual(self.e.p,p)
        self.e.action("theme",dict(schema=1,grid=192))
        self.assertEqual(Engine(self.root).data["theme"]["grid"],192)
        self.e.path.write_text("invalid")
        self.assertTrue("recovery" in Engine(self.root).status)

    def test_integrity(self):
        self.assertRaises(Notice,content.check,b"x","bad")
        self.assertEqual(content.check(b"x",hashlib.sha512(b"x").hexdigest()),b"x")

    def test_entitlement(self):
        with patch.object(account.requests,"get",return_value=Mock(json=lambda:{"items":[]})):
            self.assertRaises(Notice,account.entitled,dict(id="user",access_token="test"))
        self.assertRaises(Notice,self.e.launch,True)
        self.assertEqual(account.protect(account.protect(b"dummy",True),False),b"dummy")

    def test_bad_version(self):
        self.assertRaises(Notice,validate,dict(profile(),version="../1"))
        with patch.object(mc.utils,"get_version_list",return_value=[]):
            self.assertRaises(Notice,self.e.launch,False)

    def test_dependency_resolution(self):
        p=dict(profile(),loader="fabric")
        def response(path,**params):
            dep=[dict(project_id="b",dependency_type="required",version_id="2")] if path.startswith("project/a/") else []
            return [dict(id="2",dependencies=dep,files=[dict(filename=path.split("/")[1]+".jar",primary=True,url="url",hashes={"sha512":"unused"})])]
        with patch.object(content,"api",side_effect=response),patch.object(content,"download") as dl:
            content.install("a","mod",p,self.root)
            self.assertEqual([i.args[2].name for i in dl.call_args_list],["b.jar","a.jar"])

    def test_command(self):
        f=self.root/"versions"/"test"/"test.json"
        f.parent.mkdir(parents=True)
        f.write_text(json.dumps(dict(id="test",type="release",libraries=[],mainClass="game.Main",arguments=dict(game=["--username","${auth_player_name}","--gameDir","${game_directory}"])) ))
        cmd=command(profile(),"test",self.e.game(),self.root,dict(name="Player",id="uuid",access_token="test"))
        for value in ["game.Main","Player",str(self.e.game())]:self.assertIn(value,cmd)
        self.assertTrue(any(i.startswith("-Xmx") for i in cmd))

if __name__=="__main__":unittest.main()
