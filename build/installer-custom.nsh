# BWiki 编辑器的安装和卸载页面。
# 函数在 customHeader 展开，页面钩子由 electron-builder 调用。

!include "nsDialogs.nsh"
!include "FileFunc.nsh"

!define BW_ASSETS "${BUILD_RESOURCES_DIR}\installer-assets"
!define BW_W 780
!define BW_H 469
!define BW_X 403
!define BW_WID 337
!define BW_BTN_Y 403
!define BW_RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
# 文字颜色按 RGB 写，系统进度条颜色按 BGR 写
!define BW_INK 0xECE8DF
!define BW_SUB 0xD7DBE5
!define BW_MUTE 0x8D95A8
!define BW_GOLD 0xE3C078
!define BW_GOLD2 0xF5DFA6
!define BW_BAR_GOLD 0x78C0E3
!define BW_FIELD 0x16191F
!define BW_CARD 0x121720
!define BW_TRACK 0x281E1A

Var bwPage
Var bwBroken
Var bwDialog
Var bwAssets
Var bwInner
Var bwOK
Var bwHover
Var bwState
Var bwLaunch
Var bwPath
Var bwDoneIcon
Var bwDoneTitle
Var bwDoneSub
Var bwWhereBmp
Var bwWhereLbl
Var bwFontEyebrow
Var bwFontTitle
Var bwFontSub
Var bwFontSmall
Var bwFontPct
Var bwB1Hwnd
Var bwB1Hover
Var bwB2Hwnd
Var bwB2Hover
Var bwB3Hwnd
Var bwB3Hover
# 三个按钮槽各自占的位置，悬停判断用
Var bwB1X
Var bwB1Y
Var bwB1W
Var bwB1H
Var bwB2X
Var bwB2Y
Var bwB2W
Var bwB2H
Var bwB3X
Var bwB3Y
Var bwB3W
Var bwB3H
# 内容区左上角在屏幕上的位置
Var bwSX
Var bwSY

# 只有安装器用到的变量，卸载器里不声明
!ifndef BUILD_UNINSTALLER
  Var bwDir
  Var bwDesktop
  Var bwAutoStart
  Var bwChk1
  Var bwChk2
  Var bwInstalled
  Var bwNativeBar
  Var bwBar
  Var bwPct
  Var bwSmooth
  Var bwBusy1
  Var bwBusy2
  Var bwBusyIcon
  Var bwCard
  Var bwCardTitle
  Var bwStage
!else
  Var bwStarted
!endif

# 只装当前用户，不弹「给谁装」那一页
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

# 安装地址页必须排在「给谁装」那一页后面。那一页一露面就会把 $INSTDIR 重置成默认的
# 当前用户目录，排在它前面的话用户选的 D 盘会被它改回 C 盘。
!macro customPageAfterChangeDir
  Page custom bwDirPage bwDirPageLeave
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW bwProgressShow
!macroend

# 进度页走完后进入我们自己的结果页，不再显示模板自带的完成页
!macro customFinishPage
  Page custom bwDonePage bwDonePageLeave
!macroend

!macro customUnWelcomePage
  UninstPage custom un.bwUnPage un.bwUnPageLeave
!macroend

!macro customUninstallPage
  UninstPage custom un.bwDonePage un.bwDonePageLeave
!macroend

!macro customInstall
  # 结果页还要用这两个插件，补进当前工作区，不再切换目录
  CopyFiles "$bwAssets\System.dll" "$PLUGINSDIR\System.dll"
  CopyFiles "$bwAssets\nsDialogs.dll" "$PLUGINSDIR\nsDialogs.dll"
  # 装完了才会走到这里，进度页靠这个判断有没有装成
  StrCpy $bwInstalled "1"
  SendMessage $bwBar ${PBM_SETPOS} 100 0
  SendMessage $bwPct ${WM_SETTEXT} 0 "STR:100%"
  # 快捷方式这里自己建。模板那套「保留旧快捷方式」的逻辑一旦判定要保留、旧链接又不在了，
  # 就一个都不建，装完桌面上空空的。
  CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
  WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ClearErrors
  ${if} $bwDesktop != "0"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    ClearErrors
  ${else}
    Delete "$newDesktopLink"
  ${endif}
  System::Call 'shell32::SHChangeNotify(i, i, i, i) v (0x08000000, 0, 0, 0)'
  # 开机自动启动：写当前用户的启动项；没勾就清掉
  ${if} $bwAutoStart == "1"
    WriteRegStr HKCU "${BW_RUN_KEY}" "${APP_FILENAME}" "$\"$appExe$\""
  ${elseif} $bwAutoStart == "0"
    DeleteRegValue HKCU "${BW_RUN_KEY}" "${APP_FILENAME}"
  ${endif}
!macroend

!macro customUnInstall
  # 过了「软件是不是还开着」那一关才会走到这里
  StrCpy $bwStarted "1"
  # 自动更新会先静默卸掉旧版再装新版，这种情况下启动项要留着
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "${BW_RUN_KEY}" "${APP_FILENAME}"
  ${endif}
