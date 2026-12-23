// 題目 3：認真/隨便的學生通過檢定的機會（先跑 strat.py t3）
import fs from 'node:fs';import {execSync} from 'node:child_process';
const f='/home/claude/smart-mech-lab/tools/exam3d/validate_t3.mjs';let s=fs.readFileSync(f,'utf8');
const i=s.indexOf('for (const [kind, list]');s=s.slice(0,i).replaceAll("'../../","'/home/claude/smart-mech-lab/")+`
for(const sim of [[.87,.96],[.88,.955],[.89,.955]]){task.sim=sim;for(const kind of ['oneEach','burst5','burst8lights'])console.log(sim.join('~'),kind.padEnd(13),[['不問',mk([FULL])],['<40',CARE(40)],['<50',CARE(50)],['<60',CARE(60)],['<70',CARE(70)]].map(([n,p])=>{let t=0,k=0,c=0;for(const raw of sets[kind]){const ph=cleanPhotos(task,raw);for(let j=1;j<=300;j++){const v=score(p,ph,j*7);t+=v;k+=v>=70;c++}}return n+' 平均'+(t/c).toFixed(0)+' 通過'+(100*k/c).toFixed(0)+'%'}).join('  '))}`;
fs.writeFileSync('/tmp/p3.mjs',s);console.log(execSync('node /tmp/p3.mjs').toString());
