param([ValidateSet('web-desktop','web-mobile','wechatgame')][string]$Platform='web-mobile',[string]$TapAppId='',[ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]*$')][string]$OutputName='',[string]$EditorUserData='',[ValidateSet('test')][string]$Profile='test',[switch]$ResourceBundles)
$ErrorActionPreference='Stop'
$Profile=$Profile.ToLowerInvariant()
& node (Join-Path $PSScriptRoot 'tools/game-data/generate.cjs') --check
if($LASTEXITCODE -ne 0){throw 'Game data verification failed.'}
$project=$PSScriptRoot
if($ResourceBundles -and $Platform -ne 'web-mobile'){throw 'ResourceBundles is the Web-mobile resource-graph validation mode.'}
if([string]::IsNullOrWhiteSpace($OutputName)){$OutputName=$Platform}
$editor='C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe'
if(!(Test-Path -LiteralPath $editor)){throw 'Cocos Creator 3.8.8 is not installed at the configured path.'}
if($Platform -eq 'wechatgame'){
 Write-Host 'Legacy TapTap export via Cocos wechatgame. For a native WeChat project, run npm run pack:wechat.'
 & (Join-Path $project 'Build-TapTap.ps1') -Profile $Profile -TapAppId $TapAppId -OutputName $OutputName -EditorUserData $EditorUserData
 if($LASTEXITCODE -ne 0){throw 'TapTap release build failed.'}
 return
}
$buildLockDirectory=Join-Path $project 'temp'
New-Item -ItemType Directory -Force -Path $buildLockDirectory | Out-Null
$localBuildLockPath=Join-Path $buildLockDirectory 'taptap-build.lock'
if(Test-Path -LiteralPath $localBuildLockPath){
 $lockOwnerText=[System.IO.File]::ReadAllText($localBuildLockPath)
 $lockOwnerId=0
 if(![int]::TryParse($lockOwnerText,[ref]$lockOwnerId) -or $lockOwnerId -le 0){throw ('Inspect the existing build lock: '+$localBuildLockPath)}
 if(Get-Process -Id $lockOwnerId -ErrorAction SilentlyContinue){throw 'Another Creator build is using this project; wait for it to finish.'}
 Remove-Item -LiteralPath $localBuildLockPath
}
try{$localBuildLock=[System.IO.File]::Open($localBuildLockPath,[System.IO.FileMode]::CreateNew,[System.IO.FileAccess]::ReadWrite,[System.IO.FileShare]::Read)}catch{throw 'Another Creator build is using this project; wait for it to finish.'}
$lockOwnerBytes=[System.Text.Encoding]::ASCII.GetBytes([string]$PID)
$localBuildLock.Write($lockOwnerBytes,0,$lockOwnerBytes.Length)
$localBuildLock.Flush()
try{
$releaseJson=& node (Join-Path $project 'tools/taptap/config.cjs') --prepare --json --mode preview --profile $Profile
if($LASTEXITCODE -ne 0){throw 'Game release configuration validation failed.'}
$release=$releaseJson|ConvertFrom-Json
$temp=Join-Path $project 'temp'
New-Item -ItemType Directory -Force -Path $temp | Out-Null
& node (Join-Path $project 'tools/prepare-navigation-wasm.cjs') --prepare
if($LASTEXITCODE -ne 0){throw 'Navigation WASM source verification failed.'}
$config=@{platform=$Platform;name=$release.projectName;outputName=$OutputName;buildPath='project://build';debug=$false;useSplashScreen=$false;startScene='e0158e35-9bac-42ca-a8e1-16cdd7e71953';scenes=@(@{url='db://assets/FirstChapter.scene';uuid='e0158e35-9bac-42ca-a8e1-16cdd7e71953'});md5Cache=$true;mainBundleCompressionType='merge_dep';packages=@{}}
# Creator empties its output before exporting. Keep serving the last complete
# preview while the next one is built, checked and patched under the build lock.
$live=Join-Path $project ('build/'+$OutputName)
$output=$live
$stagePreview=!$ResourceBundles -and $OutputName -cin @('concept-2d')
if($stagePreview){
 $config.buildPath='project://build/.web-preview-next'
 $output=Join-Path $project ('build/.web-preview-next/'+$OutputName)
 $previous=Join-Path $temp ('web-preview-previous/'+$OutputName)
 foreach($dir in @('build','temp','build/.web-preview-next','temp/web-preview-previous',$live,$output,$previous)){
  $path=[IO.Path]::GetFullPath($dir,$project)
  if(!$path.StartsWith($project+[IO.Path]::DirectorySeparatorChar) -or ((Test-Path -LiteralPath $path) -and (Get-Item -LiteralPath $path -Force).LinkType)){
   throw "Unexpected preview path: $path"
  }
 }
}
$configPath=Join-Path $temp ('build-'+$OutputName+'.json')
if($ResourceBundles){
 & python (Join-Path $project 'tools/taptap/prepare.py') --platform web-mobile --output-name $OutputName --mode preview --profile $Profile
 if($LASTEXITCODE -ne 0){throw 'Web resource bundle configuration failed.'}
 $config=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json -AsHashtable
}
$config | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $configPath -Encoding utf8
# A restored library can leave release.json describing different mesh bytes.
& python (Join-Path $project 'tools/refresh-morph-build-cache.py') --project $project
if($LASTEXITCODE -ne 0){throw 'Mesh cache validation failed; rebuild stopped before packaging inconsistent geometry.'}
$arguments=@('--project',('"'+$project.Replace('\','/')+'"'),'--build',('"configPath='+$configPath.Replace('\','/')+'"'))
if($EditorUserData){
 $profilePath=[System.IO.Path]::GetFullPath($EditorUserData).Replace('\','/')
 $profileArgument=if($profilePath -match '\s'){'--user-data-dir="'+$profilePath+'"'}else{'--user-data-dir='+$profilePath}
 $arguments=@($profileArgument)+$arguments
}
$buildLog=Join-Path $temp ('build-'+$OutputName+'-out.log')
$buildErrorLog=Join-Path $temp ('build-'+$OutputName+'-err.log')
# Creator can exit 0 during engine startup failure while an old HTML remains.
# Require this invocation's build completion before advertising its output.
$completionPattern='build Task \('+[regex]::Escape($OutputName)+'\) Finished'
for($attempt=1;$attempt -le 2;$attempt++){
 $run=Start-Process -FilePath $editor -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput $buildLog -RedirectStandardError $buildErrorLog
 Write-Output ('Cocos build PID '+$run.Id+'. Logs: '+$temp)
 $run.WaitForExit()
 $completed=($run.ExitCode -eq 36 -or $run.ExitCode -eq 0) -and (Select-String -LiteralPath $buildLog -Pattern $completionPattern -Quiet)
 if($completed){break}
 $retryable=@(Select-String -LiteralPath @($buildLog,$buildErrorLog) -Pattern 'UNKNOWN: unknown error, open.*[\\/]settings[\\/]v2[\\/]packages[\\/]engine\.json').Count -gt 0
 if($attempt -eq 1 -and $retryable){
  $suffix='.attempt1-'+(Get-Date -Format 'yyyyMMddTHHmmssfff')
  Copy-Item -LiteralPath $buildLog -Destination ($buildLog+$suffix)
  Copy-Item -LiteralPath $buildErrorLog -Destination ($buildErrorLog+$suffix)
  Write-Warning 'Creator could not open engine settings during startup; retrying once without preparing the project again.'
  Start-Sleep -Seconds 1
  continue
 }
 throw ('Cocos exited before completing '+$OutputName+' (exit '+$run.ExitCode+'). Inspect '+$buildLog)
}
& node (Join-Path $project 'tools/render-policy.cjs') --build $output
if($LASTEXITCODE -ne 0){throw 'Generated rendering configuration violated the performance policy.'}
& node (Join-Path $project 'tools/build-profile.cjs') --verify-build $output --profile $Profile
if($LASTEXITCODE -ne 0){throw 'Exported Web gameplay profile does not match the requested profile.'}
& node (Join-Path $project 'tools/prepare-navigation-wasm.cjs') --build $output
if($LASTEXITCODE -ne 0){throw 'Navigation WASM export failed.'}
$entry=Join-Path $output 'index.html'
if($Platform -ne 'wechatgame' -and !(Test-Path -LiteralPath $entry)){throw 'Cocos exited without producing the expected HTML build.'}
if($ResourceBundles){
 # This existing HTML-only flag selects the bundle graph, never TapTap identity.
 $bundleHtml=Get-Content -LiteralPath $entry -Raw
 $bundleBoot='<script>globalThis.__SINGULARITY_BUNDLE_PREVIEW__=true;</script>'
 $bundleHtml=$bundleHtml.Replace('<head>',('<head>'+[Environment]::NewLine+'  '+$bundleBoot))
 [System.IO.File]::WriteAllText($entry,$bundleHtml,[System.Text.UTF8Encoding]::new($false))
}
if($OutputName -eq 'concept-2d' -or $OutputName.StartsWith('concept-2d-')){
 # 绘制场景默认使用3D主角；显式view/player参数仍可用于对比。
 $html=Get-Content -LiteralPath $entry -Raw
 $boot='<script>const u=new URL(location.href);let changed=false;if(!u.searchParams.has("view")){u.searchParams.set("view","2d");changed=true;}if(u.searchParams.get("view")==="2d"&&!u.searchParams.has("player")){u.searchParams.set("player","3d");changed=true;}if(changed)history.replaceState(null,"",u);</script>'
 $html=$html.Replace('<head>',('<head>'+[Environment]::NewLine+'  '+$boot))
 [System.IO.File]::WriteAllText($entry,$html,[System.Text.UTF8Encoding]::new($false))
}
& node (Join-Path $project 'tools/fix-webgl-mip.cjs') $output
if($LASTEXITCODE -ne 0){throw 'WebGL engine upload corrections failed.'}
$notices=Join-Path $project 'build-templates/web-desktop/THIRD_PARTY_NOTICES.txt'
& node (Join-Path $project 'tools/copy-branding.cjs') $output
if($LASTEXITCODE -ne 0){throw 'Web game icon export failed.'}
if($Platform -in @('web-mobile','web-desktop') -and $Profile -eq 'test'){
 & node (Join-Path $project 'tools/data-lab/build.cjs') --embed $output
 if($LASTEXITCODE -ne 0){throw 'Web data lab export failed.'}
}
if(Test-Path -LiteralPath $notices){Copy-Item -LiteralPath $notices -Destination (Join-Path $output 'THIRD_PARTY_NOTICES.txt') -Force}
if($stagePreview){
 [IO.Directory]::CreateDirectory((Split-Path -Parent $previous)) | Out-Null
 $hadLive=Test-Path -LiteralPath $live -PathType Container
 if($hadLive){
  if(Test-Path -LiteralPath $previous){Remove-Item -LiteralPath $previous -Recurse -Force}
  [IO.Directory]::Move($live,$previous)
 }
 try{[IO.Directory]::Move($output,$live)}
 catch{
  if($hadLive){[IO.Directory]::Move($previous,$live)}
  throw
 }
}
Write-Output ('Built '+$Platform+' at '+$live)
}finally{
 $localBuildLock.Dispose();Remove-Item -LiteralPath $localBuildLockPath
}
