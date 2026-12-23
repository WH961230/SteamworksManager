using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;

class Program
{
    static void Main()
    {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');
        Console.Title = "Steamline Launcher";
        Console.WriteLine("Steamline Launcher");
        Console.WriteLine("Project dir: " + baseDir);
        Console.WriteLine();

        if (IsPortOpen(5173))
        {
            Console.WriteLine("Frontend already running on 5173. Opening browser...");
            Process.Start("http://127.0.0.1:5173");
            Console.WriteLine("Press any key to exit (existing services keep running).");
            Console.ReadKey(true);
            return;
        }

        Process p1 = StartProcess("cmd", "/c npm run server", baseDir, "Backend");
        Thread.Sleep(1500);
        Process p2 = StartProcess("cmd", "/c npm run dev", baseDir, "Frontend");

        Console.Write("Waiting for frontend http://127.0.0.1:5173 ... ");
        WaitForPort(5173);
        Console.WriteLine("ready");
        Console.WriteLine();

        Process.Start("http://127.0.0.1:5173");

        Console.WriteLine("Both services are running.");
        Console.WriteLine("Press any key to stop services and exit.");
        Console.ReadKey(true);

        try { if (!p1.HasExited) p1.Kill(); } catch { }
        try { if (!p2.HasExited) p2.Kill(); } catch { }
        Console.WriteLine("Stopped.");
    }

    static bool IsPortOpen(int port)
    {
        try
        {
            using (var client = new TcpClient())
            {
                var result = client.BeginConnect("127.0.0.1", port, null, null);
                bool ok = result.AsyncWaitHandle.WaitOne(500);
                if (!ok) return false;
                client.EndConnect(result);
                return true;
            }
        }
        catch { return false; }
    }

    static Process StartProcess(string file, string args, string workDir, string name)
    {
        var psi = new ProcessStartInfo
        {
            FileName = file,
            Arguments = args,
            WorkingDirectory = workDir,
            UseShellExecute = false,
            CreateNoWindow = false,
            WindowStyle = ProcessWindowStyle.Normal,
            RedirectStandardOutput = false,
            RedirectStandardError = false,
        };
        Console.WriteLine("Starting {0}: {1} {2}", name, file, args);
        return Process.Start(psi);
    }

    static void WaitForPort(int port)
    {
        while (true)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/");
                req.Timeout = 1000;
                using (var resp = req.GetResponse()) { } // ignore body
                return;
            }
            catch (WebException) { Thread.Sleep(1000); }
            catch { Thread.Sleep(1000); }
        }
    }
}
