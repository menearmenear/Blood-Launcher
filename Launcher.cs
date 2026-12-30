using System;
using System.IO;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading;
[assembly: System.Reflection.AssemblyVersion("0.1.0.0")]
[assembly: System.Reflection.AssemblyProduct("Blood Launcher")]
class Launcher {
    [STAThread] static int Main(string[] args) {
        bool first;
        using(var gate=new Mutex(true,@"Local\BloodLauncher01",out first)) {
            if (!first) { MessageBox.Show("Blood Launcher is already running."); return 1; }
            string dir=AppDomain.CurrentDomain.BaseDirectory;
            var info=new ProcessStartInfo(Path.Combine(dir,@"runtime\pythonw.exe"),"app.py"+(Array.IndexOf(args,"--smoke")>=0?" --smoke":""));
            info.UseShellExecute=false;
            info.WorkingDirectory=dir;
            try {
                using(var app=Process.Start(info)){
                    app.WaitForExit();
                    if(app.ExitCode!=0) MessageBox.Show("Startup failed. Check WebView2 and run runtime\\python.exe app.py for details.");
                    return app.ExitCode;
                }
            } catch(Exception e){ MessageBox.Show(e.Message); return 1; }
        }
    }
}
