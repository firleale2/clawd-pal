// The setup program for clawd-pal. It carries the mod inside itself, puts it in a folder of its own in the user's
// profile, and asks Claude Code to install it from there. It needs no administrator rights and downloads nothing.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("clawd-pal setup")]
[assembly: AssemblyProduct("clawd-pal")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Setup
{
    const string Id = "clawd-pal@clawd-pal";
    static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".clawd-pal");

    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length > 0)
        {
            string said;
            bool isDone = args[0] == "/install" ? Install(out said) : args[0] == "/remove" ? Remove(out said) : Unknown(out said);
            if (args.Length > 1) File.WriteAllText(args[1], said);
            return isDone ? 0 : 1;
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Window());
        return 0;
    }
    static bool Unknown(out string said) { said = "Use /install or /remove."; return false; }

    // Every claude.exe there may be: Claude Code's own, and the one the desktop app brings along. The newest comes first.
    static List<string> FindClaude()
    {
        string user = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var found = new List<string> { Path.Combine(user, ".local", "bin", "claude.exe") };
        foreach (string folder in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(';'))
            try { if (folder.Trim() != "") found.Add(Path.Combine(folder.Trim().Trim('"'), "claude.exe")); } catch (ArgumentException) { }
        var roots = new List<string> { Path.Combine(roaming, "Claude", "claude-code") };
        foreach (string data in Folders(Path.Combine(local, "Claude-Data"), "*")) roots.Add(Path.Combine(data, "claude-code"));
        foreach (string package in Folders(Path.Combine(local, "Packages"), "Claude_*"))
            roots.Add(Path.Combine(package, "LocalCache", "Roaming", "Claude", "claude-code"));
        foreach (string root in roots)
            foreach (string version in Folders(root, "*"))
            {
                found.Add(Path.Combine(version, "claude.exe"));
                foreach (string build in Folders(version, "*")) found.Add(Path.Combine(build, "claude.exe"));
            }
        return found.Where(File.Exists).Distinct(StringComparer.OrdinalIgnoreCase).OrderByDescending(VersionOf).ToList();
    }
    static string[] Folders(string root, string pattern)
    {
        try { return Directory.Exists(root) ? Directory.GetDirectories(root, pattern) : new string[0]; }
        catch (UnauthorizedAccessException) { return new string[0]; }
        catch (IOException) { return new string[0]; }
    }
    static Version VersionOf(string path)
    {
        Match named = Regex.Match(path, @"claude-code\\(\d+\.\d+\.\d+)");
        string said = named.Success ? named.Groups[1].Value : FileVersionInfo.GetVersionInfo(path).FileVersion ?? "";
        Match number = Regex.Match(said, @"\d+\.\d+\.\d+");
        return number.Success ? new Version(number.Value) : new Version(0, 0, 0);
    }

    static bool Run(string claude, string arguments, StringBuilder said)
    {
        var start = new ProcessStartInfo(claude, arguments)
        {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8,
            WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
        };
        said.AppendLine("> claude " + arguments);
        using (var process = new Process { StartInfo = start })
        {
            DataReceivedEventHandler hear = (_, e) => { if (e.Data != null) lock (said) said.AppendLine(e.Data); };
            process.OutputDataReceived += hear;
            process.ErrorDataReceived += hear;
            process.Start();
            process.StandardInput.Close();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            if (!process.WaitForExit(120000)) { process.Kill(); said.AppendLine("It took longer than two minutes."); return false; }
            process.WaitForExit();
            return process.ExitCode == 0;
        }
    }

    internal static bool Install(out string said)
    {
        var log = new StringBuilder();
        try
        {
            string claude = FindClaude().FirstOrDefault();
            if (claude == null)
            {
                said = "Claude wasn't found on this computer. Install the Claude desktop app from claude.ai/download, open its Code tab once, and run this again.";
                return false;
            }
            log.AppendLine("Using " + claude);
            Unpack();
            // An earlier version makes way first. Its settings, such as what he wears, are kept.
            Run(claude, "plugin uninstall " + Id + " --keep-data", log);
            Run(claude, "plugin marketplace remove clawd-pal", log);
            bool isDone = Run(claude, "plugin marketplace add \"" + Home + "\"", log) && Run(claude, "plugin install " + Id + " --scope user", log);
            said = log.ToString();
            return isDone;
        }
        catch (Exception e) { said = log + e.Message; return false; }
    }
    internal static bool Remove(out string said)
    {
        var log = new StringBuilder();
        try
        {
            string claude = FindClaude().FirstOrDefault();
            bool isDone = claude != null && Run(claude, "plugin uninstall " + Id, log);
            if (claude != null) Run(claude, "plugin marketplace remove clawd-pal", log);
            if (isDone) Clear();
            said = claude == null ? "Claude wasn't found on this computer." : log.ToString();
            return isDone;
        }
        catch (Exception e) { said = log + e.Message; return false; }
    }

    // Only ever deletes a folder that this program made.
    static void Clear()
    {
        if (!Directory.Exists(Home)) return;
        if (!File.Exists(Path.Combine(Home, ".made-by-clawd-pal-setup"))) throw new IOException(Home + " is already there and wasn't made by this program, so it was left alone.");
        Directory.Delete(Home, true);
    }
    static void Unpack()
    {
        Clear();
        Directory.CreateDirectory(Home);
        File.WriteAllText(Path.Combine(Home, ".made-by-clawd-pal-setup"), "");
        using (Stream packed = Assembly.GetExecutingAssembly().GetManifestResourceStream("mod.zip"))
        using (var zip = new ZipArchive(packed, ZipArchiveMode.Read))
            foreach (ZipArchiveEntry entry in zip.Entries)
            {
                if (entry.Name == "") continue;
                string to = Path.GetFullPath(Path.Combine(Home, entry.FullName));
                if (!to.StartsWith(Home + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new IOException("Unexpected path: " + entry.FullName);
                Directory.CreateDirectory(Path.GetDirectoryName(to));
                entry.ExtractToFile(to, true);
            }
    }
}

sealed class Picture : Control
{
    readonly Image image;
    public Picture(Image image) { this.image = image; DoubleBuffered = true; }
    protected override void OnPaint(PaintEventArgs e)
    {
        e.Graphics.InterpolationMode = InterpolationMode.NearestNeighbor;
        e.Graphics.PixelOffsetMode = PixelOffsetMode.Half;
        e.Graphics.DrawImage(image, ClientRectangle);
    }
}

sealed class Window : Form
{
    readonly Label words = new Label();
    readonly Button install = new Button(), remove = new Button();
    static readonly Color Ink = ColorTranslator.FromHtml("#1b1b1a"), Page = ColorTranslator.FromHtml("#f5f1e8"), Clay = ColorTranslator.FromHtml("#d97757"), Slate = ColorTranslator.FromHtml("#30302e");

    public Window()
    {
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        Text = "clawd-pal 1.0.0";
        ClientSize = new Size(440, 420);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Ink; ForeColor = Page;
        Font = new Font("Segoe UI", 10f);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        var clawd = new Picture(Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream("clawd.png"))) { Bounds = new Rectangle(110, 20, 220, 160), TabStop = false };
        var title = new Label { Text = "Clawd wants to move in", Font = new Font("Segoe UI Semibold", 16f), TextAlign = ContentAlignment.MiddleCenter, Bounds = new Rectangle(20, 190, 400, 36) };
        words.Text = "He'll live on the message box in the Code tab of your Claude desktop app. Fan-made, not by Anthropic.";
        words.TextAlign = ContentAlignment.TopCenter; words.Bounds = new Rectangle(35, 232, 370, 100);
        Style(install, "Install", Clay, Ink, new Rectangle(120, 344, 200, 42)); Style(remove, "Remove", Slate, Page, new Rectangle(330, 344, 90, 42));
        install.Click += (_, __) => Work(true); remove.Click += (_, __) => Work(false);
        AcceptButton = install;
        Controls.AddRange(new Control[] { clawd, title, words, install, remove });
    }
    static void Style(Button button, string text, Color back, Color fore, Rectangle at)
    {
        button.Text = text; button.Bounds = at; button.BackColor = back; button.ForeColor = fore; button.FlatStyle = FlatStyle.Flat; button.FlatAppearance.BorderSize = 0; button.Cursor = Cursors.Hand;
    }
    void Work(bool isInstall)
    {
        install.Enabled = remove.Enabled = false; UseWaitCursor = true;
        words.Text = isInstall ? "Moving in…" : "Packing his suitcase…";
        var thread = new Thread(() =>
        {
            string said;
            bool isDone = isInstall ? Setup.Install(out said) : Setup.Remove(out said);
            BeginInvoke((Action)(() =>
            {
                UseWaitCursor = false; install.Enabled = remove.Enabled = true;
                if (isDone) words.Text = isInstall ? "He's in! Start a new session in the Code tab and he'll be on your message box. Try stealing his hat." : "He's gone. Come back any time.";
                else { words.Text = "That didn't work. Nothing else on your computer was changed."; MessageBox.Show(this, said, "What went wrong", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
            }));
        });
        thread.IsBackground = true;
        thread.Start();
    }
}
