# Install for the signed-in Windows user. No password is stored.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$node = Join-Path $HOME ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if (-not (Test-Path $node)) { $node = (Get-Command node.exe).Source }
$action = New-ScheduledTaskAction -Execute $node -Argument 'cloud/backup.mjs' -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At '03:30'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
Register-ScheduledTask -TaskName 'Food List - D1 backup' -Action $action -Trigger $trigger -Settings $settings -Description 'Food List D1 SQL backup and integrity check'
