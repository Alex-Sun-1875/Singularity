function Get-ArtWorkPath {
    param([Parameter(Mandatory)][string]$Path)
    $archive = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../Singularity-asset-archive'))
    $work = Join-Path $archive 'work'
    $absolute = [IO.Path]::GetFullPath([IO.Path]::Combine($work, $Path))
    $prefix = $work + [IO.Path]::DirectorySeparatorChar
    if (!$absolute.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Art files must stay under $work"
    }
    for ($item = $absolute; $item; $item = [IO.Path]::GetDirectoryName($item)) {
        $entry = Get-Item -LiteralPath $item -Force -ErrorAction SilentlyContinue
        if ($entry -and ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "Linked art output path $item"
        }
        if ($item -eq $archive) { break }
    }
    return $absolute
}