!macroend

# ===== 画控件的小工具 =====

!macro bwFile name
  File /oname=$bwAssets\bw-${name}.bmp "${BW_ASSETS}\${name}.bmp"
!macroend

!macro bwFont out height weight
  System::Call 'gdi32::CreateFont(i -${height}, i 0, i 0, i 0, i ${weight}, i 0, i 0, i 0, i 1, i 0, i 0, i 5, i 0, w "Microsoft YaHei UI") i.r0'
  StrCpy ${out} $0
!macroend

# 新控件提到上层，保持这里写的先后顺序
!macro bwTop hwnd
  System::Call "user32::SetWindowPos(i ${hwnd}, i 0, i 0, i 0, i 0, i 0, i 0x0013) i.r9"
!macroend

!macro bwLabel out x y w h text font color
  ${NSD_CreateLabel} ${x} ${y} ${w} ${h} "${text}"
  Pop ${out}
  !insertmacro bwTop ${out}
  SendMessage ${out} ${WM_SETFONT} ${font} 1
  SetCtlColors ${out} ${color} transparent
!macroend

!macro bwBmpCtl out x y w h
  # 直接调插件并补一个空文字参数：自带的 NSD_CreateBitmap 宏会少这一个参数，控件建不出来
  nsDialogs::CreateControl STATIC 0x5400010E 0 ${x} ${y} ${w} ${h} ""
  Pop ${out}
  !insertmacro bwTop ${out}
!macroend

!macro bwBmp out x y w h file
  !insertmacro bwBmpCtl ${out} ${x} ${y} ${w} ${h}
  ${NSD_SetBitmap} ${out} $bwAssets\bw-${file}.bmp $9
!macroend

# 按钮记在槽位里：常态图和悬停图叠在一起，定时器按鼠标位置切换
!macro bwButton slot name x y w h
  StrCpy $bwB${slot}X ${x}
  StrCpy $bwB${slot}Y ${y}
  StrCpy $bwB${slot}W ${w}
  StrCpy $bwB${slot}H ${h}
  !insertmacro bwBmp $bwB${slot}Hwnd ${x} ${y} ${w} ${h} btn-${name}-n
  !insertmacro bwBmp $bwB${slot}Hover ${x} ${y} ${w} ${h} btn-${name}-h
  ShowWindow $bwB${slot}Hover 0
  !ifdef BUILD_UNINSTALLER
    ${NSD_OnClick} $bwB${slot}Hwnd un.bwClick${slot}
    ${NSD_OnClick} $bwB${slot}Hover un.bwClick${slot}
  !else
    ${NSD_OnClick} $bwB${slot}Hwnd bwClick${slot}
    ${NSD_OnClick} $bwB${slot}Hover bwClick${slot}
  !endif
!macroend

!macro bwClear slot
  StrCpy $bwB${slot}Hwnd 0
  StrCpy $bwB${slot}Hover 0
  StrCpy $bwB${slot}X 0
  StrCpy $bwB${slot}Y 0
  StrCpy $bwB${slot}W 0
  StrCpy $bwB${slot}H 0
!macroend

# 把主窗口上编号为 id 的自带控件藏起来
!macro bwHide id
  GetDlgItem $0 $HWNDPARENT ${id}
  ShowWindow $0 0
!macroend

# 鼠标在内容区的坐标（$1、$2）落在某个按钮的范围里，就记下它的槽位
!macro bwOver slot
  ${if} $bwB${slot}Hwnd != 0
    ${if} $1 >= $bwB${slot}X
    ${andif} $2 >= $bwB${slot}Y
      IntOp $5 $bwB${slot}X + $bwB${slot}W
      IntOp $6 $bwB${slot}Y + $bwB${slot}H
      ${if} $1 < $5
      ${andif} $2 < $6
        StrCpy $3 ${slot}
      ${endif}
    ${endif}
  ${endif}
!macroend

!macro bwLeave slot
  ${if} $4 == ${slot}
    ShowWindow $bwB${slot}Hover 0
    ShowWindow $bwB${slot}Hwnd 5
  ${endif}
!macroend

!macro bwEnter slot
  ${if} $bwHover == ${slot}
    ShowWindow $bwB${slot}Hwnd 0
    ShowWindow $bwB${slot}Hover 5
  ${endif}
!macroend

# 进度平滑走，安装收尾前最多显示 95%
!macro bwProgress
  ${if} $bwSmooth < 95
    IntOp $bwSmooth $bwSmooth + 1
  ${endif}
  StrCpy $2 $bwSmooth
  ${if} $bwNativeBar != 0
    SendMessage $bwNativeBar ${PBM_GETPOS} 0 0 $3
    ${if} $3 < $2
      StrCpy $2 $3
    ${endif}
  ${endif}
  ${if} $bwInstalled == "1"
    StrCpy $2 100
  ${endif}
  SendMessage $bwBar ${PBM_SETPOS} $2 0
  SendMessage $bwPct ${WM_SETTEXT} 0 "STR:$2%"
