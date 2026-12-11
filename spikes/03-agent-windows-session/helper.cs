// alongra in-session helper (Spike 3 prototype).
// Runs inside an MXC IsolationSession as the agent account. Listens on 127.0.0.1:<port>
// (loopback is shared with the owner's session) and answers one JSON request per line:
//   {"op":"ping"} | {"op":"launch","exe":..,"args":..} | {"op":"windows"}
//   {"op":"shot","hwnd":0,"fmt":"jpg|png","q":70,"path":null,"mode":"screen|print"}
//   {"op":"text","s":".."} | {"op":"keys","k":"ctrl+s"} | {"op":"click","x":..,"y":..,"button":"left","dbl":false}
//   {"op":"focus","hwnd":..} | {"op":"uia","hwnd":0,"depth":6,"max":400} | {"op":"kill","pid":..}
//   {"op":"res","w":1280,"h":800} | {"op":"exit"}
// The first line from the client must be the token passed on the command line.
// Build: csc /r:System.Web.Extensions.dll /r:UIAutomationClient.dll /r:UIAutomationTypes.dll /r:WindowsBase.dll helper.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;

static class Helper
{
    static readonly JavaScriptSerializer J = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

    static int Main(string[] argv)
    {
        int port = int.Parse(argv[0]);
        string token = argv[1];
        SetProcessDPIAware();
        var l = new TcpListener(IPAddress.Loopback, port);
        l.Start();
        Console.WriteLine("listening " + port);
        while (true)
        {
            var c = l.AcceptTcpClient();
            c.NoDelay = true;
            var t = new Thread(() => Serve(c, token)) { IsBackground = true };
            t.SetApartmentState(ApartmentState.STA);
            t.Start();
        }
    }

    static void Serve(TcpClient c, string token)
    {
        using (c)
        using (var s = c.GetStream())
        {
            var r = new StreamReader(s, new UTF8Encoding(false));
            var w = new StreamWriter(s, new UTF8Encoding(false)) { AutoFlush = true, NewLine = "\n" };
            if (r.ReadLine() != token) { w.WriteLine("{\"error\":\"bad token\"}"); return; }
            string line;
            while ((line = r.ReadLine()) != null)
            {
                var sw = Stopwatch.StartNew();
                Dictionary<string, object> res;
                try { res = Handle(J.Deserialize<Dictionary<string, object>>(line)); }
                catch (Exception e) { res = new Dictionary<string, object> { { "error", e.GetType().Name + ": " + e.Message } }; }
                res["ms"] = sw.Elapsed.TotalMilliseconds;
                w.WriteLine(J.Serialize(res));
                if (res.ContainsKey("bye")) Environment.Exit(0);
            }
        }
    }

    static T Get<T>(Dictionary<string, object> d, string k, T def)
    {
        object v; if (!d.TryGetValue(k, out v) || v == null) return def;
        return (T)Convert.ChangeType(v, typeof(T));
    }

