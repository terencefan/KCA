$ErrorActionPreference='Stop'
$exe=(Resolve-Path "$PSScriptRoot\..\..\.fleet-atlas\app\舰队图鉴.exe").Path
$shell=New-Object -ComObject WScript.Shell
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class AtlasShortcut {
 [StructLayout(LayoutKind.Sequential)] struct Key { public Guid id; public uint pid; }
 [StructLayout(LayoutKind.Explicit, Size=24)] struct Variant {
  [FieldOffset(0)] public ushort vt;
  [FieldOffset(8)] public IntPtr ptr;
 }
 [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface IPropertyStore {
  void GetCount(out uint n);
  void GetAt(uint n,out Key key);
  void GetValue(ref Key key,out Variant v);
  void SetValue(ref Key key,ref Variant v);
  void Commit();
 }
 [DllImport("shell32.dll", CharSet=CharSet.Unicode,PreserveSig=false)]
 static extern void SHGetPropertyStoreFromParsingName(string path,IntPtr context,uint flags,ref Guid iid,out IPropertyStore store);
 public static void Set(string path){
  IPropertyStore ps;
  Guid iid=typeof(IPropertyStore).GUID;
  SHGetPropertyStoreFromParsingName(path,IntPtr.Zero,2,ref iid,out ps);
  var key=new Key{id=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),pid=5};
  var val=new Variant{vt=31,ptr=Marshal.StringToCoTaskMemUni("FleetAtlas.Desktop")};
  try{ps.SetValue(ref key,ref val);ps.Commit();}
  finally{Marshal.FreeCoTaskMem(val.ptr);Marshal.ReleaseComObject(ps);}
 }
}
'@
foreach($key in 'Desktop','Programs'){
 $dir=[Environment]::GetFolderPath($key)
 $link=Join-Path $dir '舰队图鉴.lnk'
 if((Test-Path -LiteralPath $link) -and ($shell.CreateShortcut($link).TargetPath -ne $exe)){throw "已有同名快捷方式 $link"}
 $shortcut=$shell.CreateShortcut($link)
 $shortcut.TargetPath=$exe
 $shortcut.WorkingDirectory=Split-Path $exe
 $shortcut.IconLocation="$exe,0"
 $shortcut.Description='舰队图鉴 · 本地母港数据库'
 $shortcut.Save()
 [AtlasShortcut]::Set($link)
 if($shell.CreateShortcut($link).TargetPath -ne $exe){throw '快捷方式校验失败'}
 $link
}