!macroend

!macro bwCheck idx y text
  !insertmacro bwBmpCtl $bwChk${idx} ${BW_X} ${y} 16 16
  ${NSD_OnClick} $bwChk${idx} bwChkClick${idx}
  !insertmacro bwLabel $0 428 ${y} 240 20 "${text}" $bwFontSub ${BW_SUB}
  ${NSD_OnClick} $0 bwChkClick${idx}
!macroend

# 只读的地址框：底图、上面一行小标题、下面一行路径
!macro bwWhere boxY labelY pathY
  !insertmacro bwBmp $bwWhereBmp ${BW_X} ${boxY} ${BW_WID} 64 where
  !insertmacro bwLabel $bwWhereLbl 417 ${labelY} 300 18 "安装地址" $bwFontEyebrow ${BW_MUTE}
  nsDialogs::CreateControl EDIT 0x54000000|0x0800|0x0004 0 417 ${pathY} 309 36 "$INSTDIR"
  Pop $bwPath
  !insertmacro bwTop $bwPath
  SendMessage $bwPath ${WM_SETFONT} $bwFontSmall 1
  SetCtlColors $bwPath ${BW_SUB} ${BW_FIELD}
!macroend

!macro bwHead page winTitle
  StrCpy $bwPage ${page}
  Call ${BW_PRE}bwBegin
  ${if} $bwBroken == 0
    SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${winTitle}"
    !insertmacro bwLabel $0 ${BW_X} 14 ${BW_WID} 18 "BWIKI 编辑器" $bwFontEyebrow ${BW_GOLD}
  ${endif}
!macroend

