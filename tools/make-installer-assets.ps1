# 生成安装器用的图片；改完样式重跑这个脚本。
param([string]$Out = (Join-Path $PSScriptRoot '..\build\installer-assets'))

Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

$src = Join-Path $PSScriptRoot '..\src\renderer\assets\wp_jingran.jpg'
New-Item -ItemType Directory -Path $Out -Force | Out-Null

$W = 780; $H = 469
$script:bg = [System.Drawing.Color]::FromArgb(11, 14, 20)
$script:gold = [System.Drawing.Color]::FromArgb(227, 192, 120)
$script:gold2 = [System.Drawing.Color]::FromArgb(245, 223, 166)

function New-Img([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear($script:bg)
  return @($bmp, $g)
}

function Save-Img($bmp, $g, [string]$name) {
  $g.Dispose()
  $bmp.Save((Join-Path $Out $name), [System.Drawing.Imaging.ImageFormat]::Bmp)
  $bmp.Dispose()
}

function Get-Pill([double]$x, [double]$y, [double]$w, [double]$h) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($x, $y, $h, $h, 90, 180)
  $p.AddArc($x + $w - $h, $y, $h, $h, 270, 180)
  $p.CloseFigure()
  return $p
}

function Get-RoundRect([double]$x, [double]$y, [double]$w, [double]$h, [double]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Get-Font([double]$px) {
  New-Object System.Drawing.Font('Microsoft YaHei UI', $px, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
}

# ===== 背景：左边立绘压暗，中间一条金线，右边纯色留给文字 =====
$bmp, $g = New-Img $W $H
$img = [System.Drawing.Image]::FromFile($src)
$art = New-Object System.Drawing.Bitmap(889, 500, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$ag = [System.Drawing.Graphics]::FromImage($art)
$ag.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$ag.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$ag.Clear($script:bg)
$scale = [Math]::Max(889 / $img.Width, 500 / $img.Height)
$dw = $img.Width * $scale; $dh = $img.Height * $scale
$ag.DrawImage($img, (889 - $dw) / 2, (500 - $dh) / 2, $dw, $dh)
$ag.Dispose()
$g.DrawImage($art, (New-Object System.Drawing.Rectangle(0, 0, 372, $H)), (New-Object System.Drawing.Rectangle(174, 30, 372, 470)), [System.Drawing.GraphicsUnit]::Pixel)
$art.Dispose(); $img.Dispose()

$shade = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point(0, 0)), (New-Object System.Drawing.Point($W, 0)), [System.Drawing.Color]::Transparent, $script:bg)
$cb = New-Object System.Drawing.Drawing2D.ColorBlend
$cb.Colors = @(
  [System.Drawing.Color]::FromArgb(0, 11, 14, 20),
  [System.Drawing.Color]::FromArgb(31, 11, 14, 20),
  [System.Drawing.Color]::FromArgb(230, 11, 14, 20),
  $script:bg,
  $script:bg
)
$cb.Positions = @(0.0, 0.26, 0.44, 0.49, 1.0)
$shade.InterpolationColors = $cb
$g.FillRectangle($shade, 0, 0, $W, $H)
$shade.Dispose()

$line = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point(0, 0)), (New-Object System.Drawing.Point(0, $H)), [System.Drawing.Color]::Transparent, [System.Drawing.Color]::Transparent)
$cb2 = New-Object System.Drawing.Drawing2D.ColorBlend
$cb2.Colors = @(
  [System.Drawing.Color]::FromArgb(0, 227, 192, 120),
  [System.Drawing.Color]::FromArgb(153, 227, 192, 120),
  [System.Drawing.Color]::FromArgb(153, 227, 192, 120),
  [System.Drawing.Color]::FromArgb(0, 227, 192, 120)
)
$cb2.Positions = @(0.0, 0.16, 0.84, 1.0)
$line.InterpolationColors = $cb2
$g.FillRectangle($line, 372, 0, 1, $H)
$line.Dispose()
Save-Img $bmp $g 'bg.bmp'

# ===== 地址框：深色底加一圈暗金边 =====
$bmp, $g = New-Img 337 52
$path = Get-RoundRect 0.5 0.5 336 51 3
$fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(22, 25, 31))
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(84, 75, 57), 1)
$g.FillPath($fill, $path)
$g.DrawPath($pen, $path)
$fill.Dispose(); $pen.Dispose(); $path.Dispose()
Save-Img $bmp $g 'field.bmp'

# ===== 只读信息块：深色底，左边一条金线 =====
$bmp, $g = New-Img 337 56
$fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(21, 24, 29))
$g.FillRectangle($fill, 0, 0, 337, 56)
$fill.Dispose()
$fill = New-Object System.Drawing.SolidBrush($script:gold)
$g.FillRectangle($fill, 0, 0, 2, 56)
$fill.Dispose()
Save-Img $bmp $g 'where.bmp'

