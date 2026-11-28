using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Studio {
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    private static extern IntPtr FindWindow(string cls, string window);
    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr window, int cmd);
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);

    internal const string Title = "字幕配音工作台";
    [STAThread]
    private static int Main(string[] args) {
        bool test = args.Length == 1 && args[0] == "--self-test";
        bool first;
        using (var mutex = new Mutex(true, @"Local\SRTVoiceStudio.Personal", out first)) {
            if (!first) {
                var window = FindWindow(null, Title);
                if (window != IntPtr.Zero) { ShowWindow(window, 9); SetForegroundWindow(window); }
                return test ? 2 : 0;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var form = new MainWindow(test)) {
                Application.Run(form);
                return form.ExitCode;
            }
        }
    }
}

internal sealed class MainWindow : Form {
    private readonly string folder = AppDomain.CurrentDomain.BaseDirectory;
    private readonly bool selfTest;
    private readonly Label status = new Label();
    private Process engine;
    private bool closing;
    private Uri localOrigin;
    private WebView2 browser;
    internal int ExitCode { get; private set; }

    internal MainWindow(bool test) {
        selfTest = test;
        ExitCode = test ? 1 : 0;
        Text = Studio.Title;
        MinimumSize = new Size(500, 460);
        Size = new Size(1080, 790);
        StartPosition = FormStartPosition.CenterScreen;
        status.Dock = DockStyle.Fill;
        status.TextAlign = ContentAlignment.MiddleCenter;
        status.Text = "正在打开本机配音工作台…";
        Controls.Add(status);
        Shown += async (s, e) => await Start();
        FormClosing += Stop;
    }

    private async Task<Uri> ReadAddress() {
        var reading = engine.StandardOutput.ReadLineAsync();
        if (await Task.WhenAny(reading, Task.Delay(30000)) != reading)
            throw new Exception("本地配音服务启动超时。");
        var line = await reading;
        if (line == null) throw new Exception("本地配音服务未能启动，请重新打开程序。");
        var data = new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,string>>(line);
        var address = new Uri(data["url"]);
        if (address.Scheme != "http" || address.Host != "127.0.0.1" || !address.AbsolutePath.StartsWith("/launch/"))
            throw new Exception("本地配音服务地址无效。");
        localOrigin = new Uri(address.GetLeftPart(UriPartial.Authority));
        return address;
    }

    private bool IsLocal(Uri address) {
        return address.Scheme == localOrigin.Scheme && address.Host == localOrigin.Host && address.Port == localOrigin.Port;
    }

    private async Task Start() {
        try {
            var start = new ProcessStartInfo(Path.Combine(folder,"runtime","node.exe"), "windows/app.mjs --stdio");
            start.WorkingDirectory = folder;
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            start.RedirectStandardInput = true;
            start.RedirectStandardOutput = true;
            engine = Process.Start(start);
            var address = await ReadAddress();
            if (closing || IsDisposed) return;
            try {
                browser = new WebView2 { Dock = DockStyle.Fill };
                Controls.Add(browser);
                var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SRTVoiceStudio", "WebView");
                var environment = await CoreWebView2Environment.CreateAsync(null, profile, null);
                await browser.EnsureCoreWebView2Async(environment);
                browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
                browser.CoreWebView2.NavigationStarting += (s,e) => {
                    Uri target;
                    if (!Uri.TryCreate(e.Uri,UriKind.Absolute,out target) || !IsLocal(target)) e.Cancel = true;
                };
                browser.CoreWebView2.NewWindowRequested += (s,e) => {
                    e.Handled = true;
                    Uri target;
                    if (Uri.TryCreate(e.Uri,UriKind.Absolute,out target) && target.Scheme == "https")
                        Process.Start(new ProcessStartInfo(target.AbsoluteUri){UseShellExecute=true});
                };
                if (selfTest) {
                    browser.CoreWebView2.NavigationCompleted += async (s,e) => {
                        try {
                            var title = await browser.ExecuteScriptAsync("document.getElementById('srtFiles') && document.getElementById('enginesPanel') ? 'ready' : 'loading'");
                            if (title == "\"ready\"") { ExitCode = 0; Close(); }
                        } catch { ExitCode = 3; Close(); }
                    };
                }
                browser.BringToFront();
                browser.Source = address;
            } catch {
                if (selfTest) throw;
                if (browser != null) { Controls.Remove(browser); browser.Dispose(); }
                status.Text = "配音工作台已在默认浏览器打开。\n使用期间请保留此窗口，退出后下次打开可继续队列。";
                var open = new Button { Text = "打开工作台", Dock = DockStyle.Bottom, Height = 42 };
                open.Click += async (s,e) => {
                    try {
                        engine.StandardInput.WriteLine("open");
                        var fresh = await ReadAddress();
                        Process.Start(new ProcessStartInfo(fresh.AbsoluteUri){UseShellExecute=true});
                    } catch (Exception ex) { status.Text = ex.Message; }
                };
                Controls.Add(open);
                Process.Start(new ProcessStartInfo(address.AbsoluteUri){UseShellExecute=true});
            }
        } catch (Exception error) {
            if (closing) return;
            ExitCode = 1;
            if (!selfTest) MessageBox.Show(this,error.Message,Studio.Title,MessageBoxButtons.OK,MessageBoxIcon.Error);
            Close();
        }
    }

    private async void Stop(object sender, FormClosingEventArgs e) {
        if (closing || engine == null) return;
        e.Cancel = true;
        closing = true;
        Hide();
        try {
            if (!engine.HasExited) {
                engine.StandardInput.WriteLine("quit");
                engine.StandardInput.Close();
                await Task.Run(() => engine.WaitForExit());
            }
        } catch (InvalidOperationException) {} catch (IOException) {}
        finally { engine.Dispose(); engine = null; Close(); }
    }
}
