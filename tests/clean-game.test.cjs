const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
let browser,server,base;
before(async()=>{
 const root=path.resolve(__dirname,'..');
 server=http.createServer(async(req,res)=>{try{
  let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(root+path.sep))throw Error('outside');
  if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
  res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
  res.end(await fs.readFile(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 base=`http://127.0.0.1:${server.address().port}/tanahoraflavio/`;
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
});
after(async()=>{await browser?.close();await new Promise(resolve=>server?.close(resolve));});
async function open(viewport){
 const context=await browser.newContext({viewport});
 const page=await context.newPage();page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
 return {context,page,errors};
}

// Depois da contagem central, o mesmo cabeçalho encolhe para abrir espaço à partida.
for(const width of [320,390])test(`ao descer, pista e início cabem em ${width}px sem informações repetidas`,async()=>{
 const {context,page,errors}=await open({width,height:844});
 try{
  await page.evaluate(()=>scrollTo(0,334));
  await page.waitForFunction(()=>document.querySelector('.progress-ring').getBoundingClientRect().width<=110);
  for(const id of ['runner-canvas','game-start']){
   const r=await page.locator('#'+id).boundingBox();
   assert.ok(r.y>=0&&r.y+r.height<=844,`${id} aparece sem rolar: ${JSON.stringify(r)}`);
  }
  assert.equal(await page.locator('#game-objective').isVisible(),false);
  assert.equal(await page.locator('.game-record').isVisible(),false);
  assert.equal(await page.locator('#game-instructions').isVisible(),false);
  assert.equal(await page.locator('#game-start-hint').isVisible(),true);
  assert.equal(await page.locator('#game-settings').evaluate(e=>e.open),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('ajuda compacta abre por teclado e não bloqueia começar a corrida',async()=>{
 const {context,page,errors}=await open({width:390,height:844});
 try{
  const summary=page.locator('#game-settings summary');
  const r=await summary.boundingBox();assert.ok(r.width>=40&&r.width<=48&&r.height>=40,'ajuda é um controle compacto e tocável');
  await summary.focus();await summary.press('Enter');
  assert.equal(await page.locator('#game-instructions').isVisible(),true);
  await page.locator('#game-effects').selectOption('reduce');
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  assert.equal(await page.locator('#game-settings').evaluate(e=>e.open),false);
  assert.equal(await page.locator('#game-jump').count(),0);
  assert.equal(await page.locator('#game-crouch').count(),0);
  assert.equal(await page.locator('#game').getAttribute('data-reduced-motion'),'true');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('foco de teclado na pista desenha um contorno visível',async()=>{
 const {context,page,errors}=await open({width:1440,height:900});
 try{
  const canvas=page.locator('#runner-canvas');
  const viewport=page.locator('.game-viewport');
  await canvas.scrollIntoViewIfNeeded();
  await page.locator('#game-settings summary').focus();
  const capture=async()=>{
   const {x,y,width}=await viewport.boundingBox();
   return (await page.screenshot({clip:{x:Math.floor(x+width/2)-80,y:Math.floor(y)-6,width:160,height:16}})).toString('base64');
  };
  const before=await capture();
  await page.keyboard.press('Tab');
  assert.ok(await canvas.evaluate(element=>element.matches(':focus-visible')));
  const after=await capture();
  const visible=await page.evaluate(async({before,after})=>{
   const luminance=([red,green,blue])=>[red,green,blue].map(channel=>{
    const srgb=channel/255;
    return srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4;
   }).reduce((total,channel,index)=>total+channel*[.2126,.7152,.0722][index],0);
   const read=async encoded=>{
    const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
    const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d');
    ctx.drawImage(image,0,0);
    return ctx.getImageData(0,0,image.width,image.height);
   };
   const [unfocused,focused]=await Promise.all([read(before),read(after)]);
   for(let row=0;row<focused.height;row++){
    let contrastingPixels=0;
    for(let col=0;col<focused.width;col++){
     const offset=(row*focused.width+col)*4;
     const first=luminance(unfocused.data.slice(offset,offset+3));
     const second=luminance(focused.data.slice(offset,offset+3));
     if((Math.max(first,second)+.05)/(Math.min(first,second)+.05)>=3)contrastingPixels++;
    }
    if(contrastingPixels>=focused.width*.9)return true;
   }
   return false;
  },{before,after});
  assert.ok(visible,'o contorno deve aparecer acima da pista ou sobre sua borda');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:1366,height:768},{width:2560,height:720},{width:568,height:320}])
test(`tela cheia mantém a munição junto à pista e o foco na moldura em ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open(viewport);
 try{
  await page.evaluate(()=>{document.getElementById('game').requestFullscreen=undefined;});
  await page.locator('#game-settings > summary').click();
  await page.locator('#game-fullscreen').click();
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  const canvas=page.locator('#runner-canvas');
  await page.locator('#game-power-loadout').waitFor();
  const track=await canvas.evaluate(element=>{
   const {x,y,width,height}=element.getBoundingClientRect();
   const scale=Math.min(width/element.width,height/element.height);
   return {x:x+(width-element.width*scale)/2,y:y+(height-element.height*scale)/2};
  });
  const ammo=await page.locator('#game-power-loadout').boundingBox();
  assert.ok(Math.abs(ammo.y-track.y)<=16,'o indicador de munição acompanha o topo da pista');
  assert.ok(ammo.x>=track.x&&ammo.x-track.x<=16,'o indicador de munição fica dentro da borda esquerda da pista');
  await page.locator('#game-settings > summary').focus();
  await page.keyboard.press('Tab');
  assert.ok(await canvas.evaluate(element=>element.matches(':focus-visible')));
  assert.ok(await canvas.evaluate(element=>getComputedStyle(element.parentElement).outlineStyle==='solid'));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('engrenagem mostra tela cheia e preferências antes dos atalhos e da ajuda',async()=>{
 const {context,page,errors}=await open({width:390,height:844});
 try{
  await page.locator('#game-settings > summary').click();
  const panel=page.locator('.game-settings-content');
  await panel.getByRole('heading',{name:'Configurações',exact:true}).waitFor({timeout:1500});
  assert.equal(await panel.getByRole('checkbox',{name:'Ritmo mais tranquilo',exact:true}).count(),1);
  const layout=await panel.evaluate(element=>{
   const top=selector=>element.querySelector(selector).getBoundingClientRect().top;
   return ['#game-fullscreen','#game-crouch-mode','#game-control-bindings','#game-instructions'].map(top);
  });
  assert.ok(layout.every((top,index)=>!index||top>layout[index-1]));
  assert.ok(await panel.evaluate(element=>element.scrollWidth<=element.clientWidth));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
