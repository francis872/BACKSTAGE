// Current unified Explorer flows. Historical --phase4 remains explicitly available,
// but targets the former parallel navigation and is not this version's core gate.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('./soi-browser-smoke.mjs',import.meta.url));
for(const scenario of ['--origin','--account-security','--comparisons-regression','--identity-continuity']){
 const child=spawn(process.execPath,[script,scenario],{stdio:'inherit',windowsHide:true});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 if(code!==0){process.exitCode=code||1;break;}
}
