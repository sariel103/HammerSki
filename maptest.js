const s=document.getElementById('s'), out=[]; const say=x=>{ out.push(x); s.innerHTML=''; out.forEach(o=>{ const d=document.createElement('div'); d.textContent=o; s.append(d); }); };
document.addEventListener('securitypolicyviolation',e=>say('CSP BLOCKED '+e.violatedDirective+' '+e.blockedURI));
say('webgl: '+!!(document.createElement('canvas').getContext('webgl2')||document.createElement('canvas').getContext('webgl')));
maplibregl.setRTLTextPlugin(new URL('lib/rtl-text-0.3.0.js',document.baseURI).href,false).then(()=>say('rtl ok')).catch(e=>say('rtl '+e));
(async()=>{ const T='https://tiles.openfreemap.org'; const st=await (await fetch(T+'/styles/liberty')).json(); say('style ok, layers '+st.layers.length);
 const tj=await (await fetch(st.sources.openmaptiles.url)).json(); const x=8658,y=5753; const t=tj.tiles[0].replace('{z}',14).replace('{x}',x).replace('{y}',y);
 for(const u of [t,st.sprite+'.json',st.sprite+'@2x.png',st.glyphs.replace('{fontstack}','Noto Sans Regular').replace('{range}','0-255'),'https://tiles.opensnowmap.org/pistes/14/8658/5753.png']){ try{ const r=await fetch(u); say(r.status+' '+(await r.arrayBuffer()).byteLength+'b '+u.slice(8,90)); }catch(e){ say('FAIL '+u.slice(8,90)+' '+e.message); } }
 say('done'); })().catch(e=>say('ERR '+e.message));