    static Dictionary<string, object> Handle(Dictionary<string, object> q)
    {
        var o = new Dictionary<string, object>();
        switch ((string)q["op"])
        {
            case "ping": o["pong"] = true; o["user"] = Environment.UserName; o["session"] = Process.GetCurrentProcess().SessionId;
                o["screen"] = new[] { GetSystemMetrics(0), GetSystemMetrics(1) }; break;
            case "launch":
            {
                var psi = new ProcessStartInfo(Get(q, "exe", ""), Get(q, "args", "")) { UseShellExecute = Get(q, "shell", false) };
                var cwd = Get<string>(q, "cwd", null); if (cwd != null) psi.WorkingDirectory = cwd;
                object env; if (q.TryGetValue("env", out env) && env is Dictionary<string, object>)
                    foreach (var kv in (Dictionary<string, object>)env) psi.EnvironmentVariables[kv.Key] = Convert.ToString(kv.Value);
                var p = Process.Start(psi);
                o["pid"] = p == null ? 0 : p.Id; break;
            }
            case "windows": o["windows"] = ListWindows(Get(q, "all", false)); break;
            case "shot": return Shot(q);
            case "text": SendText(Get(q, "s", "")); o["ok"] = true; break;
            case "keys": SendKeys(Get(q, "k", "")); o["ok"] = true; break;
            case "click": Click(Get(q, "x", 0), Get(q, "y", 0), Get(q, "button", "left"), Get(q, "dbl", false)); o["ok"] = true; break;
            case "focus":
            {
                var h = new IntPtr(Get<long>(q, "hwnd", 0));
                ShowWindow(h, 9); o["ok"] = SetForegroundWindow(h); break;
            }
            case "show": o["ok"] = ShowWindow(new IntPtr(Get<long>(q, "hwnd", 0)), Get(q, "cmd", 0)); break; // 0 hide, 3 maximize, 9 restore
            case "place": // move/resize; bottom=true puts it at the bottom of the z-order
                o["ok"] = SetWindowPos(new IntPtr(Get<long>(q, "hwnd", 0)), Get(q, "bottom", false) ? new IntPtr(1) : IntPtr.Zero,
                    Get(q, "x", 0), Get(q, "y", 0), Get(q, "w", GetSystemMetrics(0)), Get(q, "h", GetSystemMetrics(1)), 0x10 /*NOACTIVATE*/); break;
            case "uia": return Uia(q);
            case "kill": try { Process.GetProcessById(Get(q, "pid", 0)).Kill(); o["ok"] = true; } catch (Exception e) { o["error"] = e.Message; } break;
            case "res": o["result"] = SetRes(Get(q, "w", 1280), Get(q, "h", 800)); o["screen"] = new[] { GetSystemMetrics(0), GetSystemMetrics(1) }; break;
            case "procs":
                o["procs"] = Process.GetProcesses().Where(p => p.SessionId == Process.GetCurrentProcess().SessionId)
                    .Select(p => { long pm = 0; try { pm = p.PrivateMemorySize64; } catch { } return new Dictionary<string, object> { { "name", p.ProcessName }, { "pid", p.Id }, { "privMB", pm / 1048576 } }; }).ToList(); break;
            case "exit": o["bye"] = true; break;
            default: o["error"] = "unknown op"; break;
        }
        return o;
    }

    // ---------- windows ----------
    static List<Dictionary<string, object>> ListWindows(bool all)
    {
        var list = new List<Dictionary<string, object>>();
        EnumWindows((h, _) =>
        {
            bool vis = IsWindowVisible(h);
            if (!all && !vis) return true;
            var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
            var cb = new StringBuilder(256); GetClassName(h, cb, 256);
            RECT rc; GetWindowRect(h, out rc);
            if (!all && (rc.R - rc.L < 20 || rc.B - rc.T < 20)) return true;
            uint pid; GetWindowThreadProcessId(h, out pid);
            string pname = ""; try { pname = Process.GetProcessById((int)pid).ProcessName; } catch { }
            list.Add(new Dictionary<string, object> {
                { "hwnd", h.ToInt64() }, { "pid", pid }, { "proc", pname }, { "title", sb.ToString() }, { "class", cb.ToString() },
                { "rect", new[] { rc.L, rc.T, rc.R - rc.L, rc.B - rc.T } }, { "visible", vis } });
            return true;
        }, IntPtr.Zero);
        return list;
    }

