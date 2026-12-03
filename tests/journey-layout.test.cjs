const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
let server,browser,base;
before(async()=>{
 const root=path.resolve(__dirname,'..');
 server=http.createServer(async(req,res)=>{try{
  let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep))throw Error('outside');
  if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
  res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
  res.end(await fs.readFile(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 base=`http://127.0.0.1:${server.address().port}/tanahoraflavio/`;
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
});
after(async()=>{await browser?.close();await new Promise(r=>server?.close(r));});
async function open(viewport={width:390,height:844},options={}){
 const {instrument=false,...browserOptions}=options;
 const context=await browser.newContext({viewport,...browserOptions});
 if(instrument){
  const core=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-core.mjs'),'utf8');
  await context.route('**/runner-core.mjs*',route=>route.fulfill({contentType:'text/javascript',body:core+'\nconst original=createRun;createRun=(...a)=>{const r=original(...a);globalThis.__journeyRun=r;return r;};\nconst originalResizeRun=resizeRun;resizeRun=(r,width)=>{const o=r.obstacles[0],before=o?threatTimeToContact(r,o):null;originalResizeRun(r,width);if(r.__resizeWatch&&width===480&&o){r.__resizeWatch.etaBefore=before;r.__resizeWatch.etaAfter=threatTimeToContact(r,o);}};const originalAdvance=advanceRun;advanceRun=(r,...a)=>{originalAdvance(r,...a);if(r.__resizeWatch){const o=r.obstacles[0];if(o&&o.x<=r.viewportWidth&&r.__resizeWatch.visible===undefined)r.__resizeWatch.visible=r.elapsed;if(r.lastHit&&r.__resizeWatch.hit===undefined)r.__resizeWatch.hit=r.elapsed;}};'}));
  const art=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-sprites.mjs'),'utf8');
  await context.route('**/runner-sprites.mjs*',route=>route.fulfill({contentType:'text/javascript',body:art+'\nconst originalDraw=drawSpriteActor;drawSpriteActor=(c,args)=>{if(args.type===\'flavio\'){globalThis.__heroAlpha=args.alpha;(globalThis.__heroSteps??=[]).push(spriteFrameFor(\'flavio\',args).index);}if(args.type===\'joice\')globalThis.__joiceDrawn={x:args.x,y:args.y};return originalDraw(c,args);};const originalHead=drawSpriteHead;drawSpriteHead=(c,args)=>{const drawn=originalHead(c,args);if(drawn&&args.type===\'joice\')globalThis.__joiceDrawn={x:args.x,y:args.y};return drawn;};const originalCombat=drawCombatSprite;drawCombatSprite=(c,args)=>{const drawn=originalCombat(c,args);if(drawn&&args.type===\'joice\')globalThis.__joiceDrawn={x:args.x,y:args.y};return drawn;};'}));
  const scenery=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-scenery.mjs'),'utf8');
  await context.route('**/runner-scenery.mjs*',route=>route.fulfill({contentType:'text/javascript',body:scenery+'\nconst originalScene=drawJourneyScenery;drawJourneyScenery=(c,args)=>{globalThis.__sceneGeometry=journeySceneryGeometry(args);return originalScene(c,args);};'}));
 }
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
 return {context,page,errors};
}
const boxes=page=>page.evaluate(()=>{
 const r=selector=>{const x=document.querySelector(selector).getBoundingClientRect();return {x:x.x,y:x.y,width:x.width,height:x.height,right:x.right,bottom:x.bottom};};
 return {portrait:r('.progress-ring'),counter:r('.counter'),share:r('#share'),hero:r('.hero'),game:r('#game'),scroll:scrollY,digit:parseFloat(getComputedStyle(document.getElementById('days')).fontSize),overflow:document.documentElement.scrollWidth>innerWidth};
});
test('o jogo abre ampliado sem ocupar a contagem nem expor Expandir e Recolher',async()=>{
 const {context,page,errors}=await open({width:1440,height:900},{instrument:true});
 try{
  const initial=await boxes(page);
  assert.ok(initial.game.width>=1100,'pista ampliada antes de começar');
  assert.ok(initial.game.y>initial.hero.bottom,'a contagem continua disponível no fluxo da página');
  assert.equal(await page.locator('#game-expand').count(),0);
  assert.equal(await page.getByRole('button',{name:/ampliar|expandir|recolher/i}).count(),0);
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{__journeyRun.nextObstacle=__journeyRun.nextRaid=__journeyRun.nextBossAt=Infinity;});
  const before=await page.evaluate(()=>__journeyRun.distance);
  await page.keyboard.press('Escape');
  await page.waitForFunction(value=>__journeyRun.distance>value,before);
  assert.equal(await page.evaluate(()=>__journeyRun.status),'running');
  assert.equal((await boxes(page)).game.width,initial.game.width);
  assert.equal((await boxes(page)).overflow,false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('pista sem botões/barra continua aceitando toque, deslize e cancelamento',async()=>{
 const {context,page,errors}=await open({width:390,height:844},{instrument:true,hasTouch:true,isMobile:true});
 try{
  for(const id of ['game-jump','game-crouch','game-progress'])assert.equal(await page.locator('#'+id).count(),0,'retira controles do print');
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;});
  const track=page.locator('#runner-canvas');
  await page.evaluate(()=>{window.__tapEvents=[];for(const type of ['pointerdown','pointerup','click'])document.getElementById('runner-canvas').addEventListener(type,e=>__tapEvents.push({type,detail:e.detail,pointerType:e.pointerType}));});
  await track.tap();await page.waitForFunction(()=>__journeyRun.player.y>20);
  assert.equal(await page.evaluate(()=>__journeyRun.player.jumpBufferedUntil),0,'toque não duplica salto: '+JSON.stringify(await page.evaluate(()=>__tapEvents)));
  await track.dispatchEvent('click',{detail:0});
  assert.equal(await page.evaluate(()=>__journeyRun.player.jumpBufferedUntil),0,'compatibilidade sem pointerType também não duplica');
  await track.dispatchEvent('pointerdown',{button:0,pointerId:7,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});
  await track.dispatchEvent('pointermove',{pointerId:7,pointerType:'touch',clientX:100,clientY:135});
  await page.waitForFunction(()=>__journeyRun.player.y===0);assert.equal(await page.evaluate(()=>__journeyRun.player.crouching),true);
  await track.dispatchEvent('pointercancel',{pointerId:7,pointerType:'touch'});
  assert.equal(await page.evaluate(()=>__journeyRun.player.crouchHeld),false);
  await track.press('Space');await page.waitForFunction(()=>__journeyRun.player.y>20);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const width of [320,390,1440])test(`topo de ${width}px tem retrato e contagem grandes centralizados`,async()=>{
 const {context,page,errors}=await open({width,height:900});
 try{
  const r=await boxes(page),mid=width/2;
  assert.ok(r.portrait.width>=190,'retrato ganha destaque no topo');
  assert.ok(r.digit>=40,'números grandes e legíveis');
  for(const box of [r.portrait,r.counter,r.share])assert.ok(Math.abs(box.x+box.width/2-mid)<2,'conteúdo centralizado');
  assert.ok(r.portrait.bottom<r.counter.y,'retrato não cobre a contagem');
  assert.ok(r.counter.bottom<r.share.y,'compartilhamento não cobre os números');
  assert.equal(r.overflow,false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('rolagem transforma o mesmo cabeçalho sem deslocar a posição da pista no documento',async()=>{
 const {context,page,errors}=await open();
 try{
  const initial=await boxes(page),documentY=initial.game.y;
  await page.evaluate(()=>scrollTo(0,83));
  await page.waitForFunction(()=>{const w=document.querySelector('.progress-ring').getBoundingClientRect().width;return w>120&&w<195;});
  const middle=await boxes(page);
  assert.ok(Math.abs(middle.scroll-83)<2,'não oscila nem altera a rolagem do usuário');
  assert.ok(Math.abs(middle.game.y+middle.scroll-documentY)<2,'wrapper não move o jogo no documento');
  await page.evaluate(()=>scrollTo(0,334));
  await page.waitForFunction(()=>document.querySelector('.progress-ring').getBoundingClientRect().width<=110);
  const compact=await boxes(page);
  assert.ok(compact.portrait.right<compact.counter.x,'formato compacto fica lado a lado');
  assert.ok(compact.share.height>=44);
  assert.equal(await page.locator('#share').count(),1,'não duplica contador ou compartilhar');
  await page.evaluate(()=>scrollTo(0,0));
  await page.waitForFunction(()=>document.querySelector('.progress-ring').getBoundingClientRect().width>=190);
  assert.equal((await boxes(page)).overflow,false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('retratos e números não se sobrepõem nos estados intermediários',async()=>{
 const {context,page,errors}=await open();
 try{
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:900});
   for(const top of [0,33,83,167,250,334]){
    await page.evaluate(y=>scrollTo(0,y),top);
    await page.waitForFunction(y=>Math.abs(scrollY-y)<2,top);
    await page.waitForTimeout(35);
    const r=await boxes(page);
    assert.ok(r.portrait.right<=r.counter.x+1||r.portrait.bottom<=r.counter.y+1,`retrato e contagem separados em ${width}/${top}`);
    assert.ok(r.counter.bottom<r.share.y+1,`compartilhar separado dos números em ${width}/${top}`);
    assert.equal(r.overflow,false);
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('começar deixa a contagem compacta e a pista/comandos alinhados na tela',async()=>{
 const {context,page,errors}=await open();
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.progress-ring').getBoundingClientRect().width<=110);
  for(const id of ['runner-canvas']){
   const r=await page.locator('#'+id).boundingBox();assert.ok(r.y>=0&&r.y+r.height<=844,`${id} cabe durante a partida`);
  }
  const r=await boxes(page);assert.ok(Math.abs(r.hero.x+r.hero.width/2-(r.game.x+r.game.width/2))<2);
  assert.equal(await page.locator('#game-settings').evaluate(e=>e.open),false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const viewport of [{width:1365,height:650},{width:390,height:844},{width:844,height:390}])test(`reiniciar preserva a rolagem escolhida e a posição da pista: ${viewport.width}×${viewport.height}`,async()=>{
 const touch=viewport.width===390;
 const {context,page,errors}=await open(viewport,{instrument:true,...(touch?{hasTouch:true,isMobile:true}:{})});
 try{
  await page.locator('#game-start').click();
  for(let attempt=0;attempt<2;attempt++){
   await page.evaluate(()=>{
    const r=__journeyRun;for(const key of ['nextObstacle','nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
    r.obstacles=[];const track=document.querySelector('.game-viewport').getBoundingClientRect();
    const top=Math.min(110,Math.max(12,(innerHeight-track.height)/2));
    scrollTo(0,track.top+scrollY-top);
   });
   await page.evaluate(()=>{const r=__journeyRun;r.player.hp=1;r.obstacles=[{x:125,width:34,height:44,type:'pf',action:'jump',speed:0}];});
   await page.getByRole('button',{name:'Tentar de novo',exact:true}).waitFor();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const before=await page.evaluate(()=>({scroll:scrollY,top:document.querySelector('.game-viewport').getBoundingClientRect().top}));
   if(touch)await page.locator('#game-start').tap();
   else if(viewport.width===844){await page.locator('#game-start').evaluate(e=>e.focus({preventScroll:true}));await page.keyboard.press('Enter');}
   else await page.locator('#game-start').click();
   await page.waitForFunction(()=>__journeyRun.status==='running');
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const after=await page.evaluate(()=>({scroll:scrollY,top:document.querySelector('.game-viewport').getBoundingClientRect().top,focused:document.activeElement.id}));
   assert.ok(Math.abs(after.scroll-before.scroll)<=1,`rolagem não muda: ${JSON.stringify({before,after})}`);
   assert.ok(Math.abs(after.top-before.top)<=1,'pista permanece no mesmo lugar');
   assert.equal(after.focused,'runner-canvas');
  }
  await page.evaluate(()=>{__journeyRun.nextObstacle=Infinity;const old=scrollY;scrollBy(0,-20);globalThis.__manualScroll=scrollY-old;});
  assert.ok(Math.abs(await page.evaluate(()=>__manualScroll))>1,'rolagem manual permanece disponível');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('movimento reduzido evita os tamanhos intermediários da transformação',async()=>{
 const {context,page,errors}=await open({width:390,height:844},{reducedMotion:'reduce'});
 try{
  await page.evaluate(()=>scrollTo(0,167));
  await page.waitForTimeout(80);
  const width=(await boxes(page)).portrait.width;
  assert.ok(width>=190||width<=110,'não interpola o retrato quando o usuário reduziu movimento');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('escudo protege mantendo o corpo de Flávio opaco',async()=>{
 const {context,page,errors}=await open({width:390,height:844},{instrument:true});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;r.shieldFor=6;});
  await page.waitForFunction(()=>document.getElementById('game').dataset.power==='shield');
  assert.equal(await page.evaluate(()=>__heroAlpha),1,'escudo não torna o personagem invisível');
  assert.match(await page.locator('#game-power').textContent(),/Escudo de reserva/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const reducedMotion of ['no-preference','reduce'])test(`pernas alternam poses durante a corrida com movimento ${reducedMotion}`,async()=>{
 const {context,page}=await open({width:390,height:844},{instrument:true,reducedMotion});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;globalThis.__heroSteps=[];});
  await page.waitForTimeout(850);
  const frames=await page.evaluate(()=>[...new Set(__heroSteps)]);
  assert.ok(frames.length>=6,'a passada muda de verdade durante a partida, mesmo com efeitos decorativos reduzidos');
  assert.ok(frames.every(i=>i>=0&&i<8),'só usa os oito desenhos de corrida no chão');
 }finally{await context.close();}
});
test('escudo é um objeto sólido à frente do braço nas duas posturas',async()=>{
 const {context,page}=await open();
 try{
  const bounds=await page.evaluate(async()=>{
   const {drawProtection}=await import('./runner-art.mjs');
   return [false,true].map(crouching=>{
    const canvas=document.createElement('canvas');canvas.width=300;canvas.height=200;const c=canvas.getContext('2d');
    drawProtection(c,{x:100,y:150,crouching,remaining:6});drawProtection(c,{x:100,y:150,crouching,remaining:6,foreground:true});
    const pixels=c.getImageData(0,0,300,200).data;let left=300,right=0,top=200,bottom=0,visible=0,solid=0;
    for(let y=0;y<200;y++)for(let x=0;x<300;x++){const alpha=pixels[(y*300+x)*4+3];if(alpha>2){visible++;if(alpha>=220)solid++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}
    return {left,right,top,bottom,ratio:solid/visible,height:bottom-top+1};
   });
  });
  for(const b of bounds){assert.ok(b.left>100,'sem campo/contorno atrás ou em volta do corpo');assert.ok(b.ratio>.8,'material do escudo é opaco');assert.ok(b.bottom<=160,'objeto acompanha a linha dos pés');}
  assert.ok(bounds[0].height>=55&&bounds[0].height<76,'escudo em pé protege o tronco sem cobrir o rosto');
  assert.ok(bounds[1].height>=36&&bounds[1].height<56,'escudo abaixado cabe no slide');
 }finally{await context.close();}
});
test('Joice surge na pista e o fundo realmente se desloca durante a corrida',async()=>{
 const {context,page,errors}=await open({width:320,height:844},{instrument:true});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;});
  const before=await page.evaluate(()=>{const s=__sceneGeometry.layers[0].segments[2];return {index:s.segmentIndex,x:s.x};});
  await page.waitForTimeout(450);
  const after=await page.evaluate(index=>__sceneGeometry.layers[0].segments.find(s=>s.segmentIndex===index).x,before.index);
  assert.ok(after<before.x-10,'arquitetura avança da direita para a esquerda, não só a faixa da estrada');
  await page.evaluate(()=>{__journeyRun.nextRaid=0;});
  await page.waitForFunction(()=>document.getElementById('game').dataset.raid==='warning');
  assert.ok(await page.evaluate(()=>!!globalThis.__joiceDrawn),'personagem aparece dentro do Canvas, além do retratinho no painel');
  assert.equal(await page.locator('#game-raid').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const track=await page.locator('#runner-canvas').boundingBox();assert.ok(track.y>=0&&track.y+track.height<=844);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const viewport of [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:844,height:390},{width:1440,height:900}])test(`derrota ${viewport.width}px mostra algemas e legenda abaixo, com nova tentativa acessível`,async()=>{
 const {context,page,errors}=await open(viewport,{instrument:true});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;r.player.hp=1;r.obstacles=[{x:125,width:34,height:44,type:'pf',action:'jump',speed:0}];});
  await page.getByRole('button',{name:'Tentar de novo',exact:true}).waitFor();
  const img=page.locator('#game-captured');
  assert.equal(await img.isVisible(),true,'desenho de Flávio algemado aparece na derrota');
  await page.waitForFunction(()=>document.getElementById('game-captured')?.naturalWidth>0);
  const picture=await img.boundingBox(),title=await page.locator('#game-overlay-title').boundingBox(),again=await page.locator('#game-start').boundingBox();
  assert.ok(picture.y+picture.height<=title.y+1,'legenda abaixo do desenho');
  assert.equal(await page.locator('#game-overlay-title').textContent(),'Foi pego pela Polícia Federal!');
  assert.ok(again.y>=0&&again.y+again.height<=viewport.height+1,'nova tentativa cabe sem procurar o botão');
  const track=await page.locator('.game-viewport').boundingBox(),copy=await page.locator('#game-overlay-copy').boundingBox(),modes=await page.locator('#game-mode-chooser').boundingBox();
  assert.equal(await page.locator('#game-overlay #game-mode-chooser').count(),1);
  assert.equal(await page.locator('#game-overlay #game-start').count(),1);
  assert.equal(await page.locator('#game-result-actions .game-battle-link').isVisible(),false,'a Arena não ocupa espaço no resultado compacto');
  assert.equal(await page.locator('.game-result-battle .game-battle-link').isVisible(),true,'mantém acesso à Arena após a derrota');
  assert.ok(copy.y+copy.height<=modes.y+1&&copy.y+copy.height<=again.y+1,'modos e botão abaixo da mensagem');
  for(const rect of [modes,again])assert.ok(rect.x>=track.x&&rect.x+rect.width<=track.x+track.width&&rect.y+rect.height<=track.y+track.height,'controles inteiros dentro da pista');
  await page.getByRole('radio',{name:'Modo Infinito',exact:true}).check();
  await page.getByRole('button',{name:'Tentar de novo',exact:true}).click();
  assert.equal(await page.locator('#game').getAttribute('data-run-mode'),'endless');
  assert.equal(await page.locator('#game').getAttribute('data-run-state'),'running');
  assert.equal(await page.locator('#game-overlay #game-start').count(),0);

  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const width of [320,1440])test(`placar ${width}px agrupa os rótulos e adapta posição ao cabeçalho`,async()=>{
 const {context,page,errors}=await open({width,height:900});
 try{
  const metrics=await page.locator('.game-scoreboard>div').evaluateAll(nodes=>nodes.map(e=>{
   const label=e.querySelector('span').getBoundingClientRect(),value=e.querySelector('strong').getBoundingClientRect();
   return {label:{x:label.x,width:label.width,bottom:label.bottom},value:{x:value.x,width:value.width,y:value.y}};
  }));
  for(const m of metrics){assert.ok(Math.abs(m.label.x+m.label.width/2-m.value.x-m.value.width/2)<2,'rótulo e valor alinhados');assert.ok(m.label.bottom<=m.value.y+1,'rótulo acima do valor');}
  const board=await page.locator('.game-scoreboard').boundingBox(),card=await page.locator('#game').boundingBox();assert.ok(board.width<=540);if(width<760)assert.ok(Math.abs(board.x+board.width/2-card.x-card.width/2)<2);else assert.ok(board.x>card.x+card.width/2);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('Joice permanece na fase ativa e o cenário muda de vermelho escuro a normal suavemente',async()=>{
 const {context,page,errors}=await open({width:390,height:844},{instrument:true});
 try{
  await page.locator('#game-start').click();
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;r.raid={phase:'active',remaining:5,factIndex:0,id:1};globalThis.__joiceDrawn=null;});
  await page.waitForFunction(()=>!!globalThis.__joiceDrawn);
  const pixels=await page.evaluate(async()=>{
   const {raidMoodFor,drawRaidAtmosphere}=await import('./runner-scenery.mjs');
   const c=document.getElementById('runner-canvas'),ctx=c.getContext('2d'),p=ctx.getImageData(c.width/2,10,1,1).data;
   const phases=[{phase:'warning',remaining:1.2},{phase:'warning',remaining:.8},{phase:'active',remaining:5},{phase:'recovery',remaining:1},{phase:'recovery',remaining:0}].map(raidMoodFor);
   return {p:[...p],phases};
  });
  assert.ok(pixels.p[0]>pixels.p[1]*1.5&&pixels.p[0]<155,'céu vermelho escuro, sem clarear perigos');
  assert.equal(pixels.phases[0],0);assert.ok(pixels.phases[1]>0&&pixels.phases[1]<1);assert.equal(pixels.phases[2],1);assert.ok(pixels.phases[3]>0&&pixels.phases[3]<1);assert.equal(pixels.phases[4],0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:568,height:320},{width:601,height:350},{width:844,height:390},{width:1920,height:501}])test(`placar e nova tentativa cabem em paisagem: ${viewport.width}×${viewport.height}`,async()=>{
 const {context,page}=await open(viewport,{instrument:true});
 try{
  await page.locator('#game-start').click();
  const boardInView=()=>page.evaluate(()=>{
   const board=document.querySelector('.game-scoreboard').getBoundingClientRect(),track=document.querySelector('.game-viewport').getBoundingClientRect();
   const sound=document.querySelector('#game-sound').getBoundingClientRect(),gear=document.querySelector('#game-settings summary').getBoundingClientRect();
   return [board,sound,gear].every(rect=>rect.top>=0&&rect.bottom<=track.top-2);
  });
  assert.ok(await boardInView(),'placar e comandos acima da pista na largada');
  await page.evaluate(()=>{const r=__journeyRun;r.nextObstacle=r.nextBossAt=r.nextRaid=Infinity;r.player.hp=1;r.obstacles=[{x:125,width:34,height:44,type:'pf',action:'jump',speed:0}];});await page.getByRole('button',{name:'Tentar de novo',exact:true}).waitFor();
  assert.ok(await boardInView(),'placar e comandos não somem ao exibir derrota');
  const retry=await page.locator('#game-start').boundingBox();assert.ok(retry.y>=0&&retry.y+retry.height<=viewport.height,'nova tentativa visível junto do placar');
 }finally{await context.close();}
});

for(const assisted of [false,true])test(`resize real900→480 preserva reação mínima com assistência${assisted}`,async()=>{
 const {context,page,errors}=await open({width:1440,height:1000},{instrument:true});
 try{
  if(assisted){await page.locator('#game-settings summary').click();await page.locator('#game-assist').check();}
  await page.locator('#game-start').click();await page.waitForFunction(()=>__journeyRun.viewportWidth===900);
  await page.evaluate(async()=>{const r=__journeyRun;Object.assign(r,{elapsed:200,distance:90000,routeDistance:90000,nextObstacle:0,nextBossAt:Infinity,nextRaid:Infinity,nextAllyAt:Infinity,nextPower:Infinity,nextPassport:Infinity,shieldFor:0,graceFor:0,boss:null,raid:null,obstacles:[],pickups:[],__resizeWatch:{}});const {advanceRun}=await import('./runner-core.mjs');advanceRun(r,1/120,()=>.9);r.nextObstacle=Infinity;});
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>__journeyRun.viewportWidth===480);await page.waitForFunction(()=>__journeyRun.__resizeWatch.hit!==undefined);
  const watch=await page.evaluate(()=>__journeyRun.__resizeWatch);assert.ok(Math.abs(watch.etaAfter-watch.etaBefore)<.025,'resize preserva o prazo que restava: '+JSON.stringify(watch));const delta=watch.hit-watch.visible;assert.ok(delta>=(assisted ? .95/.82 : .95)-.025,'não perde reação ao mudar de orientação: '+delta);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('seletor mantém os dois modos de corrida e o acesso à Batalha',async()=>{
 const {context,page,errors}=await open({width:390,height:844});
 try{
  const options=page.locator('#game-mode-chooser label');
  assert.deepEqual((await options.allTextContents()).map(s=>s.trim()),['Modo Infinito','Modo História']);
  assert.equal(await page.locator('#game-mode-chooser .game-battle-link').getAttribute('href'),'battle/');
  assert.equal(await page.getByRole('link',{name:'Modo Batalha',exact:true}).count(),1);
  assert.equal(await page.locator('#game-mode-story').isChecked(),true,'abre na campanha hierárquica');
  await page.locator('#game-mode-story').check();
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  assert.equal(await page.locator('#game').getAttribute('data-run-mode'),'story');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
for(const viewport of [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:1440,height:900}])test(`Batalha ao lado de História na largada ${viewport.width}×${viewport.height}`,async()=>{
 const {context,page,errors}=await open(viewport);
 try{
  const options=page.locator('#game-ready-actions #game-mode-chooser');
  const [infinite,story,battle,practice]=await Promise.all([options.locator('label').nth(0).boundingBox(),options.locator('label').nth(1).boundingBox(),options.locator('.game-battle-link').boundingBox(),options.getByRole('button',{name:'Treinar chefões'}).boundingBox()]);
  const group=await options.boundingBox();
  assert.ok(infinite&&story&&battle&&practice&&group);
  assert.ok(infinite.x+infinite.width<=story.x+1&&story.x+story.width<=battle.x+1&&battle.x+battle.width<=practice.x+1,'quatro opções na mesma linha, sem sobreposição');
  for(const rect of [infinite,story,battle,practice])assert.ok(Math.abs(rect.y-story.y)<2&&rect.x>=group.x-1&&rect.x+rect.width<=group.x+group.width+1&&rect.height>=44,'alvos de toque e limites do seletor');
  assert.equal(await page.locator('.game-result-battle').isVisible(),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await Promise.all([page.waitForURL('**/tanahoraflavio/battle/'),options.getByRole('link',{name:'Modo Batalha',exact:true}).click()]);
  await page.locator('#start').waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.getElementById('start').disabled,null,{timeout:15000});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('Flávio percorre os quadros de corrida durante a partida em ambos os modos',async()=>{
 for(const mode of ['endless','story']){
  const {context,page,errors}=await open({width:900,height:720},{instrument:true});
  try{
   await page.locator(mode==='story'?'#game-mode-story':'#game-mode-infinite').check();
   await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
   await page.evaluate(()=>{
    const r=globalThis.__journeyRun;
    for(const key of ['nextObstacle','nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
    globalThis.__heroSteps=[];
   });
   await page.waitForFunction(()=>__journeyRun.distance>100&&new Set((globalThis.__heroSteps||[]).filter(n=>n>=0&&n<8)).size>=6,null,{timeout:3000});
   const state=await page.evaluate(()=>({frames:[...new Set(__heroSteps.filter(n=>n>=0&&n<8))],distance:__journeyRun.distance,status:__journeyRun.status,mode:__journeyRun.mode}));
   assert.ok(state.frames.length>=6,'não pode deslizar sempre na mesma pose: '+mode);
   assert.ok(state.distance>100&&state.status==='running','a corrida física continua');
   assert.equal(state.mode,mode);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

for(const [mode,viewport] of [['story',{width:390,height:844}],['endless',{width:900,height:720}]])test('o cenário passa na corrida com redução automática de efeitos: '+mode,async()=>{
 const {context,page,errors}=await open(viewport,{instrument:true,reducedMotion:'reduce'});
 try{
  await page.locator(mode==='story'?'#game-mode-story':'#game-mode-infinite').check();
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{
   const r=__journeyRun;
   for(const key of ['nextObstacle','nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];
  });
  assert.equal(await page.locator('#game').getAttribute('data-reduced-motion'),'true','OS reduced motion still applies to effects');
  await page.waitForFunction(()=>__journeyRun.distance>50);
  const before=await page.evaluate(()=>({distance:__journeyRun.distance,scroll:__sceneGeometry.scrollDistance,clouds:__sceneGeometry.clouds,layers:__sceneGeometry.layers.map(l=>({scale:l.scale,segment:l.segments.find(s=>s.x>=__sceneGeometry.width*.25&&s.x<=__sceneGeometry.width)}))}));
  assert.ok(Number.isFinite(before.scroll),'the live runner must select physical scrolling, not static geometry');
  assert.ok(before.layers.every(l=>l.segment));
  await page.waitForFunction(d=>__journeyRun.distance>d+100,before.distance);
  const after=await page.evaluate(b=>({scroll:__sceneGeometry.scrollDistance,clouds:__sceneGeometry.clouds,positions:b.layers.map((l,i)=>__sceneGeometry.layers[i].segments.find(s=>s.segmentIndex===l.segment.segmentIndex)?.x),status:__journeyRun.status,mode:__journeyRun.mode}),before);
  assert.ok(after.scroll>before.scroll+70);
  for(let i=0;i<3;i++)assert.ok(Math.abs(before.layers[i].segment.x-after.positions[i]-(after.scroll-before.scroll)*before.layers[i].scale)<1e-6,'physical parallax layer '+i+' moves left');
  assert.deepEqual(after.clouds,before.clouds);
  assert.equal(after.status,'running');assert.equal(after.mode,mode);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('a opção explícita de efeitos reduzidos mantém o cenário estático durante a corrida',async()=>{
 const {context,page,errors}=await open({width:390,height:844},{instrument:true,reducedMotion:'no-preference'});
 try{
  await page.locator('#game-settings summary').click();
  await page.locator('#game-effects').selectOption('reduce');
  await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
  await page.evaluate(()=>{
   const r=__journeyRun;
   for(const key of ['nextObstacle','nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];
  });
  await page.waitForFunction(()=>__journeyRun.distance>50);
  const before=await page.evaluate(()=>({distance:__journeyRun.distance,road:__sceneGeometry.roadOffset,layers:__sceneGeometry.layers.map(l=>l.segments.map(s=>({x:s.x,stationary:s.stationary})))}));
  await page.waitForFunction(d=>__journeyRun.distance>d+100,before.distance);
  const after=await page.evaluate(()=>({road:__sceneGeometry.roadOffset,layers:__sceneGeometry.layers.map(l=>l.segments.map(s=>({x:s.x,stationary:s.stationary})))}));
  assert.equal(before.road,0);assert.equal(after.road,0);
  assert.ok(after.layers.every(l=>l.every(s=>s.stationary)));
  assert.deepEqual(after.layers,before.layers);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
