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
    private string selfTestData;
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

    private async Task ClickVisible(string selector) {
        string quoted = new JavaScriptSerializer().Serialize(selector);
        string script = "(() => {const b=document.querySelector(" + quoted + ");" +
                        "if(!b || b.disabled || !b.getClientRects().length) return false; b.click(); return true;})()";
        var elapsed = Stopwatch.StartNew();
        while (elapsed.Elapsed < TimeSpan.FromSeconds(30)) {
            if (await browser.ExecuteScriptAsync(script) == "true") return;
            await Task.Delay(150);
        }
        throw new Exception("Desktop control unavailable: " + selector);
    }

    private async Task CheckEngineDownload() {
        const string row = ".engine-row[data-engine-id=nemo]";
        const string install = row + "[data-status=missing] button[data-action=install]";
        await ClickVisible("a[href='#enginesPanel']");
        await ClickVisible(install);
        await ClickVisible("#downloadConfirm[open] #cancelDownload");
        if (await browser.ExecuteScriptAsync("!!document.querySelector('#downloadConfirm[open]')") != "false")
            throw new Exception("Cancel did not close the download confirmation.");
        await ClickVisible(install);
        await ClickVisible("#downloadConfirm[open] #confirmDownload");

        var json = new JavaScriptSerializer();
        var elapsed = Stopwatch.StartNew();
        string previous = null;
        bool sawTransfer = false;
        while (elapsed.Elapsed < TimeSpan.FromMinutes(8)) {
            string phase = json.Deserialize<string>(await browser.ExecuteScriptAsync(
                "document.querySelector('" + row + "')?.dataset.status || ''"));
            if (phase != previous) Console.Error.WriteLine("Nemo UI: " + phase);
            previous = phase;
            if (phase == "downloading" || phase == "extracting") sawTransfer = true;
            if (phase == "error") throw new Exception(await browser.ExecuteScriptAsync(
                "document.querySelector('" + row + "').innerText"));
            if (phase == "running" && sawTransfer) return;
            await Task.Delay(200);
        }
        throw new Exception("Nemo UI timed out at " + previous + ". " +
            await browser.ExecuteScriptAsync("document.getElementById('enginesMessage').textContent"));
    }

    private async Task Start() {
        try {
            var start = new ProcessStartInfo(Path.Combine(folder,"runtime","node.exe"), "windows/app.mjs --stdio");
            if (selfTest) {
                selfTestData = Path.Combine(Path.GetTempPath(), "SRTVoice-test-" + Guid.NewGuid().ToString("N"));
                start.Arguments += " --data-dir \"" + selfTestData + "\"";
            }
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
                    bool testing = false;
                    browser.CoreWebView2.NavigationCompleted += async (s,e) => {
                        if (testing) return;
                        testing = true;
                        try {
                            if (!e.IsSuccess) throw new Exception("Desktop navigation failed: " + e.WebErrorStatus);
                            await CheckEngineDownload();
                            ExitCode = 0;
                        } catch (Exception error) { Console.Error.WriteLine(error); ExitCode = 3; }
                        Close();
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
            if (selfTest) Console.Error.WriteLine(error);
            else MessageBox.Show(this,error.Message,Studio.Title,MessageBoxButtons.OK,MessageBoxIcon.Error);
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
        finally {
            engine.Dispose();
            engine = null;
            if (selfTestData != null && Directory.Exists(selfTestData)) {
                try { Directory.Delete(selfTestData, true); }
                catch (IOException error) { Console.Error.WriteLine(error.Message); }
                catch (UnauthorizedAccessException error) { Console.Error.WriteLine(error.Message); }
            }
            Close();
        }
    }
}
