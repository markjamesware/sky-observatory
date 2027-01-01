/* sky dome */
(()=>{const f=document.createElement('iframe'),q=id=>document.getElementById(id);f.title='Sky dome';f.tabIndex=-1;
f.style.cssText='position:fixed;display:none;border:1px solid #2fe6ff;border-radius:4px;background:#000;z-index:950;cursor:pointer';document.body.append(f);let big=false;const tell=()=>f.contentWindow?.postMessage(big?'dome-full':'dome-small','*');f.addEventListener('load',tell);
addEventListener('message',e=>{if(e.data==='dome-toggle'&&e.source===f.contentWindow){big=!big;tell();place()}});
const place=()=>{const full=manualTile===radarTile,i=q('rinfo'),r=i&&i.getBoundingClientRect();q('zoomer').style.display='none';q('manual-close').style.display=full?'none':'';
 const w=r&&r.width?r.width:360,top=r&&r.height?r.bottom+12:innerHeight*.55,h=innerHeight-top-12,on=full&&innerWidth>=1500&&h>=200;
 if(!on)big=false;
 if(on&&big){Object.assign(f.style,{right:'0px',top:'0px',width:'100%',height:'100%',zIndex:2000})}
 else if(on){f.style.zIndex=950;if(!f.src)f.src='http://PI_ADDRESS:8096/';Object.assign(f.style,{right:(r&&r.width?innerWidth-r.right:14)+'px',top:top+'px',width:w+'px',height:h+'px'})}
 else if(f.src)f.removeAttribute('src');f.style.display=on?'block':'none'};setInterval(place,500)})();
