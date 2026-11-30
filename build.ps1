<#
.SYNOPSIS
    AsciiDoc Template Helper — Windows PowerShell 构建工具（双路径 PDF / LaTeX + Tauri 应用构建）

.DESCRIPTION
    本脚本同时支持：
      1. 文档直出 PDF 路径   : asciidoctor-pdf + YAML 主题 + 中文字体目录
      2. 文档转 LaTeX 路径   : AsciiDoc -> DocBook5 -> Pandoc -> .tex -> XeLaTeX 二次编译 PDF
                               （也支持 -LatexConverter asciidoctor-latex）
      3. 桌面端应用开发构建  : app-dev / app-build (Tauri + Svelte)

.EXAMPLE
    .\build.ps1 -Target check
    .\build.ps1 -Target pdf
    .\build.ps1 -Target latex
    .\build.ps1 -Target latex-pdf
    .\build.ps1 -Target all
    .\build.ps1 -Target app-dev
    .\build.ps1 -Target app-build
    .\build.ps1 -Target clean
#>

[CmdletBinding()]
param(
    [ValidateSet("pdf", "latex", "latex-pdf", "all", "check", "clean", "app-dev", "app-build")]
    [string]$Target = "pdf",

    [string]$InputFile = "templates\sample.adoc",
    [string]$ThemeFile = "templates\cjk-modern-theme.yml",
    [string]$FontsDir = "C:\Windows\Fonts;GEM_FONTS_DIR",
    [string]$OutputDir = "docs-out",
    [string]$LatexPreamble = "templates\latex-preamble.tex",

    [ValidateSet("pandoc", "asciidoctor-latex")]
    [string]$LatexConverter = "pandoc"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$BaseName = [System.IO.Path]::GetFileNameWithoutExtension($InputFile)
$DirectPdfOut = Join-Path $OutputDir "$BaseName.pdf"
$DocBookXml = Join-Path $OutputDir "$BaseName.xml"
$LatexTexOut = Join-Path $OutputDir "$BaseName.tex"
$LatexPdfOut = Join-Path $OutputDir "$BaseName-latex.pdf"

function Write-Step([string]$Msg) { Write-Host "==> $Msg" -ForegroundColor Cyan }
function Write-Ok([string]$Msg)   { Write-Host "[OK] $Msg" -ForegroundColor Green }
function Write-Warn([string]$Msg) { Write-Host "[WARN] $Msg" -ForegroundColor Yellow }

function Assert-Cmd([string]$Name, [string]$Hint) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "缺少依赖命令 '$Name'。安装指引：$Hint"
    }
}

function Ensure-OutDir {
    if (-not (Test-Path $OutputDir)) {
        New-Item -ItemType Directory -Path $OutputDir | Out-Null
    }
}

function Invoke-Check {
    Write-Step "检查 AsciiDoc 文档编译链与 Tauri 应用环境"
    $checks = @(
        @{ Name = "asciidoctor";       Hint = "gem install asciidoctor" },
        @{ Name = "asciidoctor-pdf";   Hint = "gem install asciidoctor-pdf" },
        @{ Name = "pandoc";            Hint = "winget install JohnMacFarlane.Pandoc" },
        @{ Name = "xelatex";           Hint = "安装 TeX Live 或 MiKTeX（中文推荐 XeLaTeX）" },
        @{ Name = "asciidoctor-latex"; Hint = "可选：gem install asciidoctor-latex" },
        @{ Name = "pnpm";              Hint = "npm i -g pnpm" },
        @{ Name = "cargo";             Hint = "https://rustup.rs" }
    )
    foreach ($c in $checks) {
        $found = Get-Command $c.Name -ErrorAction SilentlyContinue
        if ($found) {
            Write-Ok ("{0,-18} -> {1}" -f $c.Name, $found.Source)
        } else {
            Write-Warn ("{0,-18} -> 未安装 ({1})" -f $c.Name, $c.Hint)
        }
    }
}