# ===== 安装器和卸载器共用的函数；BW_PRE 在安装器里是空的，在卸载器里是 un. =====
!macro bwShared

  # 图片和字体准备好，每个页面开头都调一次；第一次调的时候才会去解图片
  Function ${BW_PRE}bwInit
    InitPluginsDir
    ${if} $bwFontTitle == ""
      # 画面素材单独放，后面安装框架重建自己的工作区也不会碰到它们
      StrCpy $bwAssets $PLUGINSDIR
      File /oname=$bwAssets\bw-blank.ico "${BW_ASSETS}\blank.ico"
      !insertmacro bwFile bg
      !insertmacro bwFile field
      !insertmacro bwFile where
      !insertmacro bwFile chk-on
      !insertmacro bwFile chk-off
      !insertmacro bwFile done
      !insertmacro bwFile busy
      !insertmacro bwFile progress-card
      !insertmacro bwFile btn-browse-n
      !insertmacro bwFile btn-browse-h
      !insertmacro bwFile btn-cancel-n
      !insertmacro bwFile btn-cancel-h
      !insertmacro bwFile btn-install-n
      !insertmacro bwFile btn-install-h
      !insertmacro bwFile btn-finish-n
      !insertmacro bwFile btn-finish-h
      !insertmacro bwFile btn-ok-n
      !insertmacro bwFile btn-ok-h
      !insertmacro bwFile btn-launch-n
      !insertmacro bwFile btn-launch-h
      !insertmacro bwFile btn-uninstall-n
      !insertmacro bwFile btn-uninstall-h
      !insertmacro bwFont $bwFontTitle 28 600
      !insertmacro bwFont $bwFontEyebrow 12 400
      !insertmacro bwFont $bwFontSub 14 400
      !insertmacro bwFont $bwFontSmall 13 400
      !insertmacro bwFont $bwFontPct 32 600
    ${endif}
  FunctionEnd

  # 窗口固定成我们要的大小并居中，标题栏调暗，自带的按钮和左下角小字都藏起来
  Function ${BW_PRE}bwFrame
    # 读取系统边框和标题栏尺寸
    System::Call "user32::GetSystemMetrics(i 7) i.r0"
    IntOp $3 $0 * 2
    System::Call "user32::GetSystemMetrics(i 31) i.r0"
    IntOp $4 $0 + 3
    System::Call "user32::GetSystemMetrics(i 0) i.r1"
    System::Call "user32::GetSystemMetrics(i 1) i.r2"
    # 底下给任务栏留出一截
    IntOp $2 $2 - 48
    IntOp $1 $1 - ${BW_W}
    IntOp $1 $1 - $3
    IntOp $1 $1 / 2
    IntOp $2 $2 - ${BW_H}
    IntOp $2 $2 - $4
    IntOp $2 $2 / 2
    IntOp $5 ${BW_W} + $3
    IntOp $6 ${BW_H} + $4
    System::Call "user32::SetWindowPos(i $HWNDPARENT, i 0, i $1, i $2, i $5, i $6, i 0x0014) i.r0"
    # 内容区左上角在屏幕上的位置，悬停判断要用
    IntOp $bwSX $3 / 2
    IntOp $bwSX $bwSX + $1
    IntOp $bwSY $2 + $4
    # 窗口不让拖动：悬停用的是上面这个固定位置，窗口一动就对不上了
    System::Call "user32::GetSystemMenu(i $HWNDPARENT, i 0) i.r0"
    System::Call "user32::EnableMenuItem(i $0, i 0xF010, i 3) i.r9"
    System::Call 'dwmapi::DwmSetWindowAttribute(i $HWNDPARENT, i 20, *i 1, i 4) i.r0'
    System::Call 'dwmapi::DwmSetWindowAttribute(i $HWNDPARENT, i 19, *i 1, i 4) i.r0'
    # 标题栏左上角那个黄色小图标不要：换成一张全透明的
    System::Call 'user32::LoadImage(p 0, t "$bwAssets\bw-blank.ico", i 1, i 16, i 16, i 0x0010) p.r0'
    SendMessage $HWNDPARENT 0x0080 0 $0
    System::Call 'user32::LoadImage(p 0, t "$bwAssets\bw-blank.ico", i 1, i 32, i 32, i 0x0010) p.r0'
    SendMessage $HWNDPARENT 0x0080 1 $0
    # 藏掉模板控件，避免盖住自己的画面
    !insertmacro bwHide 1
    !insertmacro bwHide 2
    !insertmacro bwHide 3
    !insertmacro bwHide 1018
    !insertmacro bwHide 1028
    !insertmacro bwHide 1034
    !insertmacro bwHide 1035
    !insertmacro bwHide 1036
    !insertmacro bwHide 1037
    !insertmacro bwHide 1038
    !insertmacro bwHide 1039
    !insertmacro bwHide 1044
    !insertmacro bwHide 1045
    !insertmacro bwHide 1256
  FunctionEnd

  # 每个页面先铺背景
  Function ${BW_PRE}bwBegin
    Call ${BW_PRE}bwInit
    StrCpy $bwBroken 0
    StrCpy $bwHover 0
    System::Call 'user32::FindWindowEx(p $HWNDPARENT, p 0, t "#32770", p 0) p.r0'
    StrCpy $bwInner $0
    GetDlgItem $bwOK $HWNDPARENT 1
    LockWindow on
    Call ${BW_PRE}bwFrame
    nsDialogs::Create 1018
    Pop $bwDialog
    ${if} $bwDialog == 0
    ${orif} $bwDialog == "error"
      StrCpy $bwBroken 1
      LockWindow off
      Return
    ${endif}
    System::Call "user32::SetWindowPos(i $bwDialog, i 0, i 0, i 0, i ${BW_W}, i ${BW_H}, i 0x0010) i.r0"
    !insertmacro bwBmp $0 0 0 ${BW_W} ${BW_H} bg
    !insertmacro bwClear 1
    !insertmacro bwClear 2
    !insertmacro bwClear 3
  FunctionEnd

  Function ${BW_PRE}bwShow
    ${NSD_CreateTimer} ${BW_PRE}bwTick 60
    LockWindow off
    nsDialogs::Show
  FunctionEnd

  Function ${BW_PRE}bwTick
    # 保存寄存器，避免影响正在解包的安装模板
    Push $0
    Push $1
    Push $2
    Push $3
    Push $4
    Push $5
    Push $6
    !ifndef BUILD_UNINSTALLER
      ${if} $bwPage == 2
        # 解包期间只搬进度，不做悬停判断，也不再调用系统插件
        ShowWindow $bwInner 0
        !insertmacro bwProgress
        Pop $6
        Pop $5
        Pop $4
        Pop $3
        Pop $2
        Pop $1
        Pop $0
        Return
      ${endif}
    !endif
    # 把鼠标位置换算到内容区，再判断悬停按钮
    System::Call "user32::GetForegroundWindow() p.r0"
    StrCpy $3 0
    ${if} $0 == $HWNDPARENT
      System::Call "user32::GetMessagePos() i.r0"
      IntOp $1 $0 & 0xFFFF
      IntOp $2 $0 >> 16
      ${if} $1 >= 32768
        IntOp $1 $1 - 65536
      ${endif}
      ${if} $2 >= 32768
        IntOp $2 $2 - 65536
      ${endif}
      IntOp $1 $1 - $bwSX
      IntOp $2 $2 - $bwSY
      !insertmacro bwOver 1
      !insertmacro bwOver 2
      !insertmacro bwOver 3
    ${endif}
    ${if} $3 != $bwHover
      StrCpy $4 $bwHover
      StrCpy $bwHover $3
      !insertmacro bwLeave 1
      !insertmacro bwLeave 2
      !insertmacro bwLeave 3
      !insertmacro bwEnter 1
      !insertmacro bwEnter 2
      !insertmacro bwEnter 3
    ${endif}
    Pop $6
    Pop $5
    Pop $4
    Pop $3
    Pop $2
    Pop $1
    Pop $0
  FunctionEnd

  Function ${BW_PRE}bwClick2
    Pop $9
    ${if} $bwPage == 1
    ${orif} $bwPage == 11
      SendMessage $HWNDPARENT ${WM_COMMAND} 2 0
    ${elseif} $bwState == 1
      StrCpy $bwLaunch "0"
      Call ${BW_PRE}bwGoNext
    ${endif}
  FunctionEnd

  Function ${BW_PRE}bwClick3
    Pop $9
    ${if} $bwPage == 1
    ${orif} $bwPage == 11
      !ifndef BUILD_UNINSTALLER
        # 先确认地址能用，不合格就停在这一页
        Call bwUseDir
        ${If} $0 != "1"
          Return
        ${EndIf}
        # 自定地址在点「安装」时就写回去，不依赖页面离开回调
        StrCpy $INSTDIR $bwDir
        # 安装段会重新初始化插件目录，先给它备好一个独立工作区和要用的插件
        CreateDirectory "$bwAssets-work"
        CopyFiles "$bwAssets\System.dll" "$bwAssets-work\System.dll"
        CopyFiles "$bwAssets\nsDialogs.dll" "$bwAssets-work\nsDialogs.dll"
        UnsafeStrCpy $PLUGINSDIR "$bwAssets-work"
      !endif
      SetAutoClose true
      !ifdef BUILD_UNINSTALLER
        # 卸载很快，中间那页旧进度画面直接不露面，结束后显示自己的完成页
        ShowWindow $HWNDPARENT 0
      !endif
      EnableWindow $bwOK 1
      SendMessage $HWNDPARENT ${WM_COMMAND} 1 0
    ${else}
      ${if} $bwState == 1
        StrCpy $bwLaunch "1"
      ${else}
        StrCpy $bwLaunch "0"
      ${endif}
      Call ${BW_PRE}bwGoNext
    ${endif}
  FunctionEnd

  Function ${BW_PRE}bwGoNext
    EnableWindow $bwOK 1
    SendMessage $HWNDPARENT ${WM_COMMAND} 1 0
  FunctionEnd

