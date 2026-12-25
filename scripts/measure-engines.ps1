[CmdletBinding()]
param(
    [string]$SiteRoot = (Split-Path $PSScriptRoot -Parent),
    [string]$PreviewDirectory,
    [string]$EngineSlug
)
$ErrorActionPreference = 'Stop'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_CLI_USE_MSBUILD_SERVER = '0'
$env:DOTNET_NOLOGO = '1'
$sdkVersion = (dotnet --version).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Unable to locate the .NET SDK.' }
$sdkLine = dotnet --list-sdks | Where-Object { $_.StartsWith("$sdkVersion ") } | Select-Object -First 1
if ($sdkLine -notmatch '\[(.+)\]') { throw 'Unable to locate Roslyn.' }
$roslyn = Join-Path (Join-Path $Matches[1] $sdkVersion) 'Roslyn/bincore'
if (-not ('Microsoft.CodeAnalysis.CSharp.CSharpSyntaxTree' -as [type])) { Add-Type -Path (Join-Path $roslyn 'Microsoft.CodeAnalysis.dll'), (Join-Path $roslyn 'Microsoft.CodeAnalysis.CSharp.dll') }
$utf8 = [Text.UTF8Encoding]::new($false)
$base = Split-Path $SiteRoot -Parent
$today = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow,'Tokyo Standard Time').ToString('yyyy-MM-dd')
$displayDate = ([datetime]::ParseExact($today,'yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)).ToString('yyyy年M月d日')
$codeSpace = [int][Microsoft.CodeAnalysis.CSharp.SyntaxKind]::WhitespaceTrivia
$endOfLine = [int][Microsoft.CodeAnalysis.CSharp.SyntaxKind]::EndOfLineTrivia
$comments = @('SingleLineCommentTrivia','MultiLineCommentTrivia','SingleLineDocumentationCommentTrivia','MultiLineDocumentationCommentTrivia') | ForEach-Object { [int][Microsoft.CodeAnalysis.CSharp.SyntaxKind]::$_ }

# Measurement scopes are intentionally explicit and partial. Matched declarations are named in the page.
$engines = @(
    @{ Slug='go-polypropylene'; Repo='KifuwarabeGoPolypropylene'; Project='KifuwarabeGoPolypropylene/KifuwarabeGoPolypropylene.csproj'; Scopes=@{
        '着手生成部'=@('Board.MoveSelection.cs:Generate','Board.MoveSelection.cs:GenerateCore'); '探索部'=@(); '局面評価部'=@('Board.ScoreCalculations.cs:Score','Board.ScoreCalculations.cs:ScoreTerritory'); '時間管理'=@('Board.cs:CheckGenerationDeadline'); 'エンジンオプションのパーサー'=@() } },
    @{ Slug='shogi-maple'; Repo='KifuwarabeShogiMaple'; Project='KifuwarabeShogiMaple.csproj'; Scopes=@{
        '着手生成部'=@('Position.cs:LegalMoves','Position.cs:AllLegalMoves','Position.cs:RootMoves'); '探索部'=@('Position.cs:BestMove'); '局面評価部'=@(); '時間管理'=@('Position.cs:CheckSearchTime','Program.cs:ThinkBudget'); 'エンジンオプションのパーサー'=@() } },
    @{ Slug='renju-silicone'; Repo='KifuwarabeRenjuSilicone'; Project='KifuwarabeRenjuSilicone.csproj'; Scopes=@{
        '着手生成部'=@('Program.cs:PickFallback','Program.cs:FindImmediateWin','Program.cs:FindImmediateDefense','Program.cs:FindDoubleThreat'); '探索部'=@('Program.cs:SearchContinuousFour','Program.cs:FindContinuousFourDefense'); '局面評価部'=@(); '時間管理'=@(); 'エンジンオプションのパーサー'=@('EngineFeatures.cs:Apply') } },
    @{ Slug='chess-blik'; Repo='KifuwarabeChessBlik'; Project='KifuwarabeChessBlik.csproj'; Scopes=@{
        '着手生成部'=@('Position.cs:Candidates','Position.cs:Castles','Position.cs:Legal'); '探索部'=@('Program.cs:Negamax'); '局面評価部'=@('Program.cs:Evaluate'); '時間管理'=@('Program.cs:Check'); 'エンジンオプションのパーサー'=@() } },
    @{ Slug='reversi-ebonite'; Repo='KifuwarabeReversiEbonite'; Project='KifuwarabeReversiEbonite.csproj'; AdditionalProjects=@('src/Rules/Ebonite.Rules.csproj'); Scopes=@{
        '着手生成部'=@('Position.cs:OpeningSquares','Position.cs:Flips','Position.cs:Placements','Position.cs:LegalMoves','MoveSelection.cs:Select'); '探索部'=@('CornerSafety.cs:KeepSaferMoves'); '局面評価部'=@('CornerPreference.cs:IsCorner','CornerSafety.cs:CornerMask'); '時間管理'=@(); 'エンジンオプションのパーサー'=@('Program.cs:Dimension','Program.cs:Stock') } }
)
$labels = @('着手生成部','探索部','局面評価部','時間管理','エンジンオプションのパーサー')
function Get-Measurement($source, $node, [int]$start, [int]$end) {
    $normalized = [Text.StringBuilder]::new()
    $withoutComments = [Text.StringBuilder]::new()
    $cursor = $start
    $pending = $false
    foreach ($trivia in $node.DescendantTrivia()) {
        $span = $trivia.Span
        if ($span.Start -lt $start -or $span.End -gt $end -or $span.Length -eq 0) { continue }
        $kind = $trivia.RawKind
        $isComment = $kind -in $comments
        if (!$isComment -and $kind -ne $codeSpace -and $kind -ne $endOfLine) { continue }
        if ($span.Start -gt $cursor) {
            $chunk = $source.Substring($cursor, $span.Start-$cursor)
            if ($pending -and $normalized.Length -gt 0) { [void]$normalized.Append(' ') }
            [void]$normalized.Append($chunk)
            [void]$withoutComments.Append($chunk)
        }
        $segment = $source.Substring($span.Start,$span.Length)
        if ($isComment) { [void]$withoutComments.Append([regex]::Replace($segment,'[^\r\n]',' ')) }
        else { [void]$withoutComments.Append($segment) }
        $pending = $true
        $cursor = $span.End
    }
    if ($cursor -lt $end) {
        if ($pending -and $normalized.Length -gt 0) { [void]$normalized.Append(' ') }
        $chunk = $source.Substring($cursor,$end-$cursor)
        [void]$normalized.Append($chunk)
        [void]$withoutComments.Append($chunk)
    }
    $text = $normalized.ToString().Trim()
    # Source decoded as UTF-8; each valid surrogate pair represents one Unicode code point.
    $charCount = $text.Length - [regex]::Matches($text,'[\uDC00-\uDFFF]').Count
    $lineCount = 0
    foreach ($line in [regex]::Split($withoutComments.ToString(),'\r\n|\r|\n')) { if (![string]::IsNullOrWhiteSpace($line)) { $lineCount++ } }
    @{ Characters=$charCount; Lines=$lineCount }
}
function Format-Number($n) { $n.ToString('N0',[Globalization.CultureInfo]::InvariantCulture) }
function Escape-Html($s) { [Net.WebUtility]::HtmlEncode([string]$s) }
function Row($label,$measurement,$class='') {
    $classAttr = if ($class) { " class=`"$class`"" } else { '' }
    if ($null -eq $measurement) { return "          <tr$classAttr><th scope=`"row`">$label</th><td class=`"measurement-pending`" colspan=`"2`">範囲整理中</td></tr>" }
    return "          <tr$classAttr><th scope=`"row`">$label</th><td>$(Format-Number $measurement.Characters) 文字</td><td>$(Format-Number $measurement.Lines) 行</td></tr>"
}
function Add-Count($target,$count) { $target.Characters += $count.Characters; $target.Lines += $count.Lines }
function Get-ProjectItems($project) {
    $raw = & dotnet msbuild $project '-getItem:Compile' '-getProperty:Version' '-nologo' '-nodeReuse:false' 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw "MSBuild evaluation failed: $project" }
    $start = $raw.IndexOf('{'); $end = $raw.LastIndexOf('}')
    if ($start -lt 0 -or $end -lt $start) { throw "No MSBuild JSON: $project" }
    $raw.Substring($start,$end-$start+1) | ConvertFrom-Json
}
if ($EngineSlug) {
    $engines = @($engines | Where-Object {$_.Slug -eq $EngineSlug})
    if (!$engines.Count) { throw "Unknown engine: $EngineSlug" }
}
foreach ($engine in $engines) {
    $repo = Join-Path $base $engine.Repo
    $project = Join-Path $repo $engine.Project
    $items = Get-ProjectItems $project
    $compileItems = @($items.Items.Compile)
    foreach ($additionalProject in $engine.AdditionalProjects) {
        $compileItems += @((Get-ProjectItems (Join-Path $repo $additionalProject)).Items.Compile)
    }
    $files = @($compileItems | ForEach-Object {$_.FullPath} | Where-Object {$_ -like '*.cs' -and $_ -notmatch '[\\/](obj|bin)[\\/]' -and $_ -notmatch '\.g(\.i)?\.cs$'} | Sort-Object -Unique)
    if (!$files.Count) { throw "No C# source files in $project" }
    $hashes = [Collections.Generic.List[string]]::new()
    $snapshot = [Collections.Generic.List[object]]::new()
    foreach ($file in $files) {
        if (![IO.File]::Exists($file)) { throw "Compile item is not present: $file" }
        $relative = [IO.Path]::GetRelativePath($repo,$file).Replace('\','/')
        if ($relative.StartsWith('../')) { throw "Compile item outside engine repository: $file" }
        $bytes = [IO.File]::ReadAllBytes($file)
        $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
        $hashes.Add("$relative $hash")
        $snapshot.Add([pscustomobject]@{ File=$file; Relative=$relative; Bytes=$bytes; Hash=$hash })
    }
    $fingerprintInput = 'measurement-v1'+"`n"+$items.Properties.Version+"`n"+($hashes -join "`n")+"`n"+(($labels | ForEach-Object { $_+'='+($engine.Scopes[$_] -join ',') }) -join "`n")
    $fingerprint = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($fingerprintInput))).ToLowerInvariant()
    $page = Join-Path $SiteRoot "docs/dev-journal/measurements/$($engine.Slug)/index.html"
    $existing = [IO.File]::ReadAllText($page)
    $manifestDirectory = Join-Path $SiteRoot '.deploy/measurement-snapshots'
    $manifestPath = Join-Path $manifestDirectory "$($engine.Slug).json"
    $manifest = @{ Version = $items.Properties.Version; Fingerprint = $fingerprint; Files = @($snapshot | Select-Object Relative, Hash) }
    $previous = if ([IO.File]::Exists($manifestPath)) { [IO.File]::ReadAllText($manifestPath) | ConvertFrom-Json } else { $null }
    if ([regex]::Match($existing, 'data-measurement-fingerprint="([a-f0-9]+)"').Groups[1].Value -eq $fingerprint) {
        if (!$PreviewDirectory -and (!$previous -or $previous.Fingerprint -ne $fingerprint)) { [IO.Directory]::CreateDirectory($manifestDirectory) | Out-Null; [IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 5), $utf8) }
        Write-Output "$($engine.Slug) unchanged"; continue
    }
    if ($previous) {
        $oldHashes = @{}; foreach ($oldFile in $previous.Files) { $oldHashes[$oldFile.Relative]=$oldFile.Hash }
        $changes = @($snapshot | Where-Object { $oldHashes[$_.Relative] -ne $_.Hash } | ForEach-Object {$_.Relative})
        $newPaths = @($snapshot | ForEach-Object {$_.Relative})
        $changes += @($previous.Files | Where-Object {$_.Relative -notin $newPaths} | ForEach-Object {$_.Relative+' (removed)'})
        if ($changes.Count) { Write-Output "$($engine.Slug) changed source files: $($changes -join ', ')" }
    }

    $total = @{Characters=0;Lines=0}; $tests = @{Characters=0;Lines=0}; $constants = @{Characters=0;Lines=0}
    $scopes = @{}; $matchesByScope = @{}; foreach ($label in $labels) { $scopes[$label]=@{Characters=0;Lines=0};$matchesByScope[$label]=[Collections.Generic.List[string]]::new() }
    foreach ($item in $snapshot) {
        $file=$item.File; $relative=$item.Relative; $bytes=$item.Bytes; $hash=$item.Hash
        # ReadText recognizes UTF-8 BOM and UTF-16 source encodings without treating BOM as code.
        $reader=[IO.StreamReader]::new([IO.MemoryStream]::new($bytes));try{$source=$reader.ReadToEnd()}finally{$reader.Dispose()}
        $syntax = [Microsoft.CodeAnalysis.CSharp.CSharpSyntaxTree]::ParseText($source).GetRoot()
        $measurement = Get-Measurement $source $syntax 0 $source.Length
        Add-Count $total $measurement
        $isTest = $relative -match '(^|/)(Tests|Regression|Checks)(/|$)' -or [IO.Path]::GetFileNameWithoutExtension($file) -match '(Test|Regression|Checks)$'
        if ($isTest) { Add-Count $tests $measurement }
        foreach ($node in $syntax.DescendantNodes()) {
            if ($node -is [Microsoft.CodeAnalysis.CSharp.Syntax.FieldDeclarationSyntax] -and @($node.Modifiers | Where-Object {$_.ValueText -eq 'const'}).Count) { Add-Count $constants (Get-Measurement $source $node $node.Span.Start $node.Span.End) }
            if ($isTest -or ($node -isnot [Microsoft.CodeAnalysis.CSharp.Syntax.MethodDeclarationSyntax] -and $node -isnot [Microsoft.CodeAnalysis.CSharp.Syntax.LocalFunctionStatementSyntax])) { continue }
            $key = [IO.Path]::GetFileName($file)+':'+$node.Identifier.ValueText
            foreach ($label in $labels) {
                if ($key -in $engine.Scopes[$label]) { Add-Count $scopes[$label] (Get-Measurement $source $node $node.Span.Start $node.Span.End); $matchesByScope[$label].Add($key) }
            }
        }
        if ($hash -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) { throw "Source changed during measurement: $relative" }
    }
    $body = @((Row 'ソースコード全体' $total 'measurement-total'), (Row '検証専用ファイル以外' @{Characters=$total.Characters-$tests.Characters;Lines=$total.Lines-$tests.Lines}), (Row '検証専用ファイル' $tests))
    $scopeDetails = @()
    foreach ($label in $labels) {
        if ($matchesByScope[$label].Count) {
            $body += Row "${label}（確認済み部分）" $scopes[$label]
            $names = (($matchesByScope[$label] | Sort-Object -Unique | ForEach-Object {Escape-Html $_}) -join '、')
            $scopeDetails += "<li>$(Escape-Html $label)　$names</li>"
        } else { $body += Row $label $null }
    }
    $body += Row '定数定義（const フィールド）' $constants
    $bodyText = $body -join "`n"
    $scopeText = $scopeDetails -join "`n"
    $version = Escape-Html $items.Properties.Version
    $projectScope = if ($engine.AdditionalProjects) {
        'MSBuild が列挙したエンジン本体と、同じリポジトリーの共通ルールライブラリー（Ebonite.Rules）の C# コンパイル対象の手書きソースを集計。WebAssembly の専用プロジェクトと生成コードは除外。'
    } else {
        'MSBuild が列挙したエンジン本体の C# コンパイル対象の手書きソースを集計。生成コードと参照先の別プロジェクトは除外。'
    }
    $new = @"
    <section aria-labelledby="measurement-date-$today" data-measurement-fingerprint="$fingerprint">
      <h2 id="measurement-date-$today"><time datetime="$today">$displayDate</time>の測定</h2>
      <p class="measurement-meta">開発中のローカルソース ／ プロジェクト Version $version ／ C# $($files.Count) ファイル</p>
      <table class="measurement-table">
        <thead><tr><th scope="col">測定項目</th><th scope="col">文字数</th><th scope="col">コード行数</th></tr></thead>
        <tbody>
$bodyText
        </tbody>
      </table>
      <details class="measurement-scope">
        <summary>測定の範囲と方法</summary>
        <p>$projectScope 検証専用ファイルは Tests、Regression、Checks のフォルダーまたはファイル名を基準に分類しました。ソースの途中に埋め込まれた検証コードも含まれます。</p>
        <p>Roslyn の構文解析でコメントを除き、コードの間の空白を1文字にまとめてから Unicode のコードポイントを数えます。文字列リテラルの内容は保持します。コード行数はコメントを除いた後に非空白文字が残る物理行の数です。定数は const フィールド宣言を集計します。</p>
        <p>各機能は次の確認済みのメソッド・ローカル関数の宣言を集計しました。部門全体の計測は範囲整理中で、機能別の行数や文字数の合計は全体の値とは一致しません。</p>
        <ul>$scopeText</ul>
      </details>
      <p class="measurement-note">文字数・行数は成長を眺める参考情報です。読みやすいソースコードを大切にします。</p>
    </section>
"@
    # Keep previous snapshots. Replace today's snapshot if rerun after further code changes.
    $sameDay = '(?s)    <section aria-labelledby="measurement-date-'+[regex]::Escape($today)+'" data-measurement-fingerprint="[a-f0-9]+">.*?</section>'
    if ([regex]::IsMatch($existing,$sameDay)) { $updated=[regex]::Replace($existing,$sameDay,[Text.RegularExpressions.MatchEvaluator]{ param($m) $new },1) }
    else {
        $anchor = [regex]::Match($existing,'(?s)    <section aria-labelledby="measurement-date(?:-\d{4}-\d{2}-\d{2})?"[^>]*>')
        if ($anchor.Success) { $updated=$existing.Insert($anchor.Index,$new+"`r`n") }
        elseif ($existing.Contains('    <!-- measurement-history -->')) {
            $updated=$existing.Replace('    <!-- measurement-history -->',$new)
        } else { throw "No measurement history anchor: $page" }
    }
    $updated=$updated.Replace("`r`n","`n").Replace("`n","`r`n")
    $destination = if ($PreviewDirectory) { Join-Path $PreviewDirectory "$($engine.Slug)/index.html" } else { $page }
    [IO.Directory]::CreateDirectory((Split-Path $destination -Parent)) | Out-Null
    [IO.File]::WriteAllText($destination,$updated,$utf8)
    if (!$PreviewDirectory) { [IO.Directory]::CreateDirectory($manifestDirectory) | Out-Null; [IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 5), $utf8) }
    Write-Output "$($engine.Slug) $($files.Count) files: $(Format-Number $total.Characters) chars, $(Format-Number $total.Lines) lines"
}