# ===== 勾选框 =====
$bmp, $g = New-Img 16 16
# 四条边分开填，画笔在 1 像素的框上会偏半像素，边会缺
$fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(162, 138, 90))
$g.FillRectangle($fill, 0, 0, 15, 1)
$g.FillRectangle($fill, 0, 14, 15, 1)
$g.FillRectangle($fill, 0, 1, 1, 13)
$g.FillRectangle($fill, 14, 1, 1, 13)
$fill.Dispose()
Save-Img $bmp $g 'chk-off.bmp'

$bmp, $g = New-Img 16 16
$fill = New-Object System.Drawing.SolidBrush($script:gold)
$g.FillRectangle($fill, 0, 0, 15, 15)
$fill.Dispose()
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(20, 17, 10), 1.8)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLines($pen, [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(3.4, 7.6)),
  (New-Object System.Drawing.PointF(6.4, 10.6)),
  (New-Object System.Drawing.PointF(11.6, 4.4))
))
$pen.Dispose()
Save-Img $bmp $g 'chk-on.bmp'

# ===== 完成图标：金圈里一个勾 =====
$bmp, $g = New-Img 34 34
$pen = New-Object System.Drawing.Pen($script:gold, 1)
$g.DrawEllipse($pen, 0.5, 0.5, 33, 33)
$pen.Dispose()
$pen = New-Object System.Drawing.Pen($script:gold2, 2)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLines($pen, [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(10, 17.5)),
  (New-Object System.Drawing.PointF(15, 22.5)),
  (New-Object System.Drawing.PointF(24, 12))
))
$pen.Dispose()
Save-Img $bmp $g 'done.bmp'

# 安装中的图标和进度卡片
$bmp, $g = New-Img 38 38
$pen = New-Object System.Drawing.Pen($script:gold, 1.2)
$g.DrawEllipse($pen, 0.7, 0.7, 36.6, 36.6)
$pen.Dispose()
$pen = New-Object System.Drawing.Pen($script:gold2, 2)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawLines($pen, [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(19, 9)),
  (New-Object System.Drawing.PointF(19, 23))
))
$g.DrawLines($pen, [System.Drawing.PointF[]]@(
  (New-Object System.Drawing.PointF(13, 17)),
  (New-Object System.Drawing.PointF(19, 23)),
  (New-Object System.Drawing.PointF(25, 17))
))
$g.DrawLine($pen, 11, 28, 27, 28)
$pen.Dispose()
Save-Img $bmp $g 'busy.bmp'

$bmp, $g = New-Img 337 136
$path = Get-RoundRect 0.5 0.5 336 135 5
$fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(18, 23, 32))
$g.FillPath($fill, $path)
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(82, 71, 50), 1)
$g.DrawPath($pen, $path)
$fill.Dispose(); $pen.Dispose(); $path.Dispose()
$fill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(35, 227, 192, 120))
$g.FillRectangle($fill, 20, 0, 297, 1)
$fill.Dispose()
Save-Img $bmp $g 'progress-card.bmp'

# ===== 按钮：跟软件里一样的小药丸；n 常态，h 悬停 =====
function New-Button([string]$text, [string]$kind, [string]$state, [int]$w, [int]$h, [int]$pad, [double]$fontPx, [string]$name) {
  $bmp, $g = New-Img $w ($h + $pad)

  if ($kind -eq 'pri') {
    switch ($state) {
      'n' { $c1 = 'FDFCF9'; $c2 = 'E7E3D7'; $bc = 'F4F3EF'; $bw = 1.5; $ring = 'C9C6BC' }
      'h' { $c1 = 'FFFFFF'; $c2 = 'F5F0E2'; $bc = 'F5DFA6'; $bw = 2.0; $ring = $null }
    }
    $tc = '191C24'
    for ($i = 5; $i -ge 1; $i--) {
      $sp = Get-Pill (-$i) ($i * 0.6 + 2) ($w + 2 * $i) ($h + 2 * $i)
      $sb = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(22, 0, 0, 0))
      $g.FillPath($sb, $sp)
      $sb.Dispose(); $sp.Dispose()
    }
  } else {
    switch ($state) {
      'n' { $c1 = '0E1118'; $c2 = '0E1118'; $bc = '6C6C6B'; $bw = 1.0; $ring = $null; $tc = 'ECE8DF' }
      'h' { $c1 = '1A1E28'; $c2 = '1A1E28'; $bc = 'E3C078'; $bw = 1.5; $ring = $null; $tc = 'F5DFA6' }
    }
  }

  $half = $bw / 2
  $pill = Get-Pill $half $half ($w - $bw) ($h - $bw)
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point(0, 0)), (New-Object System.Drawing.Point(0, $h)), [System.Drawing.ColorTranslator]::FromHtml("#$c1"), [System.Drawing.ColorTranslator]::FromHtml("#$c2"))
  $g.FillPath($grad, $pill)
  $grad.Dispose()
  $pen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#$bc"), $bw)
  $g.DrawPath($pen, $pill)
  $pen.Dispose()
  if ($ring) {
    $inner = Get-Pill ($bw + 1.5) ($bw + 1.5) ($w - 2 * $bw - 3) ($h - 2 * $bw - 3)
    $pen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml("#$ring"), 1)
    $g.DrawPath($pen, $inner)
    $pen.Dispose(); $inner.Dispose()
  }
  $pill.Dispose()

  $font = Get-Font $fontPx
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $tb = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#$tc"))
  $g.DrawString($text, $font, $tb, (New-Object System.Drawing.RectangleF(0, 0, $w, $h)), $sf)
  $tb.Dispose(); $font.Dispose(); $sf.Dispose()

  Save-Img $bmp $g "btn-$name-$state.bmp"
}