!macroend

# ===== 安装进度页 =====
!macro bwProgressPage page busyTitle winTitle
  Function ${BW_PRE}bwProgressShow
    # 「给谁装」那一页会把安装地址重置成默认值，用户选的盘在这里兜回来
    !ifndef BUILD_UNINSTALLER
      ${if} $bwDir != ""
        StrCpy $INSTDIR $bwDir
      ${endif}
    !endif
    Call ${BW_PRE}bwProgressBegin
    StrCpy $bwSmooth 0
    StrCpy $bwState 0
    StrCpy $bwLaunch "0"
    !insertmacro bwHead ${page} "${winTitle}"
    StrCpy $bwNativeBar $mui.InstFilesPage.ProgressBar
    ${if} $bwBroken == 0
      !insertmacro bwBmp $bwBusyIcon ${BW_X} 40 38 38 busy
      !insertmacro bwLabel $bwBusy1 453 30 287 44 "${busyTitle}" $bwFontTitle ${BW_INK}
      !insertmacro bwLabel $bwBusy2 ${BW_X} 96 ${BW_WID} 22 "正在写入文件，请稍候。" $bwFontSub ${BW_MUTE}
      !insertmacro bwBmp $bwCard ${BW_X} 132 ${BW_WID} 136 progress-card
      !insertmacro bwLabel $bwCardTitle 423 148 180 20 "安装进度" $bwFontEyebrow ${BW_MUTE}
      !insertmacro bwLabel $bwPct 423 170 150 48 "0%" $bwFontPct ${BW_GOLD2}
      SetCtlColors $bwPct ${BW_GOLD2} ${BW_CARD}
      !insertmacro bwLabel $bwStage 585 184 135 22 "请稍候" $bwFontSub ${BW_GOLD}
      nsDialogs::CreateControl msctls_progress32 0x54000000 0 423 232 297 8 ""
      Pop $bwBar
      !insertmacro bwTop $bwBar
      System::Call 'uxtheme::SetWindowTheme(p $bwBar, w "", w "") i.r0'
      SendMessage $bwBar ${PBM_SETRANGE32} 0 100
      SendMessage $bwBar ${PBM_SETBARCOLOR} 0 ${BW_BAR_GOLD}
      SendMessage $bwBar ${PBM_SETBKCOLOR} 0 ${BW_TRACK}
      !insertmacro bwWhere 286 294 314
      EnableWindow $bwOK 0
      GetDlgItem $0 $HWNDPARENT 2
      EnableWindow $0 0
      ${NSD_CreateTimer} ${BW_PRE}bwTick 60
      LockWindow off
      System::Call 'user32::ShowWindow(p $bwDialog, i 8) i.r0'
    ${endif}
  FunctionEnd
!macroend

