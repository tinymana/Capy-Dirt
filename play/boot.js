/* Starts the look the player picked and swaps between the two without reloading. */
{
const body=document.getElementById('app'),page=body.innerHTML;let ctl,ctx;
const LOOKS=['capy','real','retro'],get=()=>{try{const l=localStorage.getItem('capydirt.look');return LOOKS.includes(l)?l:'capy'}catch{return'capy'}};
function run(look){ctx?.stop?.();ctl?.abort();body.innerHTML=page;ctl=new AbortController();ctx={signal:ctl.signal,look};body.className=(look==='retro'?'old':'new')+' '+look;
 document.querySelectorAll('#looks button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.look===look);b.onclick=()=>{const n=b.dataset.look;if(n===look)return;try{localStorage.setItem('capydirt.look',n)}catch{}run(n)}});
 document.getElementById('loading').hidden=look==='retro';
 if(look==='retro')DIRT_RETRO(ctx);else DIRT_NEW(ctx).catch(e=>{console.error(e);if(!ctl.signal.aborted)document.getElementById('loading').textContent=document.createElement('canvas').getContext('webgl2')?'The game could not start. Reload the page to try again.':'This browser has 3D graphics turned off, and Capy Dirt needs them. Try another browser or device.'})}
run(get());
}
