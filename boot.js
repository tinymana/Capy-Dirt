/* Starts the look the player picked and swaps between the two without reloading. */
{
const body=document.getElementById('app'),page=body.innerHTML;let ctl,ctx;
const get=()=>{try{return localStorage.getItem('dirtcrew.look')||'new'}catch{return'new'}};
function run(look){ctx?.stop?.();ctl?.abort();body.innerHTML=page;ctl=new AbortController();ctx={signal:ctl.signal};body.className=look==='retro'?'old':'new';
 document.getElementById('bLook').onclick=()=>{const n=look==='retro'?'new':'retro';try{localStorage.setItem('dirtcrew.look',n)}catch{}run(n)};
 document.getElementById('loading').hidden=look==='retro';
 if(look==='retro')DIRT_RETRO(ctx);else DIRT_NEW(ctx).catch(e=>{console.error(e);if(!ctl.signal.aborted)document.getElementById('loading').textContent='This device could not start the new look. Reload to try again.'})}
run(get());
}