# ===== 安装完成和卸载完成共用的结果页 =====
!macro bwResultPage donePage winTitle
  Function ${BW_PRE}bwDonePage
    SetAutoClose false
    ShowWindow $HWNDPARENT 5
    ${NSD_KillTimer} ${BW_PRE}bwTick
    ShowWindow $bwInner 0
    !ifndef BUILD_UNINSTALLER
      # 安装进度页已经铺好了背景和边框，结果页直接复用这层，不再销毁重建
      StrCpy $bwPage ${donePage}
      SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${winTitle}"
      ShowWindow $bwBusyIcon 0
      ShowWindow $bwBusy1 0
      ShowWindow $bwBusy2 0
      ShowWindow $bwCard 0
      ShowWindow $bwCardTitle 0
      ShowWindow $bwStage 0
      ShowWindow $bwBar 0
      ShowWindow $bwPct 0
      ShowWindow $bwWhereBmp 0
      ShowWindow $bwWhereLbl 0
      ShowWindow $bwPath 0
    !else
      ${if} $bwDialog != 0
      ${andif} $bwDialog != "error"
        ShowWindow $bwDialog 0
      ${endif}
      !insertmacro bwHead ${donePage} "${winTitle}"
    !endif
    !insertmacro bwHide 1
    !insertmacro bwHide 2
    !insertmacro bwHide 3
    StrCpy $bwState 1
    ${if} $bwBroken == 0
      Call ${BW_PRE}bwDoneControls
      Call ${BW_PRE}bwDoneContent
      EnableWindow $bwOK 0
      GetDlgItem $0 $HWNDPARENT 2
      EnableWindow $0 0
      Call ${BW_PRE}bwShow
    ${endif}
  FunctionEnd

  Function ${BW_PRE}bwDonePageLeave
    Call ${BW_PRE}bwLeaveAfter
    Quit
  FunctionEnd
!macroend

