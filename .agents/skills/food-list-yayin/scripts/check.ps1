param([switch]$Live)
$ErrorActionPreference='Stop'
$r = .\node_modules\.bin\wrangler.cmd d1 execute yemek-listem --remote --config wrangler.live.json --json --command "SELECT count(*) recipes, sum(fav) admin_favorites, (select count(*) from stars) member_favorites, (select count(*) from members) members, sum(revision) revisions, (select count(*) from kitchen k left join authors a on k.author_id=a.id where a.id is null) missing_owners, (select count(*) from stars s where not exists(select 1 from kitchen where id=s.recipe_id) and not exists(select 1 from recipe_trash where id=s.recipe_id)) orphan_favorites FROM kitchen"
if ($LASTEXITCODE -ne 0) { throw 'D1 check failed' }
($r | ConvertFrom-Json).results
if ($Live) {
  $remote = git ls-remote origin refs/heads/main
  if (!$remote -or ($remote -split '\s+')[0] -ne (git rev-parse HEAD)) { throw 'Remote main differs' }
  $keys = .\node_modules\.bin\wrangler.cmd secret list --config wrangler.live.json --format json
  if (($keys | ConvertFrom-Json).name -notcontains 'GEMINI_API_KEY') { throw 'Missing Gemini secret' }
  node -e "const fs=require('fs'); (async()=>{for(const file of ['app.js','style.css','nutrition.js','recipe-tools.js','recipe-editor.js','food.js','account.js','index.html']){const r=await fetch('https://yemek-listem.malikcan-saglik.workers.dev/'+(file==='index.html'?'':file));if(!r.ok || await r.text()!==fs.readFileSync(file,'utf8'))throw Error(file)}})()"
  if ($LASTEXITCODE -ne 0) {throw 'Live files differ'}
  'GitHub, Gemini binding and live files OK'
}
