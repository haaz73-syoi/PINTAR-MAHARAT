// Satu tekan setiap kota sampai watak berjalan, kemudian kembali: node tools/uji/peta-tujuh.cjs <port> madinah,kufah [masjid|nama] [keluar]
// Binaan: VITE_USE_EMULATORS=1 npx vite build --outDir <folder>, hidang folder itu pada <port>, NODE_PATH=$(npm root -g).
// Satu tekan setiap kota -> dunia sedia -> titik muncul -> berjalan -> kembali ke peta (Tetapan)
const {chromium}=require('playwright');const fs=require('fs');const [,,port,senarai,cara='masjid',out='tujuh']=process.argv;const U=`http://localhost:${port}/`
;(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
await Promise.all(senarai.split(',').map(async id=>{
 const c=await b.newContext({viewport:{width:640,height:360}});const p=await c.newPage();const ralat=[];p.on('pageerror',e=>ralat.push(e.message.slice(0,160)))
 await p.goto(U+'?fx=lite&buka=semua#peta');await p.waitForSelector('.peta__bandar[data-aktif="true"]');await p.waitForTimeout(400)
 const nama=await p.locator(`[data-bandar="${id}"] .peta__label`).innerText()
 const t0=Date.now();if(cara==='masjid')await p.click(`[data-bandar="${id}"]`);else await p.click(`[data-bandar="${id}"] .peta__label`,{force:true})
 await p.waitForSelector('.world',{timeout:20000});const t1=Date.now()
 await p.waitForFunction(()=>!document.querySelector('.world__loading'),null,{timeout:150000,polling:500});const t2=Date.now()
 const a=await p.evaluate(()=>({place:__rawiPlace.getState().place,city:__rawiMisi.getState().state.city,pos:__rawiPos()}))
 await p.waitForTimeout(1200)
 const solat=p.locator('button',{hasText:'Tidak perlu'});let popup=false
 if(await solat.count()){popup=true;await solat.first().click();await p.waitForTimeout(700)}
 const mula=await p.evaluate(()=>__rawiPos());await p.keyboard.down('w');await p.waitForTimeout(6000);await p.keyboard.up('w')
 const z=await p.evaluate(()=>__rawiPos());await p.screenshot({path:`${out}-${id}.png`})
 const hud=await p.evaluate(()=>['.world__hud','.map,.minimap,[class*=minimap]'].map(q=>!!document.querySelector(q)))
 await p.keyboard.press('Escape');await p.waitForSelector('[role=tab]',{timeout:20000});await p.waitForTimeout(500)
 for(let i=0;i<await p.locator('[role=tab]').count();i++){if(await p.locator('button.way',{hasText:'Peta tujuh kota'}).count())break;await p.locator('[role=tab]').nth(i).click();await p.waitForTimeout(350)}
 await p.locator('button.way',{hasText:'Peta tujuh kota'}).click();await p.waitForSelector('.peta',{timeout:20000});await p.waitForTimeout(500)
 const k=await p.evaluate(()=>({aktif:document.querySelector('.peta__bandar[data-aktif="true"]')?.dataset.bandar,dunia:!!document.querySelector('.world')}))
 const n=q=>q&&('x' in q?[q.x,q.z]:q);const A=n(mula),Z=n(z);const jauh=A&&Z?Math.hypot(A[0]-Z[0],A[1]-Z[1]):-1
 console.log(a.place===id&&a.city===id&&jauh>1&&k.aktif===id&&!k.dunia&&!ralat.length?'LULUS':'GAGAL',id,'berjalan',jauh.toFixed(2)+' m')
 console.log(JSON.stringify({popup,tekan:nama,id,place:a.place,city:a.city,muncul:a.pos,selepas:z,keDunia:t1-t0,sedia:t2-t0,hud,kembali:k,ralat}));await c.close()}))
await b.close()})().catch(e=>{console.log('GAGAL',e.message.slice(0,300));process.exit(1)})