# ===== 只有安装器用到的函数 =====
!macro bwInstallerOnly

  Function bwProgressBegin
    StrCpy $bwInstalled "0"
  FunctionEnd

  Function bwClick1
    Pop $9
    ${if} $bwPage == 1
      Call bwBrowse
    ${endif}
  FunctionEnd

  Function bwBrowse
    nsDialogs::SelectFolderDialog "选择安装地址" "$bwDir"
    Pop $0
    ${if} $0 != ""
    ${andif} $0 != "error"
      ${GetFileName} $0 $1
      ${if} $1 != "bwiki-editor"
        StrCpy $0 "$0\bwiki-editor"
      ${endif}
      StrLen $1 $0
      ${if} $1 > 180
        MessageBox MB_OK|MB_ICONEXCLAMATION "这个地址太长了，换一个短一点的。"
      ${else}
        StrCpy $bwDir $0
        SendMessage $bwPath ${WM_SETTEXT} 0 "STR:$bwDir"
      ${endif}
    ${endif}
  FunctionEnd

  Function bwChkClick1
    Pop $9
    ${if} $bwDesktop == "1"
      StrCpy $bwDesktop "0"
    ${else}
      StrCpy $bwDesktop "1"
    ${endif}
    Call bwPaintChk
  FunctionEnd

  Function bwChkClick2
    Pop $9
    ${if} $bwAutoStart == "1"
      StrCpy $bwAutoStart "0"
    ${else}
      StrCpy $bwAutoStart "1"
    ${endif}
    Call bwPaintChk
  FunctionEnd

  Function bwPaintChk
    ${if} $bwDesktop == "1"
      ${NSD_SetBitmap} $bwChk1 $bwAssets\bw-chk-on.bmp $9
    ${else}
      ${NSD_SetBitmap} $bwChk1 $bwAssets\bw-chk-off.bmp $9
    ${endif}
    ${if} $bwAutoStart == "1"
      ${NSD_SetBitmap} $bwChk2 $bwAssets\bw-chk-on.bmp $9
    ${else}
      ${NSD_SetBitmap} $bwChk2 $bwAssets\bw-chk-off.bmp $9
    ${endif}
  FunctionEnd

  # 把框里的地址收拾干净：去掉两头的空格引号、去掉末尾多余的反斜杠，
  # 再检查是不是「盘符:\...」的样子、长度够不够、这个位置能不能写进去
  Function bwUseDir
    Push $R1
    Push $R2
    Push $R3
    ${NSD_GetText} $bwPath $R0
    # 两头去空白和引号
    StrCpy $R2 0
    ${Do}
      StrCpy $R1 $R0 1
      ${If} $R1 == " "
      ${OrIf} $R1 == "$\t"
      ${OrIf} $R1 == "$\r"
      ${OrIf} $R1 == "$\n"
      ${OrIf} $R1 == "$\""
        StrCpy $R0 $R0 "" 1
      ${Else}
        ${ExitDo}
      ${EndIf}
      IntOp $R2 $R2 + 1
    ${LoopUntil} $R2 > 20
    StrCpy $R2 0
    ${Do}
      StrCpy $R1 $R0 1 -1
      ${If} $R1 == " "
      ${OrIf} $R1 == "$\t"
      ${OrIf} $R1 == "$\r"
      ${OrIf} $R1 == "$\n"
      ${OrIf} $R1 == "$\""
        StrCpy $R0 $R0 -1
      ${Else}
        ${ExitDo}
      ${EndIf}
      IntOp $R2 $R2 + 1
    ${LoopUntil} $R2 > 20
    # 末尾多出来的反斜杠去掉，盘符根（D:\）留着
    ${Do}
      StrLen $R3 $R0
      ${If} $R3 <= 3
        ${ExitDo}
      ${EndIf}
      StrCpy $R1 $R0 1 -1
      ${If} $R1 != "\"
        ${ExitDo}
      ${EndIf}
      StrCpy $R0 $R0 -1
    ${LoopUntil} $R3 == 0
    StrLen $R2 $R0
    StrCpy $R3 $R0 1 1
    ${If} $R2 < 3
    ${OrIf} $R3 != ":"
      MessageBox MB_OK|MB_ICONEXCLAMATION "这个地址不对，要写成 D:\bwiki-editor 这样的样子。"
      StrCpy $0 0
      Goto bwUseDirDone
    ${EndIf}
    ${If} $R2 > 180
      MessageBox MB_OK|MB_ICONEXCLAMATION "这个地址太长了，换一个短一点的。"
      StrCpy $0 0
      Goto bwUseDirDone
    ${EndIf}
    # 先建出来，再试着往里写个临时文件，写不进去就说明这个位置用不了
    CreateDirectory "$R0"
    ClearErrors
    FileOpen $R1 "$R0\.bw-write-test" w
    ${If} ${Errors}
      MessageBox MB_OK|MB_ICONEXCLAMATION "这个位置写不进去，可能没权限，换一个地方吧。"
      StrCpy $0 0
      Goto bwUseDirDone
    ${EndIf}
    FileClose $R1
    Delete "$R0\.bw-write-test"
    StrCpy $bwDir "$R0"
    SendMessage $bwPath ${WM_SETTEXT} 0 "STR:$bwDir"
    StrCpy $0 1
    bwUseDirDone:
    Pop $R3
    Pop $R2
    Pop $R1
  FunctionEnd

  Function bwDirPage
    StrCpy $bwDir $INSTDIR
    ${if} $bwDesktop == ""
      StrCpy $bwDesktop "1"
    ${endif}
    ${if} $bwAutoStart == ""
      StrCpy $bwAutoStart "0"
    ${endif}
    !insertmacro bwHead 1 "BWiki 编辑器 安装"
    ${if} $bwBroken == 0
      !insertmacro bwLabel $0 ${BW_X} 30 ${BW_WID} 44 "选择安装地址" $bwFontTitle ${BW_INK}
      !insertmacro bwLabel $0 ${BW_X} 84 ${BW_WID} 22 "地址可以直接改，也可以点「浏览」挑文件夹。" $bwFontSub ${BW_MUTE}
      !insertmacro bwBmp $0 ${BW_X} 118 ${BW_WID} 52 field
      nsDialogs::CreateControl EDIT 0x54000000|0x0080 0 417 124 246 40 "$bwDir"
      Pop $bwPath
      !insertmacro bwTop $bwPath
      SendMessage $bwPath ${WM_SETFONT} $bwFontSmall 1
      SetCtlColors $bwPath ${BW_SUB} ${BW_FIELD}
      !insertmacro bwButton 1 browse 668 129 64 36
      !insertmacro bwCheck 1 188 "新建桌面快捷方式"
      !insertmacro bwCheck 2 214 "开机自动启动"
      Call bwPaintChk
      !insertmacro bwButton 2 cancel 520 ${BW_BTN_Y} 104 46
      !insertmacro bwButton 3 install 636 ${BW_BTN_Y} 104 46
      # 回车不直接开始安装，只能点「安装」
      EnableWindow $bwOK 0
      Call bwShow
    ${endif}
  FunctionEnd

  Function bwDirPageLeave
    ${if} $bwBroken == 0
      Call bwUseDir
      ${If} $0 != "1"
        # 地址不合格就停在当前页，让用户改完再走
        Abort
      ${EndIf}
      ${NSD_KillTimer} bwTick
      StrCpy $INSTDIR $bwDir
    ${endif}
  FunctionEnd

  Function bwDoneControls
    !insertmacro bwBmp $bwDoneIcon ${BW_X} 40 34 34 done
    !insertmacro bwLabel $bwDoneTitle 449 30 ${BW_WID} 44 "安装完成" $bwFontTitle ${BW_INK}
    !insertmacro bwLabel $bwDoneSub ${BW_X} 96 ${BW_WID} 22 "已经装好，可以直接用了。" $bwFontSub ${BW_MUTE}
    !insertmacro bwWhere 100 108 128
    ShowWindow $bwDoneIcon 0
    ShowWindow $bwDoneTitle 0
    ShowWindow $bwDoneSub 0
    ShowWindow $bwWhereBmp 0
    ShowWindow $bwWhereLbl 0
    ShowWindow $bwPath 0
  FunctionEnd

  Function bwDoneContent
    ${if} $bwInstalled == "1"
      ShowWindow $bwDoneIcon 5
      ShowWindow $bwDoneTitle 5
      ShowWindow $bwDoneSub 5
      ShowWindow $bwWhereBmp 5
      ShowWindow $bwWhereLbl 5
      ShowWindow $bwPath 5
      !insertmacro bwButton 2 finish 520 ${BW_BTN_Y} 104 46
      !insertmacro bwButton 3 launch 636 ${BW_BTN_Y} 104 46
    ${else}
      StrCpy $bwState 2
      SendMessage $bwDoneTitle ${WM_SETTEXT} 0 "STR:安装没有完成"
      SendMessage $bwDoneSub ${WM_SETTEXT} 0 "STR:安装中途停下了，没有装完。"
      System::Call "user32::SetWindowPos(i $bwDoneTitle, i 0, i ${BW_X}, i 30, i 0, i 0, i 0x0015) i.r0"
      ShowWindow $bwDoneTitle 5
      ShowWindow $bwDoneSub 5
      !insertmacro bwButton 3 ok 636 ${BW_BTN_Y} 104 46
    ${endif}
  FunctionEnd

  # 「立即启动」：先让软件起来，再关掉安装器
  Function bwLeaveAfter
    ${if} $bwLaunch == "1"
      HideWindow
      ${StdUtils.ExecShellAsUser} $0 "$appExe" "open" ""
    ${endif}
  FunctionEnd

