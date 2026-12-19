using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading;
using System.Reflection;

[assembly: AssemblyTitle("Alongra")]
[assembly: AssemblyProduct("Alongra")]

class Launcher {
    [STAThread]
    static int Main(string[] args) {
        bool smoke = args.Length == 1 && args[0] == "--smoke";
        bool first;
        using (var guard = new Mutex(true, @"Local\Alongra." + (smoke ? "Test" : "Desktop"), out first)) {
            if (!first) {
                if (!smoke) MessageBox.Show("Alongra is already running. Look for its pill on your desktop.", "Alongra");
                return 2;
            }
            try {
                string root = AppDomain.CurrentDomain.BaseDirectory;
                var start = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe"),
                    "dist/worker/live.js" + (smoke ? " --smoke" : ""));
                start.WorkingDirectory = root;
                start.UseShellExecute = false;
                start.CreateNoWindow = true;
                string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                start.EnvironmentVariables["PATH"] = start.EnvironmentVariables["PATH"] + ";" +
                    Path.Combine(home, @".local\bin") + ";" + Path.Combine(local, @"Programs\OpenAI\Codex\bin") +
                    ";" + Path.Combine(local, @"agy\bin") + ";" + Path.Combine(root, "runtime");
                using (var child = Process.Start(start)) {
                    child.WaitForExit();
                    if (child.ExitCode != 0 && !smoke)
                        MessageBox.Show("Alongra stopped. Check your settings and that the entire app folder was extracted. Exit code " + child.ExitCode, "Alongra");
                    return child.ExitCode;
                }
            } catch (Exception e) {
                if (!smoke) MessageBox.Show("Could not start Alongra. " + e.Message, "Alongra");
                return 1;
            }
        }
    }
}
