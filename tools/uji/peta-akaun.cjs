// Aliran penuh dengan akaun dan simpanan: npx firebase emulators:start --only auth,firestore --project demo-rawi, kemudian
// node tools/uji/peta-akaun.cjs <port>
// Binaan: VITE_USE_EMULATORS=1 npx vite build --outDir <folder>, hidang folder itu pada <port>, NODE_PATH=$(npm root -g).
// Aliran penuh dengan emulator Firebase: daftar -> sahkan -> profil -> watak -> prolog -> PETA -> Madinah -> siap 3 misi -> PETA -> Kufah -> muat semula -> peta ingat Kufah
const {chromium}=require('playwright');const [,,port]=process.argv;const U=`http://localhost:${port}/?fx=lite`
const ok=(n,v,x='')=>console.log(v?'LULUS':'GAGAL',n,x)
;(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const c=await b.newContext({viewport:{width:900,height:506}});await c.addInitScript(()=>{localStorage['rawi.language']='ms'})
const p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>console.log('PAGE',e.message.slice(0,200)))
const emel=`ujian${Date.now()}@example.com`,T=Date.now(),s=()=>((Date.now()-T)/1000).toFixed(0)+'s'
const peta=async()=>{await p.waitForSelector('.peta__bandar[data-aktif="true"]',{timeout:40000});await p.waitForTimeout(900);return p.evaluate(()=>({aktif:document.querySelector('.peta__bandar[data-aktif="true"]').dataset.bandar,buka:[...document.querySelectorAll('.peta__bandar[data-kunci="false"]')].map(e=>e.dataset.bandar)}))}
const dunia=async()=>{await p.waitForSelector('.world');await p.waitForFunction(()=>window.__rawiPos&&!document.querySelector('.world__loading'),null,{timeout:90000,polling:300});await p.waitForTimeout(900);const n=p.locator('button',{hasText:'Tidak perlu'});if(await n.count())await n.first().click();await p.waitForTimeout(400);return p.evaluate(()=>({place:__rawiPlace.getState().place,status:__rawiMisi.getState().status,rev:__rawiMisi.getState().rev,city:__rawiMisi.getState().state.city}))}
await p.goto(U);await p.click('.menu__cta');await p.locator('[role=tab]',{hasText:/^Daftar$/}).or(p.locator('button',{hasText:/^Daftar$/})).first().click();await p.fill('input[type=email]',emel);await p.fill('input[type=password]','ujian-setempat');await p.locator('button',{hasText:'Daftar akaun'}).click()
await p.locator('text=Sahkan emel anda').first().waitFor();const kod=(await (await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-rawi/oobCodes')).json()).oobCodes.filter(o=>o.email===emel).pop();await fetch(kod.oobLink);await p.locator('button',{hasText:'Saya sudah sahkan'}).click()
await p.locator('text=Profil murid').first().waitFor();const medan=p.locator('dialog input[type=text],dialog input:not([type]),form input[type=text]');await medan.nth(0).fill('Pelajar Ujian');await p.locator('select').first().selectOption('2').catch(()=>{});await medan.nth(1).fill('Kelas Ujian');await p.locator('button',{hasText:'Simpan dan teruskan'}).click();ok('daftar, sahkan dan profil',true,s())
await p.locator('button',{hasText:/^Mula sebagai Hamzah$/}).click({timeout:60000});const l=p.locator('button',{hasText:'Langkau'});await l.click();
let k=await peta();ok('selepas prolog: peta, hanya Madinah terbuka',k.aktif==='madinah'&&k.buka.join()==='madinah',JSON.stringify(k)+s());await p.screenshot({path:'akaun-1.png'})
await p.click('[data-bandar="madinah"]');k=await dunia();ok('satu tekan ke Madinah, simpanan sedia',k.place==='madinah'&&k.status==='ready',JSON.stringify(k)+s())
await p.evaluate(()=>__rawiMisi.getState().act(x=>({...x,done:['MD-1','MD-2','MD-3']})));await p.waitForTimeout(2500)
const kePeta=async()=>{await p.keyboard.press('Escape');await p.waitForSelector('[role=tab]');await p.waitForTimeout(400);const w=p.locator('button.way',{hasText:'Peta tujuh kota'});for(const t of await p.locator('[role=tab]').all()){if(await w.count())break;await t.click();await p.waitForTimeout(300)}await w.click()}
await kePeta();k=await peta();ok('selepas tiga misi: Kufah terbuka juga',k.buka.join()==='madinah,kufah',JSON.stringify(k)+s());await p.screenshot({path:'akaun-2.png'})
await p.click('[data-bandar="kufah"] .peta__label',{force:true});k=await dunia();ok('satu tekan ke Kufah',k.place==='kufah'&&k.city==='kufah',JSON.stringify(k)+s());await p.waitForTimeout(2500)
await p.goto(U);await p.reload();await p.click('.menu__cta');k=await peta();ok('muat semula: simpanan kekal, peta ingat Kufah',k.aktif==='kufah'&&k.buka.join()==='madinah,kufah',JSON.stringify(k)+s())
await b.close()})().catch(e=>{console.log('GAGAL',e.message.slice(0,500));process.exit(1)})
