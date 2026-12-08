
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, unlink, rmdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [repoArg,outArg]=process.argv.slice(2)
if(!outArg) throw new Error('Usage: node verify-final-parameters.mjs <repository> <new output directory>')
const repo=resolve(repoArg), out=resolve(outArg)
const {runExperiment}=await import(pathToFileURL(join(repo,'scripts/run-simulation-experiment.js')))
const input=join(out,'synthetic-inputs')
await mkdir(out)
await mkdir(input)
const source=join(repo,'public/demo-data')
const baselineCommit='e5d6897c874d57cbf40572b1a6b4c37c1ac3d94f'
const configPath='src/modules/simulation/config/biological-parameters.json'
const sha=data=>createHash('sha256').update(data).digest('hex')
const saved={}
for(const name of ['baseline-parameters.json','synthetic-initial-plant.json','synthetic-planting-layout.json']){
  const bytes=name==='baseline-parameters.json'
    ? execFileSync('git',['show',baselineCommit+':'+configPath],{cwd:repo})
    : await readFile(join(source,name))
  await writeFile(join(input,name),bytes)
  saved[name]=sha(bytes)
}
const base=JSON.parse(await readFile(join(input,'baseline-parameters.json'),'utf8'))
const candPath=join(input,'final-parameters.json')
await writeFile(candPath, await readFile(join(repo,configPath)))
const finalConfig=JSON.parse(await readFile(candPath,'utf8'))
const seed=await readFile(join(source,'synthetic-environment-30d.csv'),'utf8')
const seedRows=seed.trimEnd().split(/\r?\n/).slice(1)
assert.equal(seedRows.length,30)
const start=Date.parse(seedRows[0].split(',')[0])
const extension=Array.from({length:45},(_,i)=>{
  const day=i+30
  const date=new Date(start+day*86_400_000).toISOString().slice(0,10)
  return [date,24+(day+1)%5,14+(day+1)%7].join(',')
})
const sourceWeather='date,mean_temp_c,dli_mol_m2_day\n'+[...seedRows,...extension].join('\n')+'\n'
const inputLines=sourceWeather.trimEnd().split(/\r?\n/).slice(1).map(line=>line.split(','))
assert.equal(inputLines.length,75)
const runs=[], daily=[], diag=[]
let baselineHash
async function main({factor,days,variant,repeat=false}) {
  const name=variant+'-'+factor+'x-'+days+'d'
  const selected=inputLines.slice(0,days)
  const values=selected.map(r=>Number(r[2])*factor)
  const content='date,mean_temp_c,dli_mol_m2_day\n'+selected.map((r,i)=>[r[0],r[1],values[i]].join(',')).join('\n')+'\n'
  const weather=join(input,name+'.csv')
  if(!repeat) {await writeFile(weather,content,{flag:'wx'}); saved[name+'.csv']=sha(content)}
  const outRun=join(out,'.transient-'+name+(repeat?'-repeat':''))
  const report=await runExperiment({environment:weather,initial:join(input,'synthetic-initial-plant.json'),
    layout:join(input,'synthetic-planting-layout.json'),parameters:variant==='final'?candPath:join(input,'baseline-parameters.json'),
    start:selected[0][0],end:selected.at(-1)[0],out:outRun,dataKind:'synthetic'})
  const file=await readFile(join(outRun,'simulation-result.json'))
  const hash=sha(file), result=JSON.parse(file)
  assert.equal(result.history.length,days+1)
  const d=report.diagnostics
  assert.ok(d.dryMassBalanced&&d.finiteOutputs&&d.nonnegativeOrganDryMass&&d.initialStateUnchanged)
  const cols={scenario:name,variant,factor,days,data_kind:'synthetic',mean_dli:values.reduce((a,b)=>a+b,0)/days}
  const series=result.history.map(s=>{
    const plants=s.plants, n=plants.length
    const organs=plants.flatMap(p=>p.organs)
    const sum=type=>organs.filter(o=>o.organType===type).reduce((a,o)=>a+o.dryMassG,0)/n
    const fruits=organs.filter(o=>o.organType==='fruit')
    return {...cols,day:s.dayIndex,date:s.date,height_cm:s.populationMetrics.averageHeightCm,
      leaf_area_cm2:s.populationMetrics.averageLeafAreaCm2,
      stem_dry_g_per_plant:sum('stem'),leaf_dry_g_per_plant:sum('leaf'),flower_dry_g_per_plant:sum('flower'),
      fruit_dry_g_per_plant:sum('fruit'),dry_mass_g_per_plant:organs.reduce((a,o)=>a+o.dryMassG,0)/n,
      fruits:fruits.length,mature_fruits:fruits.filter(o=>o.geometry.maturityStage>=1).length,
      flowers:organs.filter(o=>o.organType==='flower').length,
      fruit_fresh_g_population:s.populationMetrics.estimatedYieldKg*1000}
  })
  const first=k=>series.find(r=>r[k]>0)?.day??null
  if(!repeat){
    daily.push(...series)
    runs.push({...series.at(-1),first_flower_day:first('flowers'),first_fruit_day:first('fruits'),first_mature_day:first('mature_fruits')})
    diag.push({...cols,...d,result_sha256:hash})
  }
  for(const f of ['plant-metrics.csv','simulation-result.json','experiment-report.json']) await unlink(join(outRun,f))
  await rmdir(outRun)
  return {hash,prefix:sha(JSON.stringify(result.history.slice(0,31)))}
}
for(const variant of ['baseline','final']){
  for(const factor of [.5,1,1.5]){
    const short=await main({factor,days:30,variant})
    const long=await main({factor,days:75,variant})
    assert.equal(short.prefix,long.prefix)
    if(variant==='final'){
      assert.equal((await main({factor,days:30,variant,repeat:true})).hash,short.hash)
      assert.equal((await main({factor,days:75,variant,repeat:true})).hash,long.hash)
    }
    if(variant==='baseline'&&factor===1) baselineHash=long.hash
  }
}
const changed=Object.keys(base.parameterSources).filter(key=>{
  const walk=o=>key.split('.').reduce((n,k)=>n[k],o)
  return walk(base)!==walk(finalConfig)
})
assert.deepEqual(changed,['photosynthesis.parEnergyMJPerMol'])
assert.equal(Object.values(finalConfig.parameterSources).filter(s=>s.sourceType==='estimated').length,22)
const deltas=runs.filter(r=>r.variant==='final').map(r=>{
  const b=runs.find(k=>k.variant==='baseline'&&k.factor===r.factor&&k.days===r.days)
  const fields=['height_cm','leaf_area_cm2','dry_mass_g_per_plant','fruit_fresh_g_population','fruits','mature_fruits']
  return {days:r.days,factor:r.factor,data_kind:'synthetic',
      ...Object.fromEntries(fields.flatMap(k=>[[k+'_old',b[k]],[k+'_final',r[k]],[k+'_delta',r[k]-b[k]]]))}
})
await writeFile(join(out,'configuration_deltas.csv'),csv(deltas),{flag:'wx'})
function csv(records){
 const cols=Object.keys(records[0]);const esc=v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"'
 return cols.join(',')+'\n'+records.map(r=>cols.map(k=>esc(r[k])).join(',')).join('\n')+'\n'
}
for(const [name,data] of [['synthetic_light_endpoints.csv',runs],['synthetic_light_daily.csv',daily],['synthetic_run_diagnostics.csv',diag]])
 await writeFile(join(out,name),csv(data),{flag:'wx'})
await writeFile(join(out,'synthetic_experiment_manifest.json'),JSON.stringify({
 dataKind:'synthetic',origin:'Repository synthetic sample extended by the documented OAT cycle; DLI scaled by declared factors only', baselineCommit,
 sourceEnvironmentSHA256:sha(sourceWeather),finalParameterSHA256:sha(await readFile(candPath)),
 filesSHA256:saved,baseline75SHA256:baselineHash,prefixChecks:true,finalRepeatChecks:6,
 repoCommit:process.env.TOMATO_LIGHT_COMMIT??null
},null,2)+'\n',{flag:'wx'})
console.log('Verified',runs.length,'scenario-horizon runs,',daily.length,'daily records, six final repeats matched.')