!macroend

# ===== 只有卸载器用到的函数 =====
!macro bwUninstallerOnly

  Function un.bwLeaveAfter
  FunctionEnd

  Function un.bwUnPage
    !insertmacro bwHead 11 "BWiki 编辑器 卸载"
    ${if} $bwBroken == 0
      !insertmacro bwLabel $0 ${BW_X} 30 ${BW_WID} 44 "卸载 BWiki 编辑器" $bwFontTitle ${BW_INK}
      !insertmacro bwLabel $0 ${BW_X} 84 ${BW_WID} 22 "软件和快捷方式会从这台电脑上移除，" $bwFontSub ${BW_MUTE}
      !insertmacro bwLabel $0 ${BW_X} 106 ${BW_WID} 22 "个人设置和登录信息会留着。" $bwFontSub ${BW_MUTE}
      !insertmacro bwWhere 146 154 174
      !insertmacro bwButton 2 cancel 520 ${BW_BTN_Y} 104 46
      !insertmacro bwButton 3 uninstall 636 ${BW_BTN_Y} 104 46
      # 回车不直接开始卸载，只能点「卸载」
      EnableWindow $bwOK 0
      Call un.bwShow
    ${endif}
  FunctionEnd

  Function un.bwUnPageLeave
    ${if} $bwBroken == 0
      ${NSD_KillTimer} un.bwTick
    ${endif}
  FunctionEnd

  Function un.bwDoneControls
    !insertmacro bwBmp $bwDoneIcon ${BW_X} 40 34 34 done
    !insertmacro bwLabel $bwDoneTitle 449 30 ${BW_WID} 44 "卸载完成" $bwFontTitle ${BW_INK}
    !insertmacro bwLabel $bwDoneSub ${BW_X} 96 ${BW_WID} 22 "BWiki 编辑器已经从这台电脑上移除。" $bwFontSub ${BW_MUTE}
    ShowWindow $bwDoneIcon 0
    ShowWindow $bwDoneTitle 0
    ShowWindow $bwDoneSub 0
  FunctionEnd

  Function un.bwDoneContent
    ${if} $bwStarted == "1"
      ShowWindow $bwDoneIcon 5
      ShowWindow $bwDoneTitle 5
      ShowWindow $bwDoneSub 5
    ${else}
      StrCpy $bwState 2
      SendMessage $bwDoneTitle ${WM_SETTEXT} 0 "STR:卸载没有完成"
      SendMessage $bwDoneSub ${WM_SETTEXT} 0 "STR:卸载中途停下了，软件还在电脑上。"
      System::Call "user32::SetWindowPos(i $bwDoneTitle, i 0, i ${BW_X}, i 30, i 0, i 0, i 0x0015) i.r0"
      ShowWindow $bwDoneTitle 5
      ShowWindow $bwDoneSub 5
    ${endif}
    !insertmacro bwButton 3 ok 636 ${BW_BTN_Y} 104 46
  FunctionEnd

!macroend

!macro customHeader
  !ifdef BUILD_UNINSTALLER
    !define BW_PRE un.
    !insertmacro bwShared
    !insertmacro bwResultPage 13 "BWiki 编辑器 卸载"
    !insertmacro bwUninstallerOnly
  !else
    !define BW_PRE
    !insertmacro bwShared
    !insertmacro bwProgressPage 2 "正在安装…" "BWiki 编辑器 安装"
    !insertmacro bwResultPage 3 "BWiki 编辑器 安装"
    !insertmacro bwInstallerOnly
  !endif
  !undef BW_PRE
!macroend