New-Button '取消' 'sec' 'n' 104 38 8 14 'cancel'
New-Button '取消' 'sec' 'h' 104 38 8 14 'cancel'
New-Button '安装' 'pri' 'n' 104 38 8 14 'install'
New-Button '安装' 'pri' 'h' 104 38 8 14 'install'
New-Button '卸载' 'pri' 'n' 104 38 8 14 'uninstall'
New-Button '卸载' 'pri' 'h' 104 38 8 14 'uninstall'
New-Button '完成' 'sec' 'n' 104 38 8 14 'finish'
New-Button '完成' 'sec' 'h' 104 38 8 14 'finish'
New-Button '完成' 'pri' 'n' 104 38 8 14 'ok'
New-Button '完成' 'pri' 'h' 104 38 8 14 'ok'
New-Button '立即启动' 'pri' 'n' 104 38 8 14 'launch'
New-Button '立即启动' 'pri' 'h' 104 38 8 14 'launch'
New-Button '浏览' 'sec' 'n' 64 30 6 12.5 'browse'
New-Button '浏览' 'sec' 'h' 64 30 6 12.5 'browse'

# ===== 标题栏用的空白图标：整个透明，左上角就什么都不画 =====
function Save-BlankIcon([string]$name) {
  $sizes = @(16, 32)
  $images = @()
  foreach ($s in $sizes) {
    $hdr = New-Object byte[] 40
    [Array]::Copy([BitConverter]::GetBytes([int]40), 0, $hdr, 0, 4)
    [Array]::Copy([BitConverter]::GetBytes([int]$s), 0, $hdr, 4, 4)
    [Array]::Copy([BitConverter]::GetBytes([int]($s * 2)), 0, $hdr, 8, 4)
    [Array]::Copy([BitConverter]::GetBytes([int16]1), 0, $hdr, 12, 2)
    [Array]::Copy([BitConverter]::GetBytes([int16]32), 0, $hdr, 14, 2)
    # 颜色层留空，遮罩层填满，图标就是全透明
    $xor = New-Object byte[] ($s * $s * 4)
    $and = New-Object byte[] ((([int][math]::Ceiling($s / 32)) * 4) * $s)
    for ($i = 0; $i -lt $and.Length; $i++) { $and[$i] = 0xFF }
    [Array]::Copy([BitConverter]::GetBytes([int]($xor.Length + $and.Length)), 0, $hdr, 20, 4)
    $images += ,([byte[]]($hdr + $xor + $and))
  }
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter($ms)
  $bw.Write([int16]0); $bw.Write([int16]1); $bw.Write([int16]$images.Count)
  $offset = 6 + 16 * $images.Count
  for ($i = 0; $i -lt $images.Count; $i++) {
    $bw.Write([byte]$sizes[$i]); $bw.Write([byte]$sizes[$i]); $bw.Write([byte]0); $bw.Write([byte]0)
    $bw.Write([int16]1); $bw.Write([int16]32)
    $bw.Write([int]$images[$i].Length); $bw.Write([int]$offset)
    $offset += $images[$i].Length
  }
  foreach ($data in $images) { $bw.Write($data, 0, $data.Length) }
  $bw.Flush()
  [System.IO.File]::WriteAllBytes((Join-Path $Out $name), $ms.ToArray())
  $bw.Dispose(); $ms.Dispose()
}
Save-BlankIcon 'blank.ico'

'图都生成好了：' + (Resolve-Path $Out)