function Invoke-DirectPdf {
    Assert-Cmd "asciidoctor-pdf" "gem install asciidoctor-pdf"
    if (-not (Test-Path $InputFile)) { throw "输入文档不存在: $InputFile" }
    Ensure-OutDir

    Write-Step "[路径 1] 使用 asciidoctor-pdf 直接输出 PDF -> $DirectPdfOut"
    $cmdArgs = @(
        "-a", "scripts=cjk",
        "-a", "pdf-theme=$ThemeFile",
        "-a", "pdf-fontsdir=$FontsDir",
        "-o", $DirectPdfOut,
        $InputFile
    )
    & asciidoctor-pdf @cmdArgs
    if ($LASTEXITCODE -ne 0) { throw "asciidoctor-pdf 编译失败 (ExitCode=$LASTEXITCODE)" }
    Write-Ok "直接 PDF 构建完成: $DirectPdfOut"
}

function Invoke-ToLatex {
    if (-not (Test-Path $InputFile)) { throw "输入文档不存在: $InputFile" }
    Ensure-OutDir

    if ($LatexConverter -eq "asciidoctor-latex") {
        Assert-Cmd "asciidoctor-latex" "gem install asciidoctor-latex"
        Write-Step "[路径 2a] 使用 asciidoctor-latex 转译为 LaTeX -> $LatexTexOut"
        & asciidoctor-latex -b latex -o $LatexTexOut $InputFile
        if ($LASTEXITCODE -ne 0) { throw "asciidoctor-latex 转译失败" }
    } else {
        Assert-Cmd "asciidoctor" "gem install asciidoctor"
        Assert-Cmd "pandoc" "winget install JohnMacFarlane.Pandoc"
        Write-Step "[路径 2a] AsciiDoc -> DocBook5 -> Pandoc LaTeX -> $LatexTexOut"
        & asciidoctor -b docbook5 -o $DocBookXml $InputFile
        if ($LASTEXITCODE -ne 0) { throw "asciidoctor 导出 DocBook5 失败" }

        $pandocArgs = @(
            "-f", "docbook",
            "-t", "latex",
            "--standalone",
            "--top-level-division=section",
            "--number-sections",
            "--toc",
            "-V", "documentclass=article",
            "-V", "fontsize=11pt"
        )
        if (Test-Path $LatexPreamble) {
            $pandocArgs += @("-H", $LatexPreamble)
        }
        $pandocArgs += @("-o", $LatexTexOut, $DocBookXml)

        & pandoc @pandocArgs
        if ($LASTEXITCODE -ne 0) { throw "pandoc 转换 LaTeX 失败" }
    }
    Write-Ok "LaTeX 源码生成完成: $LatexTexOut"
}

function Invoke-LatexPdf {
    Invoke-ToLatex
    Assert-Cmd "xelatex" "安装 TeX Live 或 MiKTeX"

    Write-Step "[路径 2b] 调用 XeLaTeX 二次编译生成中文 PDF -> $LatexPdfOut"
    $texLeaf = Split-Path -Leaf $LatexTexOut
    $jobName = "$BaseName-latex"

    Push-Location $OutputDir
    try {
        for ($i = 1; $i -le 2; $i++) {
            Write-Host "  -> XeLaTeX 第 $i 遍编译..." -ForegroundColor DarkGray
            & xelatex -interaction=nonstopmode -halt-on-error "-jobname=$jobName" $texLeaf | Out-Null
            if ($LASTEXITCODE -ne 0) {
                throw "XeLaTeX 第 $i 遍编译失败，请查看 $OutputDir\$jobName.log"
            }
        }
    } finally {
        Pop-Location
    }
    Write-Ok "LaTeX 路径 PDF 构建完成: $LatexPdfOut"
}

function Invoke-Clean {
    Write-Step "清理文档构建目录: $OutputDir"
    if (Test-Path $OutputDir) {
        Remove-Item -Recurse -Force $OutputDir
    }
    Write-Ok "清理完成"
}

switch ($Target) {
    "check"     { Invoke-Check }
    "pdf"       { Invoke-DirectPdf }
    "latex"     { Invoke-ToLatex }
    "latex-pdf" { Invoke-LatexPdf }
    "all"       { Invoke-DirectPdf; Invoke-LatexPdf }
    "clean"     { Invoke-Clean }
    "app-dev"   { Write-Step "启动 Tauri + Svelte 开发模式"; pnpm tauri dev }
    "app-build" { Write-Step "构建 Tauri + Svelte 生产安装包"; pnpm tauri build }
}