    // ---------- screenshots ----------
    static Dictionary<string, object> Shot(Dictionary<string, object> q)
    {
        var o = new Dictionary<string, object>();
        long hw = Get<long>(q, "hwnd", 0);
        string mode = Get(q, "mode", "screen");
        Bitmap bmp;
        var sw = Stopwatch.StartNew();
        if (hw == 0)
        {
            int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
            bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) g.CopyFromScreen(0, 0, 0, 0, new Size(w, h));
        }
        else
        {
            var h = new IntPtr(hw); RECT rc; GetWindowRect(h, out rc);
            int w = Math.Max(1, rc.R - rc.L), ht = Math.Max(1, rc.B - rc.T);
            bmp = new Bitmap(w, ht, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            {
                if (mode == "print")
                {
                    var dc = g.GetHdc();
                    o["printOk"] = PrintWindow(h, dc, Get(q, "pwflags", 2));
                    g.ReleaseHdc(dc);
                }
                else g.CopyFromScreen(rc.L, rc.T, 0, 0, new Size(w, ht));
            }
        }
        o["grabMs"] = sw.Elapsed.TotalMilliseconds;
        o["size"] = new[] { bmp.Width, bmp.Height };
        o["colors"] = DistinctColors(bmp); // blankness metric: ~1-3 means blank
        sw.Restart();
        string fmt = Get(q, "fmt", "jpg");
        var ms = new MemoryStream();
        if (fmt == "png") bmp.Save(ms, ImageFormat.Png);
        else
        {
            var enc = ImageCodecInfo.GetImageEncoders().First(e => e.FormatID == ImageFormat.Jpeg.Guid);
            var ep = new EncoderParameters(1); ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)Get(q, "q", 70));
            bmp.Save(ms, enc, ep);
        }
        bmp.Dispose();
        o["encMs"] = sw.Elapsed.TotalMilliseconds;
        o["bytes"] = ms.Length;
        string path = Get<string>(q, "path", null);
        if (path != null) { File.WriteAllBytes(path, ms.ToArray()); o["path"] = path; }
        else if (Get(q, "data", true)) o["b64"] = Convert.ToBase64String(ms.ToArray());
        return o;
    }

    static int DistinctColors(Bitmap b)
    {
        var set = new HashSet<int>();
        int step = Math.Max(1, Math.Min(b.Width, b.Height) / 64);
        for (int y = 0; y < b.Height; y += step)
            for (int x = 0; x < b.Width; x += step)
            { set.Add(b.GetPixel(x, y).ToArgb() & 0xF8F8F8); if (set.Count > 255) return set.Count; }
        return set.Count;
    }

    // ---------- input ----------
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Explicit)] struct INPUTU { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public INPUTU u; }
    [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);

    static void Send(params INPUT[] ins)
    {
        if (SendInput((uint)ins.Length, ins, Marshal.SizeOf(typeof(INPUT))) != ins.Length)
            throw new Exception("SendInput blocked, err " + Marshal.GetLastWin32Error());
    }
    static INPUT Key(ushort vk, ushort scan, uint flags) { var i = new INPUT { type = 1 }; i.u.ki = new KEYBDINPUT { wVk = vk, wScan = scan, dwFlags = flags }; return i; }

    static void SendText(string s)
    {
        var l = new List<INPUT>();
        foreach (char ch in s)
        {
            if (ch == '\n') { l.Add(Key(0x0D, 0, 0)); l.Add(Key(0x0D, 0, 2)); continue; }
            l.Add(Key(0, ch, 4)); l.Add(Key(0, ch, 4 | 2)); // KEYEVENTF_UNICODE
        }
        Send(l.ToArray());
    }

    static readonly Dictionary<string, ushort> VK = new Dictionary<string, ushort> {
        { "ctrl", 0x11 }, { "shift", 0x10 }, { "alt", 0x12 }, { "win", 0x5B }, { "enter", 0x0D }, { "esc", 0x1B }, { "tab", 0x09 },
        { "backspace", 0x08 }, { "delete", 0x2E }, { "up", 0x26 }, { "down", 0x28 }, { "left", 0x25 }, { "right", 0x27 },
        { "home", 0x24 }, { "end", 0x23 }, { "pgup", 0x21 }, { "pgdn", 0x22 }, { "space", 0x20 }, { "f4", 0x73 }, { "f5", 0x75 } };

    static void SendKeys(string combo) // "ctrl+shift+p" or "enter"
    {
        var vks = combo.ToLower().Split('+').Select(k => VK.ContainsKey(k) ? VK[k] : (ushort)char.ToUpper(k[0])).ToList();
        var l = new List<INPUT>();
        foreach (var v in vks) l.Add(Key(v, 0, 0));
        for (int i = vks.Count - 1; i >= 0; i--) l.Add(Key(vks[i], 0, 2));
        Send(l.ToArray());
    }

    static void Click(int x, int y, string button, bool dbl)
    {
        SetCursorPos(x, y);
        uint down = button == "right" ? 0x8u : 0x2u, up = button == "right" ? 0x10u : 0x4u;
        var m = new INPUT { type = 0 }; m.u.mi = new MOUSEINPUT { dwFlags = down };
        var n = new INPUT { type = 0 }; n.u.mi = new MOUSEINPUT { dwFlags = up };
        if (dbl) Send(m, n, m, n); else Send(m, n);
    }

    // ---------- UI Automation (run inside the session) ----------
    static Dictionary<string, object> Uia(Dictionary<string, object> q)
    {
        var o = new Dictionary<string, object>();
        long hw = Get<long>(q, "hwnd", 0);
        int depth = Get(q, "depth", 8), max = Get(q, "max", 400);
        var root = hw == 0 ? AutomationElement.RootElement : AutomationElement.FromHandle(new IntPtr(hw));
        var walker = Get(q, "view", "control") == "raw" ? TreeWalker.RawViewWalker : TreeWalker.ControlViewWalker;
        var lines = new List<string>(); var types = new Dictionary<string, int>(); int count = 0, maxDepth = 0;
        var patterns = new Dictionary<string, int>();
        Action<AutomationElement, int> walk = null;
        walk = (e, d) =>
        {
            if (count >= max) return;
            count++; if (d > maxDepth) maxDepth = d;
            string ct = "?", name = "";
            try { ct = e.Current.ControlType.ProgrammaticName.Replace("ControlType.", ""); name = e.Current.Name; } catch { }
            types[ct] = types.ContainsKey(ct) ? types[ct] + 1 : 1;
            string pats = "";
            try { foreach (var p in e.GetSupportedPatterns()) { var pn = p.ProgrammaticName.Replace("PatternIdentifiers.Pattern", ""); pats += pn + ","; patterns[pn] = patterns.ContainsKey(pn) ? patterns[pn] + 1 : 1; } } catch { }
            if (lines.Count < 150) lines.Add(new string(' ', d * 2) + ct + " \"" + (name.Length > 40 ? name.Substring(0, 40) : name) + "\" [" + pats.TrimEnd(',') + "]");
            if (d >= depth) return;
            AutomationElement c = null;
            try { c = walker.GetFirstChild(e); } catch { }
            while (c != null && count < max) { walk(c, d + 1); try { c = walker.GetNextSibling(c); } catch { c = null; } }
        };
        walk(root, 0);
        o["count"] = count; o["maxDepth"] = maxDepth; o["types"] = types; o["patterns"] = patterns; o["tree"] = lines;
        return o;
    }

    // ---------- display ----------
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    struct DEVMODE
    {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
        public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields, dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
        public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
        public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency, dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
    }
    [DllImport("user32.dll")] static extern bool EnumDisplaySettings(string dev, int mode, ref DEVMODE dm);
    [DllImport("user32.dll")] static extern int ChangeDisplaySettings(ref DEVMODE dm, int flags);
    static int SetRes(int w, int h)
    {
        var dm = new DEVMODE(); dm.dmSize = (short)Marshal.SizeOf(typeof(DEVMODE));
        EnumDisplaySettings(null, -1, ref dm);
        dm.dmPelsWidth = w; dm.dmPelsHeight = h; dm.dmFields = 0x80000 | 0x100000;
        return ChangeDisplaySettings(ref dm, 0);
    }

    // ---------- win32 ----------
    struct RECT { public int L, T, R, B; }
    delegate bool EnumProc(IntPtr h, IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr dc, int flags);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
}
