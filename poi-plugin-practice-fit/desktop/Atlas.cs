using System;
using System.IO;
using System.Drawing;
using System.Threading;
using System.Diagnostics;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Atlas : Form {
    const string AppId = "FleetAtlas.Desktop";
    [DllImport("shell32.dll",CharSet=CharSet.Unicode)]
    static extern int SetCurrentProcessExplicitAppUserModelID(string id);
    static readonly string home=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string data=Path.GetFullPath(Path.Combine(home,".."));
    static readonly string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FleetAtlas");
    readonly string page=new Uri(Path.Combine(data,"舰队图鉴.html")).AbsoluteUri;
    readonly WebView2 view=new WebView2();
    Process worker;
    bool full,busy;
    FormWindowState prior;
    int generation;
    readonly bool test;
    static void Error(Exception e){MessageBox.Show(e.Message,"舰队图鉴",MessageBoxButtons.OK,MessageBoxIcon.Error);}
    [STAThread] static void Main(string[] args){
        SetCurrentProcessExplicitAppUserModelID(AppId);
        bool testing=Array.IndexOf(args,"--smoke")>=0,created;
        using(var signal=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\FleetAtlas.Show"+(testing?".Test":""),out created)){
            if(!created){signal.Set();return;}
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using(var app=new Atlas(testing)){
                var timer=new System.Windows.Forms.Timer{Interval=260};
                timer.Tick+=(s,e)=>{
                    if(!signal.WaitOne(0))return;
                    if(app.WindowState==FormWindowState.Minimized)app.WindowState=FormWindowState.Normal;
                    app.Show();app.Activate();
                    if(app.view.CoreWebView2!=null)app.view.CoreWebView2.PostWebMessageAsString("refresh");
                };
                timer.Start(); Application.Run(app); timer.Dispose();
            }
        }
    }
    Atlas(bool testing){
        test=testing;
        Text="舰队图鉴";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(27,34,42);
        MinimumSize=new Size(680,500);
        StartPosition=FormStartPosition.CenterScreen;
        var bounds=Screen.PrimaryScreen.WorkingArea;
        Size=new Size(Math.Min(1580,bounds.Width-32),Math.Min(1020,bounds.Height-32));
        view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;
        Controls.Add(view);
        if(test){ShowInTaskbar=false;Opacity=0;}
        Shown+=Start;
        FormClosed+=(s,e)=>{if(worker!=null){try{worker.StandardInput.Close();}catch{}worker.Dispose();}};
    }
    async void Start(object sender,EventArgs args){
        try{
            if(!File.Exists(new Uri(page).LocalPath))throw new Exception("未找到本地快照，请在 POI 中同步一次图鉴。");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(profile,test?"Test":"WebView"));
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=true;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!=page)e.Cancel=true;else generation++;};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.ContainsFullScreenElementChanged+=(s,e)=>{
                if(core.ContainsFullScreenElement==full)return;
                full=!full;
                if(full)prior=WindowState;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=full?FormBorderStyle.None:FormBorderStyle.Sizable;
                WindowState=full?FormWindowState.Maximized:prior;
            };
            core.WebMessageReceived+=Message;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(home,"client.js")));
            core.Navigate(page);
        }catch(Exception e){if(test)File.WriteAllText(Path.Combine(home,"smoke.txt"),e.ToString());else Error(e);Close();}
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=page||view.CoreWebView2.Source!=page)return;
        int start=generation;
        if(busy){view.CoreWebView2.PostWebMessageAsJson("{\"error\":\"请稍候\"}");return;}
        busy=true;
        try{
            if(worker==null||worker.HasExited){
                var opt=new ProcessStartInfo(Path.Combine(home,"node.exe"),"--no-warnings bridge.cjs");
                opt.WorkingDirectory=home;
                opt.UseShellExecute=false;opt.CreateNoWindow=true;
                opt.RedirectStandardInput=true;opt.RedirectStandardOutput=true;
                opt.StandardOutputEncoding=new UTF8Encoding(false);
                opt.EnvironmentVariables.Remove("NODE_OPTIONS");
                worker=Process.Start(opt);
            }
            var json=e.WebMessageAsJson;
            if(json.Length>2000000)throw new Exception("目标数据太大");
            var bytes=Encoding.UTF8.GetBytes(json+"\n");
            await worker.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);
            await worker.StandardInput.BaseStream.FlushAsync();
            var answer=await worker.StandardOutput.ReadLineAsync();
            if(IsDisposed||start!=generation)return;
            if(answer==null)throw new Exception("未收到数据");
            view.CoreWebView2.PostWebMessageAsJson(answer);
            if(test){
                await System.Threading.Tasks.Task.Delay(500);
                var result=await view.ExecuteScriptAsync("JSON.stringify([document.title,document.querySelectorAll('.entry').length,document.body.innerText.slice(0,105),Object.values(fleetGoalSync.read().local).map(x=>Object.keys(x).length),document.querySelector('#atlasSyncError')?.textContent])");
                File.WriteAllText(Path.Combine(home,"smoke.txt"),answer.Substring(0,Math.Min(answer.Length,20))+" "+result);
                Close();
            }
        }catch(Exception ex){
            if(!IsDisposed&&test){File.WriteAllText(Path.Combine(home,"smoke.txt"),ex.ToString());Close();}
            else if(!IsDisposed)view.CoreWebView2.PostWebMessageAsJson("{\"error\":\"本地数据库暂不可用\"}");
        }finally{busy=false;}
    }
}
