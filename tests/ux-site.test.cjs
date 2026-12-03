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
async function open({instrument=false,instrumentAudio=false,instrumentCasting=false,instrumentHero=false,instrumentThreats=false,instrumentSprites=false,instrumentCrowd=false,init,blockEntry=false,blockSupports=false,legacyFirst=false,initialSearch='',...options}={}){
 const context=await browser.newContext(options);
 await context.route(/^https:\/\//,route=>route.abort());
 if(blockSupports)await context.route(url=>/\/assets\/(?:allies-motion-|redesign\/allies[a-d]\.webp)/.test(url.pathname),route=>route.abort());
 if(init)await context.addInitScript(init);
 if(instrument){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-core.mjs'),'utf8');
  await context.route('**/runner-core.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalCreateRun=createRun;createRun=(...args)=>{const run=originalCreateRun(...args);globalThis.__testRun=run;return run;};'}));
 }
 if(instrumentThreats){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-art.mjs'),'utf8');
  await context.route('**/runner-art.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalThreat=drawThreat;drawThreat=(ctx,item,ground,phase,options)=>{const rows=(globalThis.__threatFrames??=[]);rows.push({id:item.testId||item.type,x:item.x,passed:item.passed,phase});if(rows.length>1500)rows.shift();return originalThreat(ctx,item,ground,phase,options);};'}));
 }
 if(instrumentHero){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-character-art.mjs'),'utf8');
  await context.route('**/runner-character-art.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalShot=drawHeroShot;drawHeroShot=(ctx,args)=>{const rows=(globalThis.__heroPoses??=[]);rows.push({...args});if(rows.length>600)rows.shift();return originalShot(ctx,args);};'}));
 }
 if(instrumentCasting){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-boss-art.mjs'),'utf8');
  await context.route('**/runner-boss-art.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalHover=drawHoverEnemy;drawHoverEnemy=(ctx,args)=>{const rows=(globalThis.__castPoses??=[]);rows.push({...args});if(rows.length>600)rows.shift();return originalHover(ctx,args);};'}));
 }
 if(instrumentSprites){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-sprites.mjs'),'utf8');
  await context.route('**/runner-sprites.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+`
import {imageComponents,facePixel} from '../tools/hero-image-components.mjs';
const drawOriginal=drawSpriteActor;
const readHeroPixels=(args,output)=>{
 const g=new OffscreenCanvas(360,360).getContext('2d'),pivot=60,floor=104;
 g.scale(3,3);drawOriginal(g,{...args,x:pivot,y:floor});
 const {data}=g.getImageData(0,0,360,360);let left=360,right=-1,top=360,bottom=-1;
 for(let i=3;i<data.length;i+=4)if(data[i]>128){const x=((i-3)/4)%360,y=Math.floor((i-3)/4/360);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 output.width=(right-left+1)/3;output.height=(bottom-top+1)/3;output.sole=(bottom+1)/3-floor;
 let headLeft=360,headRight=-1;
 for(let y=top+5;y<=top+38;y++)for(let x=left;x<=right;x++)if(data[(y*360+x)*4+3]>128){headLeft=Math.min(headLeft,x);headRight=Math.max(headRight,x);}
 output.headWidth=(headRight-headLeft+1)/3;
 output.faceWidth=imageComponents(data,360,360,facePixel)[0].width/3;
 output.fullStandingHeight=94*args.scale;
 output.torsoRows=0;
 for(let y=-32;y<=-17;y++){
  let purple=0;for(let x=-40;x<10;x++){
   const i=(Math.round((floor+y)*3)*360+Math.round((pivot+x)*3))*4;
   const [r,g,b,a]=data.slice(i,i+4);if(a>128&&r>35&&b>r*.95&&b>g*1.3)purple++;
  }
  if(purple>=4)output.torsoRows++;
 }
};
drawSpriteActor=(c,args)=>{
 const rows=(globalThis.__actorMotion??=[]),row={type:args.type,facing:args.facing,frame:spriteFrameFor(args.type,args)?.index};
 if(globalThis.__measureHero&&args.type==='flavio'){
  const p=globalThis.__testRun?.player,last=rows.at(-1);
  row.standing=!!args.standing;row.stance=p?.sliding?'slide':p?.crouching?'crouch':'run';row.y=args.y;row.shooting=!!args.slideShot;
  row.bend=args.crouchPose??0;row.skid=args.slidePose??0;row.travel=args.slidePhase??0;row.action=heroActionFrameFor(args);
  row.sample=row.stance==='slide'?(row.skid>.91?'slide':row.skid>=.38?'slide-in':'unstable'):
   row.stance==='crouch'?(row.skid>.14?'slide-out':row.bend>.9?'crouch':row.bend>=.32?'crouch-in':'unstable'):
   row.bend<=.12&&row.skid<=.12?'run':'rise';
  if(row.sample!==last?.sample||row.shooting!==last?.shooting||row.action!==last?.action)readHeroPixels(args,row);
 }
 rows.push(row);if(rows.length>1000)rows.shift();return drawOriginal(c,args);
};`}));
 }
 if(instrumentCrowd){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-campaign-art.mjs'),'utf8');
  await context.route('**/runner-campaign-art.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalCrowd=drawCampaignCrowd;drawCampaignCrowd=(ctx,args)=>{const frames=(globalThis.__crowdFrames??=[]);frames.push(args);if(frames.length>300)frames.shift();return originalCrowd(ctx,args);};'}));
 }
 if(instrumentAudio){
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner-audio.mjs'),'utf8');
  await context.route('**/runner-audio.mjs*',route=>route.fulfill({contentType:'text/javascript',body:source+'\nconst originalAudio=createGameAudio;createGameAudio=(...args)=>{const audio=originalAudio(...args),effect=audio.effect,shot=audio.enemyShot,movement=audio.movement;globalThis.__testEffects=[];globalThis.__enemyShotCalls=[];audio.enemyShot=(actor,weapon)=>{__enemyShotCalls.push({actor,weapon});return shot(actor,weapon);};audio.effect=(name)=>{__testEffects.push(name);return effect(name);};audio.movement=(name)=>{__testEffects.push(name);return movement(name);};return audio;};'}));
 }
 if(blockEntry)await context.route('**/runner.mjs*',route=>route.abort());
 if(legacyFirst){
  let first=true;
  await context.route(url=>url.pathname==='/tanahoraflavio/',async route=>{
   if(!first)return route.continue();first=false;
   let html=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/index.html'),'utf8');
   html=html.replace(/<details class="game-settings"[\s\S]*?<\/details>/,'').replace(/<script defer src="runner-bootstrap[^>]+><\/script>/,'<script type="module" src="./runner.mjs?legacy=1"></script>');
   await route.fulfill({contentType:'text/html',body:html});
  });
 }
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(2500);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+initialSearch,{waitUntil:legacyFirst?'commit':'load'});
 return {context,page,errors};
}
async function begin(page){
 await page.locator('#game').scrollIntoViewIfNeeded();
 await page.getByRole('button',{name:'Começar corrida',exact:true}).click();
 await page.evaluate(()=>{if(globalThis.__testRun)__testRun.nextObstacle=1000;});
}

for(const width of [390,900])test(`treino direto seleciona, repete e encerra encontros sem alterar o recorde: ${width}px`,async()=>{
 const mobile=width===390;
 const {context,page,errors}=await open({instrument:true,viewport:{width,height:mobile?844:720},hasTouch:mobile,isMobile:mobile,
  init:()=>localStorage.setItem('tanahoraflavio.runner.best.metres.v2','321')});
 try{
  await page.waitForFunction(()=>document.getElementById('game-start').disabled===false,null,{timeout:12000});
  await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('#game-settings #game-practice').count(),0);
  await page.locator('#game-settings summary').click();
  const entry=page.locator('#game-mode-chooser').getByRole('button',{name:'Treinar chefões',exact:true});
  if(mobile)await entry.tap();else await entry.press('Enter');
  const practice=page.getByRole('dialog',{name:'Treinar chefões'});
  await practice.waitFor();
  await page.keyboard.press('Escape');
  await practice.waitFor({state:'hidden'});
  assert.ok(await entry.evaluate(button=>document.activeElement===button),'closing returns focus to the menu');
  if(mobile)await entry.tap();else await entry.press('Enter');
  assert.equal(await page.locator('#game-practice button').count(),22,'all mandatory and optional encounters are selectable');
  const ids=await page.locator('#game-practice button').evaluateAll(buttons=>buttons.map(button=>button.dataset.practiceId));
  assert.equal(new Set(ids).size,22);
  for(const id of ['ana-elisa','povo','lula','jones'])assert.ok(ids.includes(id),id+' is available');
  await page.locator('[data-practice-id="lula"]').click();
  await practice.waitFor({state:'hidden'});
  await page.waitForFunction(()=>__testRun.boss?.type==='lula'&&__testRun.boss.phase!=='intro');
  assert.equal(await page.locator('#game-settings').evaluate(node=>node.open),false);
  assert.equal(await page.evaluate(()=>__testRun.practice.role),'final-boss');
  assert.match(await page.locator('#game-phase').textContent(),/Treino/);
  assert.equal(await page.locator('#game-stage-progress').isVisible(),false,'practice does not display campaign progress');
  assert.equal(await page.locator('#game-route .is-done').count(),0,'practice does not mark earlier maps completed');
  const track=page.locator('#runner-canvas');
  await track.focus();
  if(mobile){
   await track.dispatchEvent('pointerdown',{button:0,pointerId:801,pointerType:'touch',isPrimary:true,clientX:110,clientY:110});
   await track.dispatchEvent('pointerdown',{button:0,pointerId:802,pointerType:'touch',isPrimary:false,clientX:170,clientY:110});
  }else await page.keyboard.down('j');
  await page.waitForFunction(()=>__testRun.shotsFired>0);
  if(mobile){
   await track.dispatchEvent('pointerup',{pointerId:802,pointerType:'touch'});
   await track.dispatchEvent('pointercancel',{pointerId:801,pointerType:'touch'});
  }else await page.keyboard.up('j');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.waitForFunction(()=>__testRun.status==='won');
  assert.equal(await page.locator('#game-ballot').isVisible(),false,'the training final never opens the campaign ballot');
  assert.match(await page.locator('#game-overlay-title').textContent(),/Treino concluído/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('tanahoraflavio.runner.best.metres.v2')),'321');
  await page.getByRole('button',{name:'Repetir treino',exact:true}).click();
  await page.waitForFunction(()=>__testRun.status==='running'&&__testRun.boss?.type==='lula');
  await page.evaluate(()=>{
   const r=__testRun;r.player.hp=1;r.player.y=0;r.shieldFor=r.graceFor=0;
   r.obstacles=[{type:'barrier',action:'jump',x:r.player.x,width:48,height:80,speed:0}];
  });
  await page.waitForFunction(()=>__testRun.status==='over');
  assert.match(await page.locator('#game-status').textContent(),/Toque em Repetir treino\./);
  await page.getByRole('button',{name:'Repetir treino',exact:true}).click();
  await page.waitForFunction(()=>__testRun.status==='running'&&__testRun.boss?.type==='lula');
  const trainingMenu=page.getByRole('button',{name:'Treino',exact:true});
  await trainingMenu.click();
  const elapsed=await page.evaluate(()=>__testRun.elapsed);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>__testRun.elapsed),elapsed,'the encounter is suspended while the selection is open');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement?.id==='runner-canvas');
  await trainingMenu.click();
  await page.locator('[data-practice-id="povo"]').click();
  await page.waitForFunction(()=>__testRun.status==='running'&&__testRun.boss?.type==='povo');
  await page.waitForFunction(()=>Number(document.getElementById('game-score').textContent.replace(/\D/g,''))>321);
  await page.evaluate(()=>{
   const r=__testRun;r.player.hp=1;r.player.y=0;r.shieldFor=r.graceFor=0;
   r.obstacles=[{type:'barrier',action:'jump',x:r.player.x,width:48,height:80,speed:0}];
  });
  await page.waitForFunction(()=>__testRun.status==='over');
  assert.equal(await page.evaluate(()=>localStorage.getItem('tanahoraflavio.runner.best.metres.v2')),'321','a traversal training score above the record never overwrites it');
  await trainingMenu.click();
  await page.locator('[data-practice-id="jones"]').click();
  await page.waitForFunction(()=>__testRun.boss?.type==='jones');
  assert.deepEqual(await page.evaluate(()=>__testRun.ownedPowers),['ivermectina'],'switching to an optional encounter starts an independent run');
  await trainingMenu.click();
  await page.getByRole('button',{name:'Voltar à corrida',exact:true}).click();
  await page.waitForFunction(()=>__testRun.status==='running'&&!__testRun.practice&&!__testRun.boss);
  assert.equal(await page.evaluate(()=>__testRun.bossesDefeated),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('tanahoraflavio.runner.best.metres.v2')),'321');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('a route gap has visible terrain and its own outcome instead of a police capture',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:720}});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun;for(const key of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];r.terrain.nextAt=Infinity;const {beginTerrain}=await import('./runner-terrain.mjs');beginTerrain(r);
  });
  await page.waitForFunction(()=>__testRun.status==='over',null,{timeout:5000});
  assert.equal(await page.locator('#game-overlay-title').textContent(),'Caiu no vão!');
  assert.equal(await page.locator('#game-captured').isVisible(),false);
  assert.match(await page.locator('#game-overlay-copy').textContent(),/pule.*plataforma/i);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const remapped of [false,true])test(`crouch-forward draws a distinct extended grounded slide (${remapped?'remapped keys':'arrow keys'})`,async()=>{
 const init=remapped?()=>localStorage.setItem('tanahoraflavio.runner.preferences.v1',JSON.stringify({controls:{keyboard:{crouch:['KeyH'],right:['KeyL']}}})):undefined;
 const down=remapped?'h':'ArrowDown',forward=remapped?'l':'ArrowRight';
 const {context,page,errors}=await open({instrument:true,instrumentSprites:true,init,viewport:{width:900,height:720}});
 try{
  await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;for(const key of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];r.terrain.nextAt=Infinity;globalThis.__measureHero=true;
  });
  await page.locator('#runner-canvas').focus();
  await page.waitForFunction(()=>__actorMotion.some(p=>p.sample==='run'&&p.width>0));
  await page.keyboard.down(down);
  await page.waitForFunction(()=>__actorMotion.some(p=>p.sample==='crouch'&&p.width>0));
  await page.keyboard.down(forward);
  await page.waitForFunction(()=>__testRun.player.sliding&&__testRun.player.x>200&&__actorMotion.some(p=>p.sample==='slide'&&p.action===6&&p.width>0));
  const {running,descending,crouch,entry,slideIn,slide}=await page.evaluate(()=>{
   const sample=(kind,action)=>__actorMotion.find(p=>p.sample===kind&&p.width>0&&(action===undefined||p.action===action));
   return {running:sample('run'),descending:sample('crouch-in'),crouch:sample('crouch'),entry:sample('slide-in',4),slideIn:sample('slide-in',5),slide:sample('slide',6)};
  });
  assert.equal(running.action,null,'corrida mantém suas ilustrações originais');
  assert.ok(descending.action>=0&&descending.action<2&&crouch.action>=2&&crouch.action<=3,'abaixar tem uma sequência própria');
  assert.ok(entry.action===4&&slideIn.action===5&&slide.action===6,'deslizar tem carga, extensão e chegada ao quadro comprido');
  assert.ok(entry.height<=running.fullStandingHeight&&entry.torsoRows>=6&&entry.width<slideIn.width,'a entrada tem tronco visível e a perna ainda recolhida');
  assert.ok(crouch.height>=51&&running.height>crouch.height+12,'o joelho dobra sem encolher o herói: '+JSON.stringify({running,crouch}));
  assert.ok(descending.height>crouch.height+4&&descending.height<=running.fullStandingHeight+1,'a queda passa pela dobra intermediária: '+JSON.stringify({running,descending,crouch}));
  assert.ok(slide.height>=38&&slide.height<=70&&slide.height<crouch.height-2,'o deslize baixa mais que o agachamento: '+JSON.stringify({slide,crouch}));
  assert.ok(crouch.headWidth>=running.headWidth*.83&&crouch.headWidth<=running.headWidth*1.20,'o agachamento original mantém a cabeça');
  assert.ok(slide.torsoRows>=6,'o deslize mantém o tronco desenhado: '+JSON.stringify(slide));
  for(const low of [crouch,slide])assert.ok(low.faceWidth>=running.faceWidth*.95&&low.faceWidth<=running.faceWidth*1.05,'agachar e deslizar não encolhem o personagem: '+JSON.stringify({running,low}));
  assert.ok(slideIn.width>crouch.width+2&&slideIn.width<slide.width,'a perna estende progressivamente: '+JSON.stringify({slideIn,slide,crouch}));
  assert.ok(slide.width>=crouch.width+8,`a perna projetada alonga a silhueta: ${JSON.stringify({slide,crouch})}`);
  assert.ok(Math.abs(slide.sole)<=1.5&&slide.y===crouch.y,'as solas permanecem apoiadas no mesmo piso');
  await page.keyboard.press('j');
  await page.waitForFunction(()=>__actorMotion.some(p=>p.stance==='slide'&&p.shooting&&p.width>0));
  const shot=await page.evaluate(()=>__actorMotion.find(p=>p.stance==='slide'&&p.shooting&&p.width>0));
  assert.ok(shot.height<=70&&shot.y===slide.y&&Math.abs(shot.sole)<=1.5,'disparar preserva a postura e o contato com o solo');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,'../ux-captures/slide-'+(remapped?'remapped':'arrows')+'.png')});
  await page.keyboard.up(forward);
  await page.waitForFunction(()=>!__testRun.player.sliding&&__testRun.terrain.active===null&&__actorMotion.at(-1)?.sample==='crouch');
  assert.ok(await page.evaluate(()=>__actorMotion.some(p=>p.sample==='slide-out'&&p.action===7&&p.travel>0&&p.width>0)),'a perna não volta para o primeiro quadro quando solta frente');
  await page.keyboard.up(down);
  await page.waitForFunction(()=>__testRun.status==='running'&&__actorMotion.at(-1)?.sample==='run');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Infinito opens its own air corridor on the narrow screen without the suspended panel',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await page.getByRole('radio',{name:'Modo Infinito',exact:true}).check();await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;for(const key of ['nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];r.nextObstacle=2;r.routeDistance=r.distance=26600-1;r.terrain.lessonCompleted=true;
  });
  await page.waitForFunction(()=>__testRun.terrain.active?.flight?.to==='florida');
  const state=await page.evaluate(()=>({from:__testRun.terrain.active.flight.from,ceilings:__testRun.terrain.active.ceilings.length,obstacles:__testRun.obstacles.length}));
  assert.deepEqual(state,{from:'paraguai',ceilings:0,obstacles:0});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('an ally pickup holds Flávio facing forward with a visible three-second shield while reserves stay cumulative',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentSprites:true,viewport:{width:900,height:720}});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const key of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];});
  await page.locator('#runner-canvas').focus();await page.keyboard.down('a');
  await page.waitForFunction(()=>__actorMotion.filter(p=>p.type==='flavio').at(-1)?.facing===-1);
  await page.evaluate(()=>{const r=__testRun;r.pickups=[{type:'ally',allyId:'michelle',x:r.player.x+17,y:25,speed:0}];});
  await page.waitForFunction(()=>__testRun.allyShieldFor>0);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(()=>__actorMotion.filter(p=>p.type==='flavio').at(-1)?.facing),1,'temporary shield faces the route even when moving backward');
  const state=await page.evaluate(()=>({shield:__testRun.shieldFor,parts:__testRun.allyShieldProgress,reserves:__testRun.reserveShields}));
  assert.ok(state.shield>2.5&&state.shield<=3);assert.equal(state.parts,1);assert.equal(state.reserves,0);
  await page.waitForFunction(()=>__testRun.allyShieldFor===0,null,{timeout:4500});
  await page.waitForFunction(()=>__actorMotion.filter(p=>p.type==='flavio').at(-1)?.facing===-1);
  await page.keyboard.up('a');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Soraya victory announces the earned double jump using the remapped key and held input never adds air jumps',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentAudio:true,viewport:{width:900,height:720},init:()=>localStorage.setItem('tanahoraflavio.runner.preferences.v1',JSON.stringify({controls:{keyboard:{jump:['KeyK']}}}))});
 try{
  await begin(page);await page.evaluate(async()=>{
   const r=__testRun,{storyBossAt,nextStoryBossDistance}=await import('./runner-bosses.mjs');
   for(const key of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.bossesDefeated=6;r.routeDistance=r.distance=nextStoryBossDistance(6);
   r.boss={...storyBossAt(6),combat:true,hp:0,maxHp:32,phase:'recover',phaseFor:100,fired:0,total:32,remaining:0,nextAttack:100};
  });
  await page.waitForFunction(()=>__testRun.movementSkills.doubleJump);
  assert.match(await page.locator('#game-power-reward').textContent(),/Duplo pulo.*K de novo no ar/);
  await page.locator('#runner-canvas').focus();await page.keyboard.down('k');await page.waitForFunction(()=>__testRun.player.y>50);
  assert.equal(await page.evaluate(()=>__testRun.player.airJumpsUsed),0,'holding the first press cannot perform the second leap');
  await page.keyboard.up('k');await page.keyboard.press('k');await page.waitForFunction(()=>__testRun.player.airJumpsUsed===1);
  await page.keyboard.press('k');assert.equal(await page.evaluate(()=>__testRun.player.airJumpsUsed),1,'third air press cannot add an impulse');
  await page.waitForFunction(()=>__testRun.player.grounded&&__testRun.player.y===0,null,{timeout:3000});
  assert.equal(await page.evaluate(()=>__testRun.player.airJumpsUsed),0);assert.equal(await page.evaluate(()=>__testEffects.filter(id=>id==='jump').length),2);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('a double jump from a raised platform keeps the complete hero inside the camera without changing the jump',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:720}});
 try{
  await begin(page);
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner.mjs'),'utf8'),corePath=source.match(/from ["']([^"']*runner-core[^"']*)["']/)[1];
  await page.evaluate(async corePath=>{
   const core=await import(corePath),r=__testRun;
   for(const key of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];r.terrain.nextAt=Infinity;r.movementSkills.doubleJump=true;
   r.terrain.active={kind:'gap-platform',age:2,speed:0,warningFor:2.3,gaps:[],ceilings:[],platforms:[{x:40,width:360,y:40}]};
   Object.assign(r.player,{x:120,y:40,velocity:0,supportY:40,grounded:true,airJumpsUsed:0});
   core.jumpRun(r);while(r.player.velocity>0)core.advanceRun(r,1/120);core.jumpRun(r);while(r.player.velocity>0)core.advanceRun(r,1/120);
   globalThis.__platformJumpPeak=r.player.y;globalThis.__heroRenderedTop=null;
   const original=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(...a){
    if(this.canvas.id==='runner-canvas'&&a.length===9&&a[0]?.src?.includes('flavio-motion')){
     __heroRenderedTop=this.getTransform().transformPoint(new DOMPoint(a[5],a[6])).y/(this.canvas.height/300);
    }
    return original.apply(this,a);
   };
  },corePath);
  await page.waitForFunction(()=>__heroRenderedTop!==null);
  assert.ok(await page.evaluate(()=>__platformJumpPeak>190),'camera fix preserves full jump strength');
  assert.ok(await page.evaluate(()=>__heroRenderedTop>=6),'hair and face remain inside the visible canvas');
  const alpha=await page.locator('#runner-canvas').evaluate(c=>c.getContext('2d').getImageData(c.width/2,2,1,1).data[3]);
  assert.equal(alpha,255,'camera exposes painted sky, without stale or transparent strips');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('jacaré conta dez segundos sem W, toque, mouse ou gamepad para recuperar',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true,init:()=>{window.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pads});}});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport','nextPickup'])r[k]=Infinity;r.obstacles=[];r.shieldFor=Infinity;r.pickups=[{type:'ze-gotinha',x:r.player.x+17,y:20,speed:0}];window.__pads=[{connected:true,id:'Controle de teste',index:0,axes:[0,0],buttons:[{pressed:false,value:0}]}];});
  const canvas=page.locator('#runner-canvas'),hud=page.locator('#game-jacare-progress');
  await canvas.focus();await hud.waitFor();
  assert.match(await hud.textContent(),/Retorno automático/);
  assert.equal(await hud.getAttribute('aria-valuemax'),'10');
  const originalX=await page.evaluate(()=>__testRun.player.x);
  await page.keyboard.press('w');
  const {x,y,width,height}=await canvas.boundingBox();
  await page.touchscreen.tap(x+width/2,y+height/2);
  await page.evaluate(()=>__pads[0].buttons[0]={pressed:true,value:1});
  await page.keyboard.down('ArrowRight');await page.waitForFunction(x=>__testRun.player.x>x,originalX);await page.keyboard.up('ArrowRight');
  await page.evaluate(()=>__pads[0].buttons[0]={pressed:false,value:0});
  assert.equal(await page.evaluate(()=>__testRun.player.isJacare),true);
  assert.equal(await page.evaluate(()=>__testRun.player.velocity),0);
  await page.evaluate(()=>{__testRun.player.jacareAge=9.85;__testRun.player.nextJacareThreat=Infinity;__testRun.obstacles=[];});
  await page.waitForFunction(()=>!__testRun.player.isJacare);
  assert.equal(await page.evaluate(()=>__testRun.player.jacareProgress),10);
  await hud.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('clique de mouse sem PointerEvent não acelera a recuperação automática',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:720},init:()=>{delete window.PointerEvent;}});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport','nextPickup'])r[k]=Infinity;r.obstacles=[];r.shieldFor=Infinity;r.pickups=[{type:'ze-gotinha',x:r.player.x+17,y:20,speed:0}];});
  const hud=page.locator('#game-jacare-progress');await hud.waitFor();
  await page.locator('#runner-canvas').click();
  assert.equal(await page.evaluate(()=>__testRun.player.isJacare),true);
  assert.equal(await page.evaluate(()=>__testRun.player.jacareProgress===Math.floor(__testRun.player.jacareAge)),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('a contagem não elimina a última ampola nem aceita W como recuperação',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport','nextPickup'])r[k]=Infinity;r.obstacles=[];r.player.hp=1;r.pickups=[{type:'ze-gotinha',x:r.player.x+17,y:20,speed:0}];});
  const hud=page.locator('#game-jacare-progress'),canvas=page.locator('#runner-canvas');
  await canvas.focus();await hud.waitFor();
  assert.equal(await page.evaluate(()=>__testRun.obstacles.filter(o=>o.type==='pfizer-ampoule').length),3);
  await canvas.evaluate(c=>{for(let i=0;i<5;i++)for(const type of ['keydown','keyup'])c.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'w',bubbles:true}));});
  assert.equal(await page.evaluate(()=>__testRun.player.isJacare),true);
  await page.evaluate(()=>__testRun.player.jacareAge=9.9);
  await page.waitForFunction(()=>!__testRun.player.isJacare);
  assert.match(await hud.textContent(),/Desvie da última onda/);
  await page.getByText('A ampola acertou Flávio!',{exact:true}).waitFor();
  assert.equal(await page.locator('#game-captured').isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('página do jogo não mostra os três painéis abaixo da pista e mantém preferências na engrenagem',async()=>{
 const {context,page,errors}=await open({viewport:{width:390,height:844}});
 try{
  for(const name of ['Ajudantes e funções','Opções de jogo','Como jogar e créditos']){
   assert.equal(await page.locator('summary').filter({hasText:name}).count(),0,name);
  }
  await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('#game-settings #game-effects').isVisible(),true);
  assert.equal(await page.getByLabel('Ritmo mais tranquilo',{exact:true}).isVisible(),true);
  assert.equal(await page.getByRole('link',{name:'Créditos dos áudios'}).isVisible(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('corrida conserva avisos funcionais sem legendas de música, ação ou transição',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:1440,height:900}});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.obstacles=[];r.nextObstacle=Infinity;r.routeDistance=6800;r.cameo={type:'simone',remaining:4};r.raid={id:71,phase:'warning',remaining:1.2,factIndex:0};});
  await page.waitForFunction(()=>document.querySelector('#game').dataset.raid==='warning');
  assert.equal(await page.locator('#game-transition').isVisible(),false);
  assert.equal(await page.locator('#game-voice-note').evaluate(e=>e.classList.contains('sr-only')),true);
  assert.equal(await page.locator('#game-raid-copy').evaluate(e=>e.classList.contains('sr-only')),true);
  assert.equal(await page.locator('#game-score').isVisible(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:1440,height:900}])test(`teclado atravessa toda a largura útil da pista em ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await page.locator('#game-mode-infinite').check();await begin(page);
  await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];});
  await page.locator('#runner-canvas').focus();const before=await page.evaluate(()=>__testRun.distance);await page.keyboard.down('ArrowRight');
  await page.waitForFunction(()=>__testRun.player.x===__testRun.viewportWidth-75,{},{timeout:6000});
  await page.keyboard.up('ArrowRight');
  const advanced=await page.evaluate(()=>__testRun.distance);assert.ok(advanced>before);
  assert.ok(await page.evaluate(()=>__testRun.player.x>__testRun.viewportWidth*.8));
  await page.keyboard.down('ArrowLeft');await page.waitForFunction(()=>__testRun.player.x===26,{},{timeout:6000});
  await page.keyboard.up('ArrowLeft');
  assert.ok(await page.evaluate(previous=>__testRun.distance>previous,advanced),'a corrida e os metros continuam em cada sentido');
  assert.equal(await page.evaluate(()=>__testRun.status),'running');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('mudar foco limpa teclas sem alterar o relógio do jacaré',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:1440,height:900}});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;r.nextObstacle=r.nextRaid=r.nextBossAt=Infinity;r.obstacles=[];r.player.isJacare=true;r.player.jacareAge=1;r.shieldFor=Infinity;});
  const c=page.locator('#runner-canvas');await c.focus();await page.keyboard.down('ArrowUp');await page.keyboard.down('ArrowRight');
  await page.evaluate(()=>document.getElementById('share').focus({preventScroll:true}));
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);
  await page.keyboard.up('ArrowUp');await page.keyboard.up('ArrowRight');await c.focus();await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(()=>__testRun.player.isJacare),true);
  assert.ok(await page.evaluate(()=>__testRun.player.jacareAge>=1),'o tempo lógico não depende dos comandos');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('soltar uma fonte de agachamento preserva dedo ou outra tecla ainda pressionada',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await begin(page);await page.evaluate(()=>{__testRun.nextObstacle=__testRun.nextBossAt=__testRun.nextRaid=Infinity;__testRun.obstacles=[];});
  const c=page.locator('#runner-canvas');await c.focus();
  await swipeDown(page,96);await page.keyboard.down('ArrowDown');await page.keyboard.up('ArrowDown');
  assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),true,'dedo ainda segura');
  await page.keyboard.down('ArrowDown');await c.dispatchEvent('pointerup',{pointerId:96,pointerType:'touch'});
  assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),true,'tecla ainda segura');
  await page.keyboard.down('KeyS');await page.keyboard.up('ArrowDown');
  assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),true,'S ainda segura');
  await page.keyboard.up('KeyS');assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});


async function swipeDown(page,id=7){
 const track=page.locator('#runner-canvas');
 await track.dispatchEvent('pointerdown',{button:0,pointerId:id,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});
 await track.dispatchEvent('pointermove',{pointerId:id,pointerType:'touch',clientX:100,clientY:135});
}
test('falha de apoios mantém largada funcional e oferece nova tentativa dentro da ajuda',async()=>{
 const {context,page,errors}=await open({instrument:true,blockSupports:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.waitForFunction(()=>__testRun.elapsed>.1);assert.equal(await page.evaluate(()=>__testRun.status),'running');
  assert.equal(await page.evaluate(()=>__testRun.supportAvailable),false);
  await page.locator('#game-settings summary').click();assert.equal(await page.getByRole('button',{name:'Carregar apoios',exact:true}).isVisible(),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('eixo lateral no teclado coexiste com salto e limpa a direção ao perder foco',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.locator('#runner-canvas').focus();await page.keyboard.down('ArrowRight');
  await page.waitForFunction(()=>__testRun.player.x>180);await page.keyboard.press('Space');
  await page.waitForFunction(()=>__testRun.player.y>30&&__testRun.player.x>180);
  await page.keyboard.up('ArrowRight');await page.waitForFunction(()=>__testRun.player.moveHeld===0);
  await page.keyboard.down('KeyA');await page.waitForFunction(()=>__testRun.player.moveHeld===-1);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
test('deslize lateral e segundo dedo para salto mantêm comandos independentes',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await begin(page);const c=page.locator('#runner-canvas');
  await c.dispatchEvent('pointerdown',{button:0,pointerId:21,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});
  await c.dispatchEvent('pointermove',{pointerId:21,pointerType:'touch',clientX:145,clientY:102});
  await page.waitForFunction(()=>__testRun.player.x>145);
  await c.dispatchEvent('pointerdown',{button:0,pointerId:22,pointerType:'touch',isPrimary:false,clientX:200,clientY:110});
  await c.dispatchEvent('pointerup',{pointerId:22,pointerType:'touch',clientX:200,clientY:110});
  await page.waitForFunction(()=>__testRun.player.y>20&&__testRun.player.moveHeld===1);
  await c.dispatchEvent('pointerup',{pointerId:21,pointerType:'touch',clientX:145,clientY:102});
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('primeira visita ensina pular e abaixar sem expor um bloco longo',async()=>{
 const {context,page,errors}=await open({viewport:{width:390,height:844}});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  assert.equal(await page.locator('#game-start-hint').isVisible(),true);
  assert.match(await page.locator('#game-start-hint').textContent(),/pular.*abaixar/i);
  assert.equal(await page.locator('#game-settings').evaluate(e=>e.open),false);
  await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('#game-instructions').isVisible(),true);
  assert.match(await page.locator('[data-bind-action=jump][data-bind-device=keyboard]').textContent(),/Espaço/);assert.match(await page.locator('[data-bind-action=crouch][data-bind-device=keyboard]').textContent(),/S/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('toque mantido no ar agacha ao pousar e cancelamento libera a postura',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await begin(page);await page.locator('#runner-canvas').tap();
  await page.waitForFunction(()=>__testRun.player.y>20);
  await swipeDown(page,7);
  await page.waitForFunction(()=>__testRun.player.y===0);
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),true);
  await page.locator('#runner-canvas').dispatchEvent('pointercancel',{pointerId:7});
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('alternância de agachamento funciona por toque e preferências sobrevivem ao reload',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await page.locator('#game-settings summary').click();
  await page.locator('#game-crouch-mode').selectOption('toggle');
  await page.locator('#game-assist').check();
  await page.locator('#game-effects').selectOption('reduce');
  await page.locator('#game-sound').click();
  await page.reload();
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  assert.equal(await page.locator('#game-crouch-mode').inputValue(),'toggle');
  assert.equal(await page.locator('#game-assist').isChecked(),true);
  assert.equal(await page.locator('#game-effects').inputValue(),'reduce');
  assert.equal(await page.locator('#game-sound').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#runner-canvas').getAttribute('aria-describedby'),'game-instructions');
  await begin(page);await swipeDown(page,7);await page.locator('#runner-canvas').dispatchEvent('pointerup',{pointerId:7,pointerType:'touch'});
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),true);
  await swipeDown(page,7);await page.locator('#runner-canvas').dispatchEvent('pointerup',{pointerId:7,pointerType:'touch'});
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),false);
  assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),false,'segundo deslize desativa a postura');
  assert.equal(await page.evaluate(()=>__testRun.player.velocity),0,'levantar não dispara um salto');
  assert.equal(await page.evaluate(()=>__testRun.assisted),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const target of ['centro','direita'])test(`segurar Abaixar com um dedo permite saltar com outro em ${target}`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 let touch;
 try{
  await begin(page);
  const crouch=await page.locator('#runner-canvas').boundingBox(),jump=crouch;
  const first={id:1,x:crouch.x+crouch.width/2,y:crouch.y+crouch.height/2};
  const second={id:2,x:jump.x+jump.width*(target==='centro'?.4:.8),y:jump.y+jump.height*.3};
  touch=await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});
  first.y+=30;await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[first]});
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),true,'o primeiro dedo desliza e mantém a postura baixa');
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[second]});
  assert.equal(await page.evaluate(()=>__testRun.player.velocity>0),true,'o segundo dedo inicia o salto sem soltar Abaixar');
  // Chromium encerra os contatos informados; manter o dedo de Abaixar ativo.
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[second]});
  await page.waitForFunction(()=>__testRun.player.y===0);
  assert.equal(await page.evaluate(()=>__testRun.player.crouching),true,'ao pousar o primeiro dedo continua abaixando');
  assert.equal(await page.evaluate(()=>__testRun.player.jumpBufferedUntil),0,'o mesmo toque não deixa outro salto pendente');
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[first]});
  assert.equal(await page.evaluate(()=>__testRun.player.crouchHeld),false,'soltar o primeiro dedo libera a postura');
  assert.deepEqual(errors,[]);
 }finally{await touch?.detach();await context.close();}
});

test('salto continua ignorando botão secundário e caneta não primária',async()=>{
 const {context,page,errors}=await open({instrument:true});
 try{
  await begin(page);
  for(const event of [{button:2,pointerType:'mouse',isPrimary:true},{button:2,pointerType:'touch',isPrimary:false},{button:0,pointerType:'pen',isPrimary:false}]){
   await page.locator('#runner-canvas').dispatchEvent('pointerdown',event);
   assert.equal(await page.evaluate(()=>__testRun.player.velocity),0,'entrada filtrada não aciona salto');
   assert.equal(await page.evaluate(()=>__testRun.player.jumpBufferedUntil),0,'entrada filtrada não guarda intenção');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('perda de foco descarta salto que aguardava o pouso',async()=>{
 const {context,page,errors}=await open({instrument:true});
 try{
  await begin(page);
  const state=await page.evaluate(()=>{
   const r=__testRun;r.player.y=2;r.player.velocity=-100;
   const canvas=document.getElementById('runner-canvas');
   canvas.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
   const queued=r.player.jumpBufferedUntil>r.elapsed;
   window.dispatchEvent(new Event('blur'));
   return {queued,deadline:r.player.jumpBufferedUntil,held:r.player.crouchHeld};
  });
  assert.equal(state.queued,true,'o teste realmente pressionou salto no ar');
  assert.equal(state.deadline,0,'voltar à aba não executa uma intenção antiga');
  assert.equal(state.held,false);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(()=>__testRun.player.y===0);
  assert.equal(await page.evaluate(()=>__testRun.player.velocity),0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('salto executado no pouso produz um único efeito de salto',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentAudio:true});
 try{
  await begin(page);
  await page.evaluate(()=>{
   // Establish the first takeoff through the real input path so the Foley
   // director already knows the player is airborne before queuing the next.
   const canvas=document.getElementById('runner-canvas');
   canvas.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
   canvas.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}));
   __testRun.player.y=2;__testRun.player.velocity=-100;
   __testEffects.length=0;
   canvas.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
  });
  await page.waitForFunction(()=>__testRun.player.y>20);
  assert.equal(await page.evaluate(()=>__testEffects.filter(x=>x==='jump').length),1,'o comando guardado tem o mesmo retorno sonoro do salto imediato');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('progresso distingue a rota dos metros e chefão mostra a ação correta',async()=>{
 const {context,page,errors}=await open({instrument:true});
 try{
  await page.locator('#game-mode-infinite').check();await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.routeDistance=3500;r.distance=8500;r.nextBossAt=0;r.bossBag=['lula'];r.nextRaid=Infinity;});
  await page.waitForFunction(()=>document.getElementById('game').dataset.boss==='lula');
  assert.equal(await page.locator('.game-stage-header').isVisible(),true);
  assert.equal(await page.locator('#game-progress').count(),0);
  assert.match(await page.locator('#game-stage-time').textContent(),/ataques|chefão/i);
  assert.match(await page.locator('#game-objective').textContent(),/pule/i);
  await page.evaluate(()=>{__testRun.boss.fired=1;__testRun.boss.nextAttack=.5;});
  await page.waitForFunction(()=>/abaix/i.test(document.getElementById('game-objective').textContent));
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('derrota preserva a frase e explica a evasão do ataque recebido',async()=>{
 const {context,page,errors}=await open({instrument:true});
 try{
  await begin(page);
  await page.evaluate(()=>{__testRun.player.hp=1;__testRun.obstacles=[{x:130,width:46,height:44,type:'hammer',projectile:true,y:29,launchX:150,targetX:137,launchY:29,targetY:29,action:'jump',speed:0}];});
  await page.waitForFunction(()=>__testRun.status==='over');
  assert.equal(await page.locator('#game-overlay-title').textContent(),'Foi pego pela Polícia Federal!');
  assert.equal(await page.locator('#game-overlay-copy').isVisible(),true);
  assert.match(await page.locator('#game-overlay-copy').textContent(),/martelo.*salto/i);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:1440,height:900}])test(`forma machucada e cura pendente ficam visíveis fora da pista em ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt'])r[k]=Infinity;
   r.obstacles=[];r.pickups=[];r.player.hp=1;
  });
  const cue=page.getByRole('status',{name:'Condição de Flávio'});
  await cue.waitFor({state:'visible'});assert.equal(await cue.textContent(),'Machucado');
  const [badge,board,track]=await Promise.all([cue.boundingBox(),page.locator('.game-scoreboard').boundingBox(),page.locator('#runner-canvas').boundingBox()]);
  assert.ok(badge.x>=board.x&&badge.x+badge.width<=board.x+board.width);
  assert.ok(badge.y+badge.height<track.y,'indicador não esconde a pista');
  await page.evaluate(()=>{
   const r=__testRun;r.player.recoveryPending=true;
   r.terrain.active={id:1,kind:'passage',age:0,speed:0,gaps:[],platforms:[],ceilings:[{x:r.player.x-40,width:420,bottom:70,top:110}]};
  });
  await page.waitForFunction(()=>document.getElementById('game-form-status').textContent==='Cura pendente');
  assert.equal(await cue.isVisible(),true);
  await page.evaluate(()=>{__testRun.terrain.active=null;});
  await cue.waitFor({state:'hidden'});assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('pista abre ampla em paisagem e Escape não recolhe nem pausa',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:844,height:390},hasTouch:true,isMobile:true});
 try{
  assert.equal(await page.locator('#game-expand').count(),0);
  await begin(page);
  const track=await page.locator('#runner-canvas').boundingBox();
  assert.ok(track.height>=175,`ampliação em paisagem mantém uma pista legível: ${track.height}px`);
  for(const id of ['runner-canvas']){
   const r=await page.locator('#'+id).boundingBox();assert.ok(r.y>=0&&r.y+r.height<=391,`${id} cabe no modo ampliado: ${JSON.stringify(r)}`);
  }
  await page.locator('#runner-canvas').press('Escape');
  assert.equal((await page.locator('#runner-canvas').boundingBox()).width,track.width);
  assert.equal(await page.locator('#game').getAttribute('data-run-state'),'running');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('falha de módulo oferece recarregar em vez de carregar eternamente',async()=>{
 const {context,page,errors}=await open({blockEntry:true});
 try{
  await page.waitForFunction(()=>document.getElementById('game-start').textContent==='Recarregar jogo',null,{timeout:2500});
  assert.equal(await page.locator('#game-start').isEnabled(),true);
  assert.equal(await page.locator('#game-loading-note').isVisible(),true);
  assert.match(await page.locator('#game-loading-note').textContent(),/carregar|conexão/i);
  assert.match(await page.locator('#days').textContent(),/^\d+$/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('controles aguardam a inicialização antes de aceitar mudanças',async()=>{
 const {context,page,errors}=await open({blockEntry:true});
 try{
  for(const id of ['game-sound','game-crouch-mode','game-effects','game-assist']){
   assert.equal(await page.locator('#'+id).isEnabled(),false,`${id} não aceita ação que seria perdida antes do módulo`);
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('ajustes e início continuam funcionando com armazenamento bloqueado',async()=>{
 const {context,page,errors}=await open({instrument:true,init:()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}})});
 try{
  await page.locator('#game-settings summary').click();
  await page.locator('#game-assist').check();await page.locator('#game-sound').click();
  await begin(page);await page.locator('#runner-canvas').click();
  assert.equal(await page.locator('#game').getAttribute('data-run-state'),'running');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('HUD do chefão fica no canto direito da pista sem deslocar pista ou controles',async()=>{
 for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  const {context,page,errors}=await open({instrument:true,viewport});
  try{
   await page.locator('#game-mode-infinite').check();await begin(page);
   const beforeCanvas=await page.locator('#runner-canvas').boundingBox(),beforeControls=await page.locator('#runner-canvas').boundingBox();
   await page.evaluate(()=>{__testRun.nextBossAt=0;__testRun.bossBag=['lula'];__testRun.nextRaid=1000;});
   await page.waitForFunction(()=>document.getElementById('game').dataset.boss==='lula');
   const canvas=await page.locator('#runner-canvas').boundingBox(),hud=await page.locator('#game-boss').boundingBox();
   const overlaps=canvas.x<hud.x+hud.width&&hud.x<canvas.x+canvas.width&&canvas.y<hud.y+hud.height&&hud.y<canvas.y+canvas.height;
   assert.equal(overlaps,true,`HUD fica dentro da pista em ${viewport.width}px`);
   assert.ok(hud.x>=canvas.x+canvas.width*.8,'chefe fica no canto direito');
   assert.ok(hud.x+hud.width<=canvas.x+canvas.width&&hud.y>=canvas.y&&hud.y+hud.height<=canvas.y+canvas.height,'painel inteiro cabe na pista');
   const controls=await page.locator('#runner-canvas').boundingBox();
   assert.ok(Math.abs(beforeCanvas.y-canvas.y)<1,'entrada do chefe não desloca a pista');
   assert.ok(Math.abs(beforeControls.y-controls.y)<1,'entrada do chefe não desloca os comandos');
   if(viewport.width===844)assert.ok(hud.y+hud.height<=391,`HUD cabe na ampliação: ${JSON.stringify(hud)}`);
   for(const event of ['raid','transition']){
    await page.evaluate(event=>{
     const r=__testRun;r.boss=null;r.nextBossAt=1e9;r.nextRaid=1000;
     r.raid=event==='raid'?{phase:'warning',remaining:2,factIndex:0,id:1}:null;
     r.routeDistance=event==='transition'?6800:1000;
    },event);
    if(event==='transition'){
     await page.waitForFunction(()=>document.getElementById('game-transition-name').textContent==='Rio de Janeiro');
     assert.equal(await page.locator('#game-transition').isVisible(),false,'a transição acontece no cenário, sem legenda');
    }else{
     await page.waitForFunction(()=>!document.getElementById('game-raid').hidden);
     assert.equal(await page.locator('#game-raid').evaluate(e=>e.classList.contains('sr-only')),true);
    }
    const track=await page.locator('#runner-canvas').boundingBox();
    assert.ok(Math.abs(beforeCanvas.y-track.y)<1,`${event} não desloca a pista`);
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

for(const initialSearch of ['', '?ui=20261111-run-controls', '?ui=20261115-custom-controls', '?ui=20261115-wide-game'])test('HTML antigo no cache se atualiza sem travar a inicialização '+initialSearch,async()=>{
 const {context,page,errors}=await open({legacyFirst:true,initialSearch});
 try{
  await page.waitForURL(url=>url.searchParams.get('ui')==='20261129-practice-menu', {timeout:4000});
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  assert.equal(await page.locator('#game-settings').count(),1);
  assert.match(await page.locator('#days').textContent(),/^\d+$/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('seletor oferece dois modos jogáveis, finaliza História e permite reiniciar no Infinito',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  assert.equal(await page.locator('#game-mode-story').isChecked(),true);
  await page.locator('#game-mode-story').check();
  await begin(page);
  assert.equal(await page.evaluate(()=>__testRun.mode),'story');
  assert.equal(await page.locator('#game-mode-chooser').isVisible(),false);
  await page.evaluate(async()=>{
   const r=__testRun,{storyBossAt,STORY_ENCOUNTERS}=await import('./runner-bosses.mjs');
   r.bossesDefeated=STORY_ENCOUNTERS-1;r.nextRaid=r.nextObstacle=r.nextBossAt=Infinity;r.shieldFor=Infinity;
   const boss=storyBossAt(r.bossesDefeated);r.boss={...boss,combat:true,hp:0,maxHp:boss.hp,phase:'recover',phaseFor:3};
  });
  await page.locator('#game-ballot').waitFor({state:'visible'});
  await page.locator('[data-urna-digit="1"]').click();
  await page.locator('[data-urna-digit="3"]').click();
  await page.locator('#game-urna-confirm').click();
  await page.waitForFunction(()=>document.getElementById('game-overlay-title').textContent==='História concluída!',null,{timeout:3000});
  assert.equal(await page.evaluate(()=>__testRun.status),'won');
  await page.locator('#game-mode-infinite').check();
  await page.getByRole('button',{name:'Jogar novamente'}).click();
  assert.equal(await page.evaluate(()=>__testRun.mode),'endless');
  assert.equal(await page.locator('#game').getAttribute('data-run-state'),'running');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('avisos das armas mantêm nome e esquiva disponíveis sem exibir faixa sob a pista',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await page.locator('#game-mode-infinite').check();await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;
   r.nextObstacle=r.nextBossAt=r.nextRaid=r.nextSupportAt=Infinity;
   r.obstacles=[{x:r.player.x+170,width:46,height:72,type:'wind',sourceActor:'dilma',
    action:'crouch',projectile:true,y:84,launchX:r.player.x+193,targetX:r.player.x+17,
    launchY:84,targetY:84,speed:150}];
   r.cameo={type:'dilma',remaining:3};
  });
  await page.waitForFunction(()=>{
   const e=document.getElementById('game-objective');
   return !e.hidden&&/Abaixe/.test(e.textContent)&&/Vendaval da Dilma/.test(e.textContent);
  },null,{timeout:3000});
  assert.equal(await page.locator('#game-objective').evaluate(e=>e.getBoundingClientRect().height),1,'aviso acessível sem ocupar espaço');
  await page.evaluate(()=>{
   const r=__testRun;r.obstacles=[];r.cameo=null;r.nextBossAt=0;r.bossBag=['xandao'];
   r.shieldFor=Infinity;r.nextRaid=Infinity;
  });
  await page.waitForFunction(()=>document.getElementById('game').dataset.boss==='xandao',null,{timeout:3000});
  await page.waitForFunction(()=>/Martelo de Xandão/.test(document.getElementById('game-boss-weapon').textContent),null,{timeout:3000});
  assert.equal(await page.locator('#game-objective').evaluate(e=>e.getBoundingClientRect().height),1);
  assert.match(await page.locator('#game-objective').textContent(),/Martelo de Xandão/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('urna 22 mostra prisão e recomeça História automaticamente',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await page.locator('#game-mode-story').check();await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{storyBossAt,STORY_ENCOUNTERS}=await import('./runner-bosses.mjs');
   r.bossesDefeated=STORY_ENCOUNTERS-1;r.nextRaid=r.nextObstacle=r.nextBossAt=Infinity;r.shieldFor=Infinity;
   const boss=storyBossAt(r.bossesDefeated);r.boss={...boss,combat:true,hp:0,maxHp:boss.hp,phase:'recover',phaseFor:3};
  });
  await page.locator('#game-ballot').waitFor({state:'visible'});
  await page.keyboard.press('9');await page.keyboard.press('9');await page.keyboard.press('Enter');
  assert.match(await page.locator('#game-ballot-message').textContent(),/inválido/);
  await page.locator('#game-urna-clear').click();
  await page.locator('[data-urna-digit="2"]').click();await page.locator('[data-urna-digit="2"]').click();
  await page.locator('#game-urna-confirm').click();
  assert.equal(await page.locator('#game').getAttribute('data-run-state'),'prison');
  assert.equal(await page.locator('.game-result-battle .game-practice-link').isVisible(),false);
  assert.equal(await page.locator('#game-overlay-title').textContent(),'Flávio foi preso!');
  await page.waitForFunction(()=>__testRun.status==='running'&&__testRun.mode==='story'&&__testRun.bossesDefeated===0,null,{timeout:6000});
  assert.equal(await page.locator('#game-ballot').isVisible(),false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('chefão da Casa Branca atravessa a arena e lança sua própria investida em celular e desktop',async()=>{
 for(const viewport of [{width:390,height:844},{width:900,height:720}]){
  const {context,page,errors}=await open({instrument:true,viewport,init:()=>{
   const samples=[];globalThis.__bossSteps=samples;
   const orig=CanvasRenderingContext2D.prototype.translate;
   CanvasRenderingContext2D.prototype.translate=function(x,y){
    if(this.canvas.id==='runner-canvas'&&x>__testRun?.viewportWidth-225&&y>115&&y<215&&__testRun?.boss?.type==='meme-army'&&__testRun.boss.phase!=='intro')samples.push(x);
    return orig.call(this,x,y);
   };
  }});
  try{
   await page.locator('#game-mode-story').check();await begin(page);
   await page.evaluate(()=>{
    const r=__testRun;r.bossesDefeated=13;r.distance=r.routeDistance=68100;r.nextRaid=r.nextObstacle=Infinity;
    r.nextBossAt=0;r.shieldFor=Infinity;
   });
   await page.waitForFunction(()=>document.getElementById('game').dataset.boss==='meme-army');
   assert.match(await page.locator('#game-boss-name').textContent(),/Fantasma do Comunismo/);
   await page.waitForFunction(()=>__testRun.obstacles.some(o=>o.type==='meme-ghost'&&o.bossAttack&&o.launched),null,{timeout:4500});
   await page.waitForFunction(()=>__bossSteps.length>30&&Math.max(...__bossSteps)-Math.min(...__bossSteps)>55,null,{timeout:6500});
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

async function incomingProjectile(page){
 return page.evaluate(async()=>{
  const {heroMuzzleFor}=await import('./runner-core.mjs'),r=__testRun,m=heroMuzzleFor(r);
  r.obstacles=[];
  Object.assign(r.boss,{phase:'recover',phaseFor:100,nextAttack:100});
  r.obstacles.push({type:'message',owner:r.boss.type,bossAttack:true,x:m.x+78,width:30,height:32,speed:34,
   projectile:true,launched:true,launchX:m.x+93,launchY:m.y,y:m.y,targetY:m.y,targetX:m.x-10});
  return r.boss.hp;
 });
}

for(const viewport of [{width:390,height:844},{width:1440,height:900}])test(`arena de combate ${viewport.width}px mostra energia e rebate projéteis com os controles`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500});
 try{
  await page.locator('#game-mode-story').check();await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=r.nextPassport=Infinity;r.shieldFor=Infinity;
   r.routeDistance=22000;r.nextBossAt=0;r.obstacles=[];r.pickups=[];
  });
  await page.waitForFunction(()=>__testRun.boss?.combat===true);
  assert.match(await page.locator('#game-boss-name').textContent(),/Ana Elisa.*Subchefe/);
  assert.match(await page.locator('#game-power').textContent(),/Energia 2\/2/);
  assert.equal(await page.locator('#game-attack').isVisible(),viewport.width>=500,'no mobile fire button: shoot with two fingers');
  assert.equal((await page.locator('#game-attack').textContent()).trim(),'','shooting icon remains available for desktop');
  const hp=await incomingProjectile(page);
  if(viewport.width<500){
   const track=page.locator('#runner-canvas');
   await track.dispatchEvent('pointerdown',{button:0,pointerId:90,pointerType:'touch',isPrimary:true,clientX:120,clientY:120});
   await track.dispatchEvent('pointerdown',{button:0,pointerId:91,pointerType:'touch',isPrimary:false,clientX:200,clientY:120});
  }else{
   await page.locator('#runner-canvas').focus();await page.keyboard.down('j');
  }
  await page.waitForFunction(previous=>__testRun.boss.hp<previous,hp,{timeout:6000});
  assert.ok(await page.evaluate(()=>__testRun.shotsFired>0));
  assert.ok(Number(await page.locator('#game-boss-health').getAttribute('aria-valuenow'))<hp);
  if(viewport.width<500){
   const track=page.locator('#runner-canvas');
   await track.dispatchEvent('pointercancel',{pointerId:91,pointerType:'touch'});
   await track.dispatchEvent('pointercancel',{pointerId:90,pointerType:'touch'});
  }else await page.keyboard.up('j');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,'../ux-captures/arena-'+viewport.width+'.png')});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('perda de foco cancela disparo mantido e a corrida pode retomar sem tiros presos',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:720}});
 try{
  await page.locator('#game-mode-story').check();await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=Infinity;r.routeDistance=22000;r.nextBossAt=0;r.shieldFor=Infinity;});
  await page.waitForFunction(()=>!!__testRun.boss);await page.locator('#runner-canvas').focus();await page.keyboard.down('z');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),true);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  await page.keyboard.up('z');await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('J/Z funcionam com Disparar focado e o Infinito registra dano do projétil devolvido',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:720}});
 try{
  await page.locator('#game-mode-infinite').check();await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=Infinity;r.routeDistance=r.distance=22000;r.nextBossAt=0;r.shieldFor=Infinity;r.obstacles=[];});
  await page.waitForFunction(()=>!!__testRun.boss);
  const hp=await incomingProjectile(page),button=page.locator('#game-attack');
  await button.focus();await page.keyboard.down('j');
  await page.waitForFunction(previous=>__testRun.boss.hp<previous,hp,{timeout:6000});
  await page.keyboard.up('j');
  assert.equal(await button.evaluate(e=>e===document.activeElement),true);
  assert.match(await page.locator('#game-boss-weapon').textContent(),/PV \d+(?:,\d+)?\/18/);
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});


test('campanha abre sem trocar o modo e alcança a primeira arena da História',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  assert.equal(await page.locator('#game-mode-story').isChecked(),true);await begin(page);
  assert.equal(await page.evaluate(()=>__testRun.mode),'story');
  await page.evaluate(()=>{const r=__testRun;r.routeDistance=21998;r.obstacles=[];r.pickups=[];r.nextRaid=Infinity;r.shieldFor=Infinity;});
  await page.keyboard.down('d');
  await page.waitForFunction(()=>__testRun.boss?.combat===true);
  await page.keyboard.up('d');
  assert.match(await page.locator('#game-boss-name').textContent(),/Ana Elisa.*Subchefe/);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('quadros de preparação e lançamento mudam no Canvas real nas quatro classes e no Fantasma',async()=>{
 const {context,page,errors}=await open({viewport:{width:1440,height:1000}});
 try{
  await page.locator('#game-start').getByText('Começar corrida',{exact:true}).waitFor();
  const evidence=await page.evaluate(async()=>{
   const {drawHoverEnemy}=await import('./runner-boss-art.mjs');
   const types=['haddad','janones','pf','xandao','meme-army'],classes=['sentinel','gunner','caster','sovereign','sovereign'];
   const sheet=document.createElement('canvas');sheet.id='combat-filmstrip';sheet.width=1000;sheet.height=1100;
   const c=sheet.getContext('2d');c.fillStyle='#eaf1f7';c.fillRect(0,0,1000,1100);c.font='bold 15px sans-serif';
   const result=[];
   for(let row=0;row<types.length;row++){
    const hashes=[];
    for(let col=0;col<4;col++){
     const flags=col<2?{preparing:true,progress:col?.9:.1}:{attacking:true,progress:col===2?.1:.7};
     c.fillStyle='#292337';c.fillText(types[row]+' · '+(col<2?'preparação':'lançamento')+' '+flags.progress,col*250+12,row*220+22);
     drawHoverEnemy(c,{type:types[row],classId:classes[row],action:row===2?'move':row===1?'crouch':'jump',x:col*250+140,y:row*220+165,phase:5,...flags});
     // Compare only the articulated body above the hull, without labels/motor.
     const data=c.getImageData(col*250+60,row*220+35,170,120).data;
     let hash=0;for(const value of data)hash=(Math.imul(hash,31)+value)|0;hashes.push(hash);
    }
    result.push(hashes);
   }
   document.body.prepend(sheet);for(const node of document.body.children)if(node!==sheet)node.style.display='none';document.body.style.margin='0';return result;
  });
  for(const row of evidence){assert.notEqual(row[0],row[1],'preparação muda no tempo');assert.notEqual(row[2],row[3],'lançamento muda no tempo');}
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#combat-filmstrip').screenshot({path:path.resolve(__dirname,'../ux-captures/combat-filmstrip.png')});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('botão de disparo só aparece no chefe, e a tecla configurada também funciona na corrida',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await page.locator('#game-settings summary').click();
  await page.locator('#game-crouch-mode').selectOption('toggle');
  await page.locator('[data-bind-action=fire][data-bind-device=keyboard]').click();await page.keyboard.press('f');
  await begin(page);
  assert.equal(await page.locator('#game-attack').isVisible(),false);
  await page.locator('#runner-canvas').focus();await page.keyboard.press('f');
  await page.waitForFunction(()=>__testRun.shotsFired===1);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=r.nextPassport=Infinity;r.routeDistance=r.distance=21998;r.obstacles=[];r.pickups=[];r.shieldFor=Infinity;});
  await page.waitForFunction(()=>__testRun.boss?.phase==='charge');
  assert.equal(await page.locator('#game-attack').isVisible(),true);
  assert.equal(await page.locator('#game-attack').isEnabled(),true);
  assert.match(await page.locator('#game-attack').getAttribute('aria-label'),/tecla F/);
  await page.locator('#game-attack').focus();await page.keyboard.down('f');
  await page.waitForFunction(()=>__testRun.shotsFired>1);await page.keyboard.up('f');
  const fired=await page.evaluate(()=>__testRun.shotsFired);await page.keyboard.press('j');
  assert.equal(await page.evaluate(()=>__testRun.shotsFired),fired,'atalho antigo deixa de disparar');
  await page.keyboard.down('f');await page.waitForFunction(n=>__testRun.shotsFired>n,fired);
  await page.locator('#game-settings summary').click();await page.locator('[data-bind-action=fire][data-bind-device=keyboard]').click();await page.keyboard.press('k');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  const changed=await page.evaluate(()=>__testRun.shotsFired);await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>__testRun.shotsFired),changed,'troca cancela o tiro mantido');
  await page.keyboard.up('f');await page.locator('#game-settings summary').click();
  await page.locator('#runner-canvas').scrollIntoViewIfNeeded();await page.locator('#runner-canvas').focus();
  await page.keyboard.down('k');await page.waitForFunction(n=>__testRun.shotsFired>n,changed);await page.keyboard.up('k');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  await page.reload();await page.waitForFunction(()=>document.querySelector('[data-bind-action=fire]'));await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('[data-bind-action=fire][data-bind-device=keyboard]').textContent(),'K');
  assert.equal(await page.locator('#game-crouch-mode').inputValue(),'toggle');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game-settings').screenshot({path:path.resolve(__dirname,'../ux-captures/fire-controls-390.png')});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('fim do chefe devolve à pista o foco do botão que desaparece',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=r.nextPassport=Infinity;r.routeDistance=22000;r.nextBossAt=0;r.obstacles=[];r.pickups=[];r.shieldFor=Infinity;});
  await page.waitForFunction(()=>__testRun.boss?.phase==='charge');
  await page.locator('#game-attack').focus();
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.waitForFunction(()=>!__testRun.boss&&document.getElementById('game-attack').hidden);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'runner-canvas');
  await page.keyboard.press('j');await page.waitForFunction(()=>__testRun.shotsFired>0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('dedo no disparo do chefe não reaparece como tiro mantido após voltar à pista',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=r.nextPassport=Infinity;r.routeDistance=22000;r.nextBossAt=0;r.obstacles=[];r.pickups=[];r.shieldFor=Infinity;});
  await page.waitForFunction(()=>__testRun.boss?.phase==='charge');
  const track=page.locator('#runner-canvas');
  await track.dispatchEvent('pointerdown',{button:0,pointerId:96,pointerType:'touch',isPrimary:true,clientX:110,clientY:110});
  await track.dispatchEvent('pointerdown',{button:0,pointerId:97,pointerType:'touch',isPrimary:false,clientX:170,clientY:110});
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),true);
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.waitForFunction(()=>!__testRun.boss&&document.getElementById('game-attack').hidden);
  await page.keyboard.press('j');
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('engrenagem reúne comandos e preferências em um painel compacto',async()=>{
 const {context,page,errors}=await open({viewport:{width:390,height:844}});
 try{
  await page.locator('#game-settings summary').click();
  assert.deepEqual(await page.locator('#game-settings select').evaluateAll(rows=>rows.map(e=>e.id)),['game-crouch-mode','game-effects']);
  assert.equal(await page.locator('#game-settings a').count(),1);
  const bindings=page.locator('#game-control-bindings tbody tr');
  // Só o HTML do painel está disponível antes do import assíncrono do jogo.
  await bindings.nth(7).waitFor({state:'attached'});
  assert.equal(await bindings.count(),8);assert.match(await page.locator('[data-bind-action=right][data-bind-device=keyboard]').textContent(),/D.*→/);
  const box=await page.locator('#game-settings').boundingBox();assert.ok(box.height<420,'painel de comandos compacto');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game-settings').screenshot({path:path.resolve(__dirname,'../ux-captures/compact-controls-390.png')});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('WASD anima recuo, retorno, salto e perseguidores de solo sem prancha',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentSprites:true,viewport:{width:900,height:720}});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[{type:'pf',x:460,width:34,height:44,action:'jump',speed:0}];r.shieldFor=Infinity;globalThis.__actorMotion=[];});
  const canvas=page.locator('#runner-canvas');await canvas.focus();
  const before=await page.evaluate(()=>__testRun.player.x);await page.keyboard.down('a');
  await page.waitForFunction(x=>__testRun.player.x<x-20,before);
  assert.equal(await page.evaluate(()=>__actorMotion.filter(x=>x.type==='flavio').at(-1).facing),-1);
  await page.keyboard.up('a');await page.waitForFunction(()=>__actorMotion.filter(x=>x.type==='flavio').at(-1).facing===1);
  await page.keyboard.down('w');await page.waitForFunction(()=>__testRun.player.y>10);
  await page.waitForFunction(()=>__testRun.player.y===0);await page.keyboard.down('w');
  assert.equal(await page.evaluate(()=>__testRun.player.y),0,'segurar W não gera salto repetido');
  await page.keyboard.up('w');await page.keyboard.press('w');await page.waitForFunction(()=>__testRun.player.y>10);
  await page.waitForFunction(()=>__testRun.player.y===0);
  await page.keyboard.down('s');await page.waitForFunction(()=>__testRun.player.crouching);await page.keyboard.up('s');await page.waitForFunction(()=>!__testRun.player.crouching);
  const left=await page.evaluate(()=>__testRun.player.x);await page.keyboard.down('d');await page.waitForFunction(x=>__testRun.player.x>x+20,left);await page.keyboard.up('d');
  await page.waitForFunction(()=>new Set(__actorMotion.filter(x=>x.type==='pf').map(x=>x.frame)).size>=2);
  assert.ok(await page.evaluate(()=>__actorMotion.filter(x=>x.type==='pf').every(x=>x.facing===-1)));
  assert.equal(await page.evaluate(()=>__testRun.status),'running');
  assert.equal(await page.locator('#game-attack').isVisible(),false);
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#game').screenshot({path:path.resolve(__dirname,'../ux-captures/running-ground-900.png')});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const [viewport,reducedMotion] of [[{width:900,height:720},'no-preference'],[{width:390,height:844},'reduce']])test(`emissor prepara, solta e recupera com áudio no lançamento: ${viewport.width}/${reducedMotion}`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentAudio:true,instrumentCasting:true,viewport,reducedMotion});
 try{
  await begin(page);
  const source=await fs.readFile(path.resolve(__dirname,'../tanahoraflavio/runner.mjs'),'utf8'),corePath=source.match(/from ["']([^"']*runner-core[^"']*)["']/)[1];
  const casts=await page.evaluate(async corePath=>{
   const core=await import(corePath),r=__testRun;
   for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.elapsed=11;r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.cameo=null;r.nextObstacle=0;r.shieldFor=Infinity;
   // O ataque alto é a segunda lição da abertura de Brasília.
   r.groundRhythm={stageId:'brasilia',lap:0,beat:1,lessonCursor:1};
   core.advanceRun(r,1/120,()=>0);r.nextObstacle=Infinity;globalThis.__castPoses=[];globalThis.__enemyShotCalls=[];
   return r.obstacles.filter(o=>o.cast).length;
  },corePath);
  assert.equal(casts,1,'a lição alta precisa gerar exatamente um ataque com emissor');
  await page.waitForFunction(()=>__castPoses.some(p=>p.preparing));
  assert.equal(await page.evaluate(()=>__enemyShotCalls.length),0,'preparação não dispara som');
  assert.equal(await page.evaluate(()=>__testRun.obstacles.find(o=>o.cast).launched),undefined);
  await page.waitForFunction(()=>__enemyShotCalls.length===1);
  await page.waitForFunction(()=>__castPoses.some(p=>p.attacking));
  const shot=await page.evaluate(()=>{const o=__testRun.obstacles.find(o=>o.cast);return {actor:o.sourceActor,type:o.type,launchX:o.launchX,width:__testRun.viewportWidth};});
  assert.ok(shot.launchX>0&&shot.launchX<shot.width,'a origem é a mão visível');
  assert.deepEqual(await page.evaluate(()=>__enemyShotCalls),[{actor:shot.actor,weapon:shot.type}]);
  await page.waitForFunction(()=>__castPoses.some(p=>p.recovering));
  assert.equal(await page.evaluate(()=>__enemyShotCalls.length),1,'renderizações não repetem o disparo');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/casting-${viewport.width}.png`)});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const [viewport,reducedMotion] of [[{width:900,height:720},'no-preference'],[{width:390,height:844},'reduce']])test(`Flávio atira com braço, recuo e retorno no jogo real: ${viewport.width}/${reducedMotion}`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentHero:true,viewport,reducedMotion});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextObstacle=r.nextPower=r.nextPassport=Infinity;r.shieldFor=Infinity;r.routeDistance=22000;r.nextBossAt=0;r.obstacles=[];r.pickups=[];globalThis.__heroPoses=[];});
  await page.waitForFunction(()=>__testRun.boss?.combat&&__testRun.boss.phase!=='intro');
  const canvas=page.locator('#runner-canvas');await canvas.focus();
  await page.keyboard.down('a');
  if(viewport.width<500)await page.locator('#game-attack').dispatchEvent('pointerdown',{button:0,pointerId:92,pointerType:'touch'});else await page.keyboard.down('j');
  await page.waitForFunction(()=>__heroPoses.some(p=>p.age>.15));
  assert.ok(await page.evaluate(()=>__heroPoses.every(p=>p.facing===1)),'braço mira no chefe mesmo recuando');
  assert.ok(await page.evaluate(()=>__testRun.shotsFired>0));await page.keyboard.up('a');
  await page.keyboard.down('w');await page.waitForFunction(()=>__heroPoses.some(p=>p.airborne));await page.keyboard.up('w');
  await page.waitForFunction(()=>__testRun.player.y===0);await page.keyboard.down('s');await page.waitForFunction(()=>__heroPoses.some(p=>p.crouching));
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/hero-fire-${viewport.width}.png`)});
  await page.keyboard.up('s');if(viewport.width<500)await page.locator('#game-attack').dispatchEvent('pointercancel',{pointerId:92,pointerType:'touch'});else await page.keyboard.up('j');await page.waitForFunction(()=>__testRun.player.attackFor===0);
  const count=await page.evaluate(()=>__heroPoses.length);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>__heroPoses.length),count,'soltar disparo retorna à corrida');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('elenco completo possui corpo e animação no Canvas do navegador',async()=>{
 const {context,page,errors}=await open({viewport:{width:1000,height:1000}});
 try{
  const result=await page.evaluate(async()=>{
   const art=await import('./runner-art.mjs');await art.loadSprites();const {PURSUERS}=await import('./runner-core.mjs'),{ALLIES}=await import('./runner-allies.mjs');
   const enemies=PURSUERS.filter(p=>!['barrier','case','arrow-panel','meme-ghost'].includes(p.type));
   const actors=[{type:'flavio'},...enemies,...['joice','ze-gotinha','jacare',...ALLIES.map(a=>a.id)].map(type=>({type}))];
   const results=[];
   for(let sheet=0;sheet<Math.ceil(actors.length/8);sheet++){
    const film=document.createElement('canvas');film.id='roster-'+sheet;film.width=800;film.height=1120;const c=film.getContext('2d');c.fillStyle='#e7f1f4';c.fillRect(0,0,800,1120);
    for(let row=0;row<8;row++){
     const actor=actors[sheet*8+row];if(!actor)continue;const hashes=[];
     for(let phase=0;phase<4;phase++){
      const px=phase*200,py=row*140;c.fillStyle='#293548';c.font='14px sans-serif';c.fillText(actor.type+' · '+phase,px+12,py+18);
      if(enemies.includes(actor))art.drawThreat(c,{...actor,x:px+85,action:'jump'},py+124,phase,{reducedMotion:true});
      else art.drawActor(c,{type:actor.type,x:px+102,y:py+124,phase,scale:.95});
      const data=c.getImageData(px+20,py+24,160,112).data;let painted=0,hash=0;
      for(let i=0;i<data.length;i+=4){if(data[i]!==231||data[i+1]!==241||data[i+2]!==244)painted++;hash=(Math.imul(hash,31)+data[i]+data[i+1]+data[i+2])|0;}
      if(painted<100)throw Error('Sem corpo: '+actor.type);hashes.push(hash);
     }
     results.push({type:actor.type,frames:new Set(hashes).size});
    }
    document.body.append(film);
   }return results;
  });
  assert.equal(result.length,39);for(const actor of result)assert.ok(actor.frames>=3,actor.type+' precisa de passada visível');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});for(let sheet=0;sheet<Math.ceil(result.length/8);sheet++)await page.locator('#roster-'+sheet).screenshot({path:path.resolve(__dirname,`../ux-captures/roster-${sheet}.png`)});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:900,height:720},{width:390,height:844}])test(`perseguidores e objetos cruzam a tela inteira com Flávio no centro: ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentThreats:true,viewport});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.player.x=r.viewportWidth/2;r.shieldFor=Infinity;r.pickups=[];r.obstacles=[
    {testId:'front',type:'pf',x:r.player.x-70,width:34,height:44,action:'jump',speed:180,passed:true},
    {testId:'rear',type:'army',x:r.player.x+130,width:40,height:47,action:'jump',approach:'rear',speed:-180,passed:true},
    {testId:'prop',type:'case',x:r.player.x-100,width:38,height:34,action:'jump',speed:180,passed:true}];globalThis.__threatFrames=[];
  });
  await page.waitForFunction(()=>['front','rear','prop'].every(id=>__threatFrames.some(f=>f.id===id&&f.passed)));
  await page.waitForFunction(()=>__threatFrames.some(f=>f.id==='rear'&&f.x>__testRun.viewportWidth-75));
  assert.ok(await page.evaluate(()=>['front','rear','prop'].every(id=>new Set(__threatFrames.filter(f=>f.id===id).map(f=>f.phase)).size>2)),'a animação continua depois da esquiva');
  assert.ok(await page.evaluate(()=>__testRun.obstacles.some(o=>o.testId==='rear')),'não apaga junto ao Flávio');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/full-traverse-${viewport.width}.png`)});
  await page.waitForFunction(()=>__testRun.obstacles.length===0,null,{timeout:5000});
  assert.equal(await page.evaluate(()=>__testRun.status),'running');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Paraguai oferece Santiago como aliado ilustrado e Haddad como chefe',async()=>{
 for(const width of [390,1440]){
  const {context,page,errors}=await open({instrument:true,instrumentCasting:true,viewport:{width,height:900}});
  try{
   await begin(page);await page.evaluate(async()=>{const c=await import('./runner-core.mjs'),r=__testRun;r.mode='story';r.routeDistance=c.STORY_OPENING_DISTANCE+4*c.SCENE_DISTANCE+2500;r.nextBossAt=r.nextRaid=r.nextObstacle=r.nextAllyAt=r.nextSupportAt=r.nextPower=r.nextPassport=Infinity;r.obstacles=[];r.pickups=[];});
   await page.waitForFunction(()=>document.getElementById('game-stage-name').textContent.includes('Paraguai'));
   assert.match(await page.locator('#game-phase').textContent(),/Cenário 5 de 8/);
   const hp=await page.evaluate(()=>{const r=__testRun;r.pickups=[{type:'ally',allyId:'santiago',x:r.player.x+17,y:20,speed:0}];return r.player.hp;});
   await page.waitForFunction(()=>__testRun.ally?.id==='santiago');
   assert.equal(await page.evaluate(()=>__testRun.aid.kind),'telegraph');
   await page.waitForTimeout(150);
   assert.equal(await page.evaluate(()=>__testRun.player.hp),hp);
   assert.equal(await page.evaluate(()=>(globalThis.__castPoses||[]).some(p=>p.type==='santiago')),false);
   const frames=await page.evaluate(async()=>{
    const art=await import('./runner-art.mjs');await art.loadSprites();const hashes=[];
    for(let phase=0;phase<4;phase++){
     const canvas=document.createElement('canvas');canvas.width=200;canvas.height=160;const c=canvas.getContext('2d');
     if(!art.drawActor(c,{type:'santiago',x:100,y:140,phase,scale:1}))throw Error('Santiago sem corpo');
     const data=c.getImageData(0,0,200,160).data;let filled=0,hash=0;
     for(let i=0;i<data.length;i+=4){if(data[i+3]>100)filled++;hash=(Math.imul(hash,31)+data[i]+data[i+1]+data[i+2]+data[i+3])|0;}
     if(filled<1500)throw Error('Santiago incompleto');hashes.push(hash);
    }return new Set(hashes).size;
   });assert.ok(frames>=3,'apoio mantém animação de corpo inteiro');
   await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#runner-canvas').screenshot({path:path.resolve(__dirname,`../ux-captures/santiago-ally-${width}.png`)});
   await page.evaluate(()=>{const r=__testRun;r.bossesDefeated=9;r.nextBossAt=0;r.bossCooldown=0;r.player.hp=r.player.maxHp;r.shieldFor=0;r.graceFor=0;});
   await page.waitForFunction(()=>__testRun.boss?.type==='haddad');
   assert.match(await page.locator('#game-boss-name').textContent(),/Haddad.*Chefe da fase/);
   await page.waitForFunction(()=>__testRun.boss?.fired>0&&__testRun.player.hp<__testRun.player.maxHp,null,{timeout:7000});
   assert.equal(await page.evaluate(()=>__testRun.shotsFired),0,'chefe inicia e causa dano sem esperar tiro');
   const powers=await page.evaluate(()=>__testRun.obstacles.filter(o=>o.bossAttack).map(o=>o.type));assert.ok(powers.every(p=>['receipts','stamp'].includes(p)));
   await page.evaluate(()=>{__testRun.distance=500000;});await page.waitForTimeout(60);
   assert.doesNotMatch(await page.locator('#game-difficulty').textContent(),/\/10/);assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

test('sons de pulo, pouso, avanço, frenagem e escorregão acompanham teclado e toque reais',async()=>{
 for(const touch of [false,true]){
  const {context,page,errors}=await open({instrument:true,instrumentAudio:true,viewport:{width:touch?390:1440,height:900}});
  try{
   await begin(page);await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextBossAt=r.nextObstacle=r.nextAllyAt=r.nextSupportAt=r.nextPower=r.nextPassport=Infinity;r.obstacles=[];const s=document.getElementById('game-crouch-mode');s.value='hold';s.dispatchEvent(new Event('change'));__testEffects=[];});
   await page.keyboard.press('Space');await page.waitForFunction(()=>__testRun.player.y>30);await page.waitForFunction(()=>__testRun.player.y===0&&__testRun.player.velocity===0);
   assert.equal(await page.evaluate(()=>__testEffects.filter(x=>x==='jump').length),1);assert.ok(await page.evaluate(()=>__testEffects.includes('land')));
   await page.keyboard.down('ArrowRight');await page.waitForTimeout(220);await page.keyboard.up('ArrowRight');await page.waitForFunction(()=>__testEffects.includes('brake'));
   assert.ok(await page.evaluate(()=>__testEffects.includes('run-start')));
   if(touch){await page.evaluate(()=>{const c=document.getElementById('runner-canvas'),r=c.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.3;for(const [type,yy] of [['pointerdown',y],['pointermove',y+35]])c.dispatchEvent(new PointerEvent(type,{pointerId:71,pointerType:'touch',isPrimary:true,button:0,bubbles:true,clientX:x,clientY:yy}));});}
   else await page.keyboard.down('ArrowDown');
   await page.waitForFunction(()=>__testEffects.includes('crouch'));
   assert.equal(await page.evaluate(()=>__testEffects.includes('slide')),false);
   await page.keyboard.down('ArrowRight');
   await page.waitForFunction(()=>__testEffects.includes('slide'));await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>__testEffects.filter(x=>x==='slide').length),1);
   await page.keyboard.up('ArrowRight');
   await page.waitForFunction(()=>__testEffects.includes('slide-stop'));
   if(touch)await page.evaluate(()=>document.getElementById('runner-canvas').dispatchEvent(new PointerEvent('pointerup',{pointerId:71,pointerType:'touch',isPrimary:true,button:0,bubbles:true})));
   else await page.keyboard.up('ArrowDown');
   await page.waitForFunction(()=>__testEffects.includes('rise'));assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

test('os17 novos recortes de fala decodificam e contêm áudio real no navegador',async()=>{
 const {context,page,errors}=await open();try{
  const rows=await page.evaluate(async()=>{const {EXTRA_ARCHIVE_VOICES}=await import('./runner-extra-voices.mjs'),ac=new AudioContext(),rows=[];try{for(const [id,clip] of Object.entries(EXTRA_ARCHIVE_VOICES)){const bytes=await(await fetch(clip.file)).arrayBuffer(),buffer=await ac.decodeAudioData(bytes),pcm=buffer.getChannelData(0);let energy=0,peak=0;for(const value of pcm){energy+=value*value;peak=Math.max(peak,Math.abs(value));}rows.push({id,duration:buffer.duration,rms:Math.sqrt(energy/pcm.length),peak});}return rows;}finally{await ac.close();}});
  assert.equal(rows.length,17);for(const row of rows){assert.ok(row.duration>.5&&row.duration<9,JSON.stringify(row));assert.ok(row.rms>.001&&row.peak<1,JSON.stringify(row));}assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('seis ajudantes liberam escudo guardado, ativável por E e pelo botão no celular',async()=>{
 for(const width of [390,1440]){
  const {context,page,errors}=await open({instrument:true,viewport:{width,height:900}});
  try{
   await begin(page);await page.evaluate(async()=>{
    const c=await import('./runner-core.mjs'),r=__testRun;for(const k of ['nextRaid','nextBossAt','nextObstacle','nextPower','nextPassport','nextAllyAt','nextSupportAt'])r[k]=Infinity;r.obstacles=[];
    for(let i=0;i<6;i++){r.pickups=[{type:'ally',allyId:i===5?'santiago':'jair',x:r.player.x+17,y:20,speed:0}];c.advanceRun(r,1/120);}
   });
   assert.ok(await page.evaluate(()=>__testRun.shieldFor>0&&__testRun.shieldFor<=3),'ally pickup grants the requested temporary guard');
   const shield=page.locator('#game-reserve-shield');await page.waitForFunction(()=>!document.getElementById('game-reserve-shield').disabled,null,{timeout:4500});
   assert.equal(await page.evaluate(()=>__testRun.shieldFor),0);assert.match(await page.locator('#game-aid-status').textContent(),/Santiago Peña/);
   await page.locator('#runner-canvas').focus();await page.keyboard.press('e');await page.waitForFunction(()=>__testRun.shieldFor>0&&__testRun.reserveShields===0);
   await page.evaluate(async()=>{const {collectAlly}=await import('./runner-allies.mjs');for(let i=0;i<6;i++)collectAlly(__testRun,'jair');});
   await page.waitForFunction(()=>document.getElementById('game-reserve-shield').disabled);
   assert.equal(await page.evaluate(()=>__testRun.reserveShields),1,'escudo ativo não consome segunda reserva');
   await page.evaluate(()=>{__testRun.shieldFor=0;});await page.waitForFunction(()=>!document.getElementById('game-reserve-shield').disabled);await shield.click();
   await page.waitForFunction(()=>__testRun.shieldFor>0&&__testRun.reserveShields===0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

test('vitória sobre Dilma libera vento e botão T, e Flávio atira também fora da arena',async()=>{
 for(const width of [390,1440]){
  const {context,page,errors}=await open({instrument:true,viewport:{width,height:900}});
  try{
   await begin(page);await page.evaluate(async()=>{
    const {storyBossAt}=await import('./runner-bosses.mjs'),r=__testRun;
    for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
    r.mode='story';r.bossesDefeated=7;r.boss={...storyBossAt(7),combat:true,hp:0,maxHp:50,total:50,remaining:0,fired:0,nextAttack:100};
   });
   await page.waitForFunction(()=>__testRun.activePower==='dilma');
   assert.match(await page.locator('#game-power-reward').textContent(),/PODER CONQUISTADO.*Vendaval/);
   assert.equal(await page.locator('#game-weapon-cycle').isVisible(),true);
   assert.equal(await page.locator('#game-weapon-cycle').textContent(),'T');
   assert.equal(await page.locator('#game-attack').isVisible(),false);
   await page.locator('#runner-canvas').focus();await page.keyboard.down('j');
   await page.waitForFunction(()=>__testRun.heroShots.some(s=>s.powerId==='dilma'&&s.type==='wind'));await page.keyboard.up('j');
   const art=await page.evaluate(async()=>{
    const {drawHeroProjectile}=await import('./runner-hero-shot.mjs');const hashes=[];
    for(const powerId of ['ivermectina','dilma']){const c=document.createElement('canvas');c.width=140;c.height=120;const x=c.getContext('2d');drawHeroProjectile(x,{powerId,type:powerId==='dilma'?'wind':'hero-ivermectina',behavior:powerId==='dilma'?'gust':'bolt',x:70,y:50,vx:500,vy:0,age:.2},100);const data=x.getImageData(0,0,140,120).data;let filled=0,hash=0;for(let i=0;i<data.length;i+=4){if(data[i+3]>100)filled++;hash=(Math.imul(hash,31)+data[i]+data[i+1]+data[i+2]+data[i+3])|0;}hashes.push({filled,hash});}return hashes;
   });assert.notEqual(art[0].hash,art[1].hash);assert.ok(art[1].filled>300,'vento é desenhado como uma rajada completa');
   await page.locator('#game-weapon-cycle').click();assert.equal(await page.evaluate(()=>__testRun.activePower),'ivermectina');
   await page.keyboard.press('t');assert.equal(await page.evaluate(()=>__testRun.activePower),'dilma');
   await page.keyboard.press('q');assert.equal(await page.evaluate(()=>__testRun.activePower),'ivermectina','Q continua disponível como atalho antigo');
   await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/earned-wind-${width}.png`)});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
});

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:1440,height:900},{width:844,height:390}])test(`indicadores compactos e controles ficam dentro da pista: ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await begin(page);await page.evaluate(async()=>{
   const r=__testRun,{storyBossAt}=await import('./runner-bosses.mjs');
   for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.obstacles=[];r.pickups=[];r.player.hp=1;r.allyShieldProgress=4;r.ammo=12;
   r.boss={...storyBossAt(0),combat:true,hp:9,maxHp:18,total:18,remaining:18,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};
  });
  await page.waitForFunction(()=>document.getElementById('game-hero-health')?.getAttribute('aria-valuenow')==='1');
  const track=await page.locator('#runner-canvas').boundingBox();
  for(const id of ['game-hero-health','game-power-loadout','game-reserve-shield','game-boss-health']){
   const box=await page.locator('#'+id).boundingBox();assert.ok(box,`${id} visível`);
   assert.ok(box.x>=track.x&&box.x+box.width<=track.x+track.width&&box.y>=track.y&&box.y+box.height<=track.y+track.height,`${id} dentro da pista: ${JSON.stringify(box)}`);
  }
  for(const id of ['game-hero-health','game-boss-health']){
   const box=await page.locator('#'+id).boundingBox();assert.ok(box.height<=18&&box.width>box.height*2,`${id} não tem torre vertical`);
  }
  assert.equal(await page.locator('#game-power-charge').evaluate(e=>e.getBoundingClientRect().height),1);
  assert.equal(await page.locator('#game-weapon-level').textContent(),'12/12');
  assert.equal(await page.locator('#game-boss-health').getAttribute('aria-valuenow'),'9');
  assert.equal(await page.locator('#game-hero-health').getAttribute('aria-valuemax'),'2');
  assert.match(await page.locator('#game-reserve-shield').getAttribute('aria-label'),/4\/6/);
  assert.equal(await page.locator('#game-reserve-shield').isEnabled(),false);
  assert.equal(await page.locator('#game').evaluate(e=>[...e.querySelectorAll('#game-power-loadout,#game-aid-bar,#game-boss')].every(n=>n.closest('.game-viewport'))),true);
  await page.locator('#runner-canvas').focus();await page.keyboard.down('j');
  await page.waitForFunction(()=>Number(document.getElementById('game-power-charge').getAttribute('aria-valuenow'))<12);
  await page.keyboard.up('j');await page.waitForFunction(()=>document.getElementById('game-power-charge').getAttribute('aria-valuenow')==='12');
  await page.evaluate(()=>{__testRun.reserveShields=1;});await page.waitForFunction(()=>!document.getElementById('game-reserve-shield').disabled);
  await page.locator('#game-reserve-shield').click();await page.waitForFunction(()=>__testRun.shieldFor>0&&__testRun.reserveShields===0);
  assert.equal(await page.evaluate(()=>__testRun.player.y),0,'tocar no escudo não pula');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/vertical-hud-${viewport.width}.png`)});
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('aviso de arma conquistada não cobre os controles compactos no celular',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.evaluate(async()=>{
   const r=__testRun,{legacyBossAt}=await import('./runner-bosses.mjs'),{grantBossPower}=await import('./runner-earned-powers.mjs');
   for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.obstacles=[];r.pickups=[];r.reserveShields=1;grantBossPower(r,'dilma');
   const b=legacyBossAt(0);r.boss={...b,combat:true,maxHp:b.hp,age:0,phase:'recover',phaseFor:100,nextAttack:100};
  });
  await page.locator('#game-power-reward').waitFor();
  for(const id of ['game-weapon-cycle','game-reserve-shield']){
   const box=await page.locator('#'+id).boundingBox(),notice=await page.locator('#game-power-reward').boundingBox();
   assert.ok(box.y+box.height<=notice.y||box.x+box.width<=notice.x||notice.x+notice.width<=box.x,id+' está livre');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('segunda fase mantém portões nas bordas, piso em blocos e cenário central livre',async()=>{
 const {context,page,errors}=await open();try{
  const marks=await page.evaluate(async()=>{
   const {drawBossArena}=await import('./runner-boss-art.mjs'),canvas=document.createElement('canvas');
   canvas.width=480;canvas.height=300;
   const c=canvas.getContext('2d');drawBossArena(c,{width:480,ground:246,state:{phase:'recover',enraged:true}});
   const {data}=c.getImageData(0,0,480,300);let scenery=0,road=0,left=0,right=0;
   for(let y=0;y<300;y++)for(let x=0;x<480;x++){
    if(!data[(y*480+x)*4+3])continue;
    if(y<245){if(x<18)left++;else if(x>=462)right++;else scenery++;}else road++;
   }
   return {scenery,road,left,right};
  });
  assert.equal(marks.scenery,0,'o centro da arena não esconde o cenário nem os ataques');
  assert.ok(marks.left>500&&marks.right>500,'os dois portões ficam restritos às bordas');
  assert.ok(marks.road>480*40&&marks.road<=480*55,'o piso em blocos ocupa apenas a superfície de chão');
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('HUD desenha retratos e ícones de todas as 14 identidades e mantém o nome do poder acessível',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);const portraits=new Set();
  for(const index of [0,1,2,3,4,5,6,7,9,10,11,19,21,23]){
   const type=await page.evaluate(async index=>{
    const r=__testRun,{legacyBossAt}=await import('./runner-bosses.mjs'),{grantBossPower}=await import('./runner-earned-powers.mjs');
    for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
    r.obstacles=[];r.pickups=[];const b=legacyBossAt(index);grantBossPower(r,b.type);r.boss={...b,combat:true,hp:b.hp,maxHp:b.hp,total:b.hp,remaining:b.hp,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};return b.type;
   },index);
   await page.waitForFunction(type=>document.getElementById('game').dataset.boss===type&&document.getElementById('game').dataset.heroPower===type,type);
   const pixels=await page.evaluate(()=>['game-hero-portrait','game-boss-portrait','game-weapon-icon'].map(id=>{
    const canvas=document.getElementById(id),data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let filled=0,hash=0;for(let i=0;i<data.length;i++){hash=(Math.imul(hash,31)+data[i])|0;if(i%4===3&&data[i]>80)filled++;}return {id,filled,hash};
   }));
   for(const row of pixels)assert.ok(row.filled>70,`${type}: ${row.id} tem arte visível (${row.filled})`);
   const portrait=pixels.find(row=>row.id==='game-boss-portrait');assert.equal(portraits.has(portrait.hash),false,`${type}: retrato muda para a identidade atual`);portraits.add(portrait.hash);
   assert.ok((await page.locator('#game-power-loadout').getAttribute('title')).length>10);
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const width of [320,390])test(`HUD deixa o corpo livre ao mover até a borda esquerda: ${width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width,height:844}});
 try{
  await begin(page);await page.evaluate(()=>{for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])__testRun[k]=Infinity;__testRun.obstacles=[];__testRun.pickups=[];});
  await page.locator('#runner-canvas').focus();await page.keyboard.down('ArrowLeft');await page.waitForFunction(()=>__testRun.player.x<=26.1);await page.keyboard.up('ArrowLeft');
  const track=await page.locator('#runner-canvas').boundingBox(),headTop=track.y+track.height*(246-100)/300;
  assert.equal(await page.locator('#game-hero-portrait').isVisible(),false);
  for(const id of ['game-power-loadout','game-reserve-shield']){
   const box=await page.locator('#'+id).boundingBox();assert.ok(box.y+box.height<=headTop,`${id} não cobre o corpo na borda esquerda: ${JSON.stringify(box)}; cabeça em ${headTop}`);
  }
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/hud-clear-left-${width}.png`)});assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('munição escassa e escudos acumulados funcionam pelos controles reais sem cobrir a pista',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.evaluate(()=>{for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])__testRun[k]=Infinity;__testRun.obstacles=[];__testRun.pickups=[];});
  await page.locator('#runner-canvas').focus();await page.keyboard.down('j');await page.waitForFunction(()=>__testRun.ammo===0);await page.keyboard.up('j');
  assert.equal(await page.locator('#game-attack').isVisible(),false);assert.equal(await page.locator('#game-power-charge').getAttribute('aria-valuenow'),'0');
  await page.waitForTimeout(1300);assert.equal(await page.evaluate(()=>__testRun.ammo),0,'corrida não recarrega sozinha');
  await page.evaluate(async()=>{const c=await import('./runner-core.mjs'),r=__testRun;for(let i=0;i<14;i++){r.pickups=[{type:'ally',allyId:'jair',x:r.player.x+17,y:20,speed:0}];c.advanceRun(r,1/120);}});
  await page.waitForFunction(()=>document.getElementById('game-shield-count').textContent==='×2');assert.ok(await page.evaluate(()=>__testRun.shieldFor>0&&__testRun.shieldFor<=3));assert.equal(await page.evaluate(()=>__testRun.ammo),6);
  await page.waitForFunction(()=>!document.getElementById('game-reserve-shield').disabled,null,{timeout:4500});
  await page.locator('#game-reserve-shield').click();assert.equal(await page.evaluate(()=>__testRun.reserveShields),1);assert.equal(await page.evaluate(()=>__testRun.player.y),0);
  await page.evaluate(async()=>{const r=__testRun,{storyBossAt}=await import('./runner-bosses.mjs');r.boss={...storyBossAt(0),combat:true,hp:18,maxHp:18,total:18,remaining:18,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};r.ammo=0;r.ammoIdleFor=0;r.ammoReloadFor=0;});
  await page.locator('#runner-canvas').focus();await page.keyboard.down('j');await page.waitForTimeout(1300);assert.equal(await page.evaluate(()=>__testRun.ammo),0,'segurar vazio impede recarga');
  assert.match(await page.locator('#game-attack').getAttribute('aria-label'),/Solte/);await page.keyboard.up('j');
  await page.waitForFunction(()=>__testRun.ammo>0);assert.equal(await page.locator('#game-power-charge').getAttribute('aria-valuemax'),'12');
  await page.locator('#game').screenshot({path:path.resolve(__dirname,'../ux-captures/hud-ammo-shields-390.png')});assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('botão com munição vazia mantém tamanho compacto e deixa Flávio livre em 320px',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:320,height:844}});
 try{
  await begin(page);await page.evaluate(async()=>{const r=__testRun,{storyBossAt}=await import('./runner-bosses.mjs');for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];r.pickups=[];r.boss={...storyBossAt(0),combat:true,hp:18,maxHp:18,total:18,remaining:18,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};r.ammo=0;});
  await page.locator('#runner-canvas').focus();await page.keyboard.down('j');
  await page.waitForFunction(()=>document.getElementById('game-attack').getAttribute('aria-label').includes('Solte'));
  for(const state of ['held','released']){
   if(state==='released'){await page.keyboard.up('j');await page.waitForFunction(()=>!document.getElementById('game-attack').getAttribute('aria-label').includes('Solte'));}
   const track=await page.locator('#runner-canvas').boundingBox(),button=await page.locator('#game-attack').boundingBox();
   assert.ok(button.width<=120,`${state}: botão compacto, ${button.width}px`);assert.ok(button.x>=track.x+track.width*.5,`${state}: botão continua do lado direito`);
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:320,height:844},{width:390,height:844},{width:844,height:390}])test(`HUD limpo esconde vida na corrida e mostra só no chefe: ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];r.pickups=[];r.ammo=4;r.allyShieldProgress=3;});
  await page.waitForFunction(()=>document.getElementById('game-weapon-level').textContent==='4/6');
  assert.equal(await page.locator('#game-hero-health').isVisible(),false,'vida não aparece durante a corrida');
  assert.equal(await page.locator('#game-hero-portrait').isVisible(),false,'remove o retrato redundante durante a corrida');
  const accessibleAmmo=page.getByRole('progressbar',{name:/Munição de/});
  assert.equal(await accessibleAmmo.getAttribute('aria-valuenow'),'4');
  assert.equal(await accessibleAmmo.evaluate(e=>e.getBoundingClientRect().height),1,'munição acessível sem torre no cenário');
  assert.equal(await page.locator('#game-weapon-cycle').isVisible(),false,'não há troca antes da segunda arma');
  const track=await page.locator('#runner-canvas').boundingBox();
  for(const id of ['game-power-loadout','game-reserve-shield']){
   const box=await page.locator('#'+id).boundingBox();assert.ok(box.height>=36&&box.height<=42,`${id} compacto e fácil de tocar`);
   assert.ok(box.y>=track.y&&box.y+box.height<track.y+track.height*.4&&box.x>=track.x&&box.x+box.width<=track.x+track.width,`${id} fica no canto superior livre`);
  }
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/clean-run-${viewport.width}.png`)});
  await page.evaluate(async()=>{const r=__testRun,{storyBossAt}=await import('./runner-bosses.mjs');r.boss={...storyBossAt(0),combat:true,hp:18,maxHp:18,total:18,remaining:18,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};r.player.hp=1;});
  await page.waitForFunction(()=>!document.getElementById('game-hero-health').closest('[hidden]'));
  assert.equal(await page.locator('#game-hero-health').isVisible(),true);assert.equal(await page.locator('#game-hero-health').getAttribute('aria-valuenow'),'1');
  assert.equal(await page.locator('#game-power-charge').evaluate(e=>e.getBoundingClientRect().height),1);
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/clean-boss-${viewport.width}.png`)});
  const ammoBefore=await page.evaluate(()=>{const r=__testRun,ammo=r.ammo;r.boss=null;return ammo;});await page.waitForFunction(()=>!!document.getElementById('game-hero-health').closest('[hidden]'));
  assert.equal(await page.evaluate(()=>__testRun.ammo),Math.min(6,ammoBefore));assert.equal(await page.evaluate(()=>__testRun.allyShieldProgress),3);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('engrenagem lista todas as ações, remapeia teclado sem executar o jogo e salva os comandos',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];r.pickups=[];});
  await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('#game-control-bindings button[data-bind-action]').count(),24);
  const before=await page.evaluate(()=>({elapsed:__testRun.elapsed,x:__testRun.player.x,ammo:__testRun.ammo}));
  await page.locator('[data-bind-action="right"][data-bind-device="keyboard"]').click();await page.keyboard.press('l');
  assert.equal(await page.locator('[data-bind-action="right"][data-bind-device="keyboard"]').textContent(),'L');
  await page.locator('[data-bind-action="jump"][data-bind-device="keyboard"]').click();await page.keyboard.press('h');
  await page.locator('[data-bind-action="fire"][data-bind-device="keyboard"]').click();await page.keyboard.press('l');assert.match(await page.locator('#game-control-status').textContent(),/já está em uso/);await page.keyboard.press('n');
  const paused=await page.evaluate(()=>({elapsed:__testRun.elapsed,x:__testRun.player.x,ammo:__testRun.ammo}));assert.deepEqual(paused,before,'editar comandos não joga nem avança a corrida');
  await page.locator('#game-settings summary').click();await page.locator('#runner-canvas').scrollIntoViewIfNeeded();await page.locator('#runner-canvas').focus();
  await page.keyboard.down('d');await page.waitForTimeout(130);await page.keyboard.up('d');assert.equal(await page.evaluate(()=>__testRun.player.x),before.x);
  await page.keyboard.down('l');await page.waitForFunction(x=>__testRun.player.x>x+10,before.x);await page.keyboard.up('l');
  await page.evaluate(()=>{const r=__testRun;r.shieldFor=Infinity;r.pickups=[{type:'ze-gotinha',x:r.player.x+17,y:20,speed:0}];});
  await page.waitForFunction(()=>__testRun.player.isJacare);
  await page.keyboard.press('ArrowUp');await page.keyboard.press('h');
  assert.equal(await page.evaluate(()=>__testRun.player.isJacare),true,'nem o controle padrão nem o remapeado acelera a recuperação');
  await page.evaluate(()=>__testRun.player.jacareAge=9.95);
  await page.waitForFunction(()=>!__testRun.player.isJacare);
  await page.keyboard.press('h');await page.waitForFunction(()=>__testRun.player.y>10);await page.keyboard.press('n');await page.waitForFunction(()=>__testRun.shotsFired===1);
  await page.reload();await page.locator('#game-settings summary').click();
  for(const [action,key] of [['right','L'],['jump','H'],['fire','N']])assert.equal(await page.locator(`[data-bind-action="${action}"][data-bind-device="keyboard"]`).textContent(),key);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator('#game-settings').screenshot({path:path.resolve(__dirname,'../ux-captures/all-controls-390.png')});assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('controle usa analógico e botões reais da API, solta no desconectar e permite remapear',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},init:()=>{window.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pads});}});
 try{
  await begin(page);await page.evaluate(()=>{const r=__testRun;for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];r.pickups=[];window.__pads=[{connected:true,id:'Controle de teste',index:0,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}];});
  await page.waitForFunction(()=>document.getElementById('game-controller-status')?.textContent.includes('Controle de teste'));
  const x=await page.evaluate(()=>__testRun.player.x);await page.evaluate(()=>__pads[0].axes[0]=1);await page.waitForFunction(x=>__testRun.player.x>x+12,x);await page.evaluate(()=>__pads[0].axes[0]=0);
  await page.evaluate(()=>__pads[0].buttons[0]={pressed:true,value:1});await page.waitForFunction(()=>__testRun.player.y>15);await page.waitForFunction(()=>__testRun.player.y===0);await page.waitForTimeout(180);assert.equal(await page.evaluate(()=>__testRun.player.y),0,'segurar A não repete salto');
  await page.evaluate(()=>{__pads[0].buttons[0]={pressed:false,value:0};__pads[0].buttons[2]={pressed:true,value:1};});await page.waitForFunction(()=>__testRun.shotsFired>0);
  await page.evaluate(()=>window.__pads=[]);await page.waitForFunction(()=>__testRun.player.attackHeld===false&&__testRun.player.moveHeld===0);
  await page.evaluate(()=>window.__pads=[{connected:true,id:'Controle de teste',index:0,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}]);
  await page.locator('#game-settings summary').click();await page.waitForFunction(()=>document.getElementById('game-controller-status').textContent.includes('Controle de teste'));
  await page.locator('[data-bind-action="fire"][data-bind-device="gamepad"]').click();await page.evaluate(()=>__pads[0].buttons[6]={pressed:true,value:1});
  await page.waitForFunction(()=>document.querySelector('[data-bind-action="fire"][data-bind-device="gamepad"]').textContent.includes('LT'));
  await page.evaluate(()=>__pads[0].buttons[6]={pressed:false,value:0});await page.locator('#game-settings summary').click();await page.locator('#runner-canvas').scrollIntoViewIfNeeded();await page.locator('#runner-canvas').focus();
  const fired=await page.evaluate(()=>__testRun.shotsFired);await page.evaluate(()=>__pads[0].buttons[6]={pressed:true,value:1});await page.waitForFunction(n=>__testRun.shotsFired>n,fired);
  await page.evaluate(()=>window.__pads=[]);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('controle inicia a corrida e conclui a urna sem reiniciar ao segurar Start',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},init:()=>{delete window.IntersectionObserver;window.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pads});}});
 const button=async(index,pressed)=>page.evaluate(([index,pressed])=>{__pads[0].buttons[index]={pressed,value:pressed?1:0};},[index,pressed]);
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();await page.locator('#runner-canvas').scrollIntoViewIfNeeded();
  await page.evaluate(()=>window.__pads=[{connected:true,id:'Controle de teste',index:0,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}]);
  await page.waitForFunction(()=>document.getElementById('game-controller-status').textContent.includes('Controle de teste'));
  await button(9,true);await page.waitForFunction(()=>__testRun.status==='running');await button(9,false);
  await page.evaluate(async()=>{const r=__testRun,{storyBossAt}=await import('./runner-bosses.mjs');for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.obstacles=[];r.pickups=[];r.mode='story';r.bossesDefeated=16;r.boss={...storyBossAt(16),combat:true,hp:0,maxHp:64,total:64,remaining:0,fired:0,nextAttack:100};});
  await page.waitForFunction(()=>document.getElementById('game-ballot').hidden===false);await page.waitForTimeout(100);
  await button(0,true);await page.waitForFunction(()=>__testRun.ballot.digits==='1');await button(0,false);await page.waitForTimeout(100);
  await button(15,true);await page.waitForFunction(()=>document.activeElement?.dataset.urnaDigit==='2');await button(15,false);await page.waitForTimeout(100);
  await button(15,true);await page.waitForFunction(()=>document.activeElement?.dataset.urnaDigit==='3');await button(15,false);await page.waitForTimeout(100);
  await button(0,true);await page.waitForFunction(()=>__testRun.ballot.digits==='13');await button(0,false);await page.waitForTimeout(100);
  await button(9,true);await page.waitForFunction(()=>__testRun.status==='won');await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>__testRun.status),'won','manter a confirmação não dispara um novo Começar');await button(9,false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('mouse configurado na engrenagem salva ações, dispara e não deixa movimento preso',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:900,height:820},hasTouch:true});
 const mouseBinding=action=>page.locator(`[data-bind-action=${action}][data-bind-device=mouse]`);
 let input;
 try{
  await page.locator('#game-settings summary').click();
  await page.getByRole('columnheader',{name:'Mouse'}).waitFor();
  await mouseBinding('fire').click();await mouseBinding('fire').click({button:'right'});
  await mouseBinding('right').click();await mouseBinding('right').click({button:'middle'});
  await page.reload();await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  await page.locator('#game-settings summary').click();
  assert.match(await mouseBinding('fire').textContent(),/direit/i);assert.match(await mouseBinding('right').textContent(),/meio|central/i);
  await begin(page);
  await page.evaluate(()=>{const r=__testRun;r.nextRaid=r.nextBossAt=r.nextObstacle=r.nextAllyAt=r.nextSupportAt=r.nextPower=r.nextPassport=Infinity;r.obstacles=[];r.pickups=[];});
  const track=page.locator('#runner-canvas'),box=await track.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
  await page.mouse.down({button:'right'});await page.waitForFunction(()=>__testRun.shotsFired>0);
  input=await context.newCDPSession(page);
  await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(box.x+box.width*.4),y:Math.round(box.y+box.height*.6)}]});
  await input.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),true,'cancelar o toque não cancela o botão do mouse');
  await page.mouse.up({button:'right'});
  assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),false);
  const x=await page.evaluate(()=>__testRun.player.x);
  await page.mouse.down({button:'middle'});await page.waitForFunction(x=>__testRun.player.x>x+10,x);
  await page.mouse.down({button:'right'});assert.equal(await page.evaluate(()=>__testRun.player.attackHeld),true);
  await page.mouse.up({button:'right'});assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),1);
  await page.mouse.move(1,1);await page.mouse.up({button:'middle'});
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);
  await track.click();await page.waitForFunction(()=>__testRun.player.y>10);
  assert.deepEqual(errors,[]);
 }finally{await input?.detach();await context.close();}
});

test('controle continua disponível ao retornar pelo histórico da página',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844},init:()=>{window.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pads});}});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();await page.locator('#runner-canvas').scrollIntoViewIfNeeded();
  await page.evaluate(()=>window.__pads=[{connected:true,id:'Controle de teste',index:0,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}]);
  await page.waitForFunction(()=>document.getElementById('game-controller-status').textContent.includes('Controle de teste'));
  await page.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
  await page.waitForTimeout(120);await page.evaluate(()=>__pads[0].buttons[9]={pressed:true,value:1});
  await page.waitForFunction(()=>__testRun.status==='running');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('configurações bloqueiam teclas e controles da pista sem gastar suprimentos',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await begin(page);await page.evaluate(async()=>{
   const {storyBossAt}=await import('./runner-bosses.mjs'),r=__testRun;
   for(const k of ['nextRaid','nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.obstacles=[];r.pickups=[];r.reserveShields=1;r.ownedPowers.push('dilma');
   r.boss={...storyBossAt(0),combat:true,hp:18,maxHp:18,total:18,remaining:18,fired:0,age:0,phase:'recover',phaseFor:100,nextAttack:100};
  });
  await page.waitForFunction(()=>['game-attack','game-reserve-shield','game-weapon-cycle'].every(id=>!document.getElementById(id).disabled));
  await page.locator('#game-attack').waitFor();
  await page.locator('#game-settings summary').click();
  await page.waitForFunction(()=>['game-attack','game-reserve-shield','game-weapon-cycle'].every(id=>document.getElementById(id).disabled));
  await page.locator('.control-bindings-scroll').focus();
  const before=await page.evaluate(()=>({ammo:__testRun.ammo,reserve:__testRun.reserveShields,x:__testRun.player.x,elapsed:__testRun.elapsed}));
  await page.keyboard.press('j');await page.keyboard.press('e');await page.keyboard.press('ArrowRight');
  await page.locator('#runner-canvas').dispatchEvent('pointerdown',{button:0,pointerId:98,pointerType:'touch',isPrimary:true,clientX:100,clientY:100});
  await page.locator('#runner-canvas').dispatchEvent('pointerup',{pointerId:98,pointerType:'touch',clientX:100,clientY:100});
  await page.locator('#game-reserve-shield').dispatchEvent('click');await page.locator('#game-attack').dispatchEvent('click',{detail:0});
  const after=await page.evaluate(()=>({ammo:__testRun.ammo,reserve:__testRun.reserveShields,x:__testRun.player.x,elapsed:__testRun.elapsed}));
  assert.deepEqual(after,before);assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);assert.equal(await page.evaluate(()=>__testRun.player.y),0);
  assert.equal(await page.locator('#game-attack').isDisabled(),true);assert.equal(await page.locator('#game-reserve-shield').isDisabled(),true);assert.equal(await page.locator('#game-weapon-cycle').isDisabled(),true);
  await page.locator('#game-settings summary').click();await page.waitForFunction(()=>!document.getElementById('game-attack').disabled);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('nomes acessíveis dos comandos começam pelo rótulo visível, inclusive durante a captura',async()=>{
 const {context,page}=await open({viewport:{width:390,height:844}});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  await page.locator('#game-settings summary').click();
  const bindings=page.locator('#game-control-bindings button[data-bind-action]');
  assert.equal(await bindings.count(),24);
  async function checkLabel(button){
   const visible=(await button.textContent()).trim();
   assert.ok(visible,'comando tem rótulo visível');
   const prefix=visible.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   assert.equal(await button.and(page.getByRole('button',{name:new RegExp('^'+prefix)})).count(),1,
    `o nome acessível começa por "${visible}"`);
  }
  for(const button of await bindings.all())await checkLabel(button);
  for(const device of ['keyboard','mouse']){
   const button=page.locator(`[data-bind-action="jump"][data-bind-device="${device}"]`);
   await button.click();
   assert.equal(await button.getAttribute('aria-pressed'),'true');
   await checkLabel(button);
   await page.keyboard.press('Escape');
   await checkLabel(button);
  }
 }finally{await context.close();}
});

for(const viewport of [{width:568,height:320},{width:844,height:390}])test(`engrenagem ampliada cabe em paisagem e Esc cancela a captura: ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({viewport});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  await page.locator('#game-settings summary').click();
  assert.equal(await page.locator('#game-control-bindings tbody tr').count(),8);
  await page.waitForFunction(()=>{
   const panel=document.querySelector('#game-settings>.game-settings-content').getBoundingClientRect();
   return panel.height>0&&panel.top>=0&&panel.bottom<=innerHeight+1;
  });
  await page.locator('[data-bind-action=jump][data-bind-device=keyboard]').click();await page.keyboard.press('Escape');
  assert.equal(await page.locator('#game-expand').count(),0);assert.equal(await page.locator('#game-settings').evaluate(e=>e.open),true);
  assert.match(await page.locator('#game-control-status').textContent(),/cancelada/);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('rota de São Paulo, Brasília final e Infinito mantêm o destino correto',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  assert.equal(await page.locator('#game-route li').count(),8,'rota acompanha a História já selecionada na abertura');
  await page.locator('#game-mode-infinite').check();
  assert.equal(await page.locator('#game-route li').count(),6,'rota acompanha o modo Infinito antes da largada');
  assert.equal(await page.locator('#game').getAttribute('data-run-mode'),'endless');
  assert.doesNotMatch(await page.locator('#game-stage-time').textContent(),/História/);
  await page.locator('#game-mode-story').check();
  await begin(page);
  for(const [index,id] of [[2,'sao-paulo'],[7,'brasilia-final']]){
   await page.evaluate(async index=>{
    const r=__testRun,{STORY_OPENING_DISTANCE,SCENE_DISTANCE}=await import('./runner-core.mjs');
    Object.assign(r,{routeDistance:STORY_OPENING_DISTANCE+index*SCENE_DISTANCE+100,nextBossAt:Infinity,nextRaid:Infinity,nextObstacle:Infinity});
   },index);
   await page.waitForFunction(id=>document.querySelector('#game-route [aria-current="step"]')?.dataset.stage===id,id);
   assert.equal(await page.locator('#game-route li').count(),8);
  }
  await page.evaluate(()=>{__testRun.mode='endless';__testRun.routeDistance=15000;});
  await page.waitForFunction(()=>document.querySelector('#game-route [aria-current="step"]')?.dataset.stage==='argentina');
  assert.equal(await page.locator('#game-route li').count(),6);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('Povo Brasileiro é travessia sem mira, disparo ou barra de vida',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentCrowd:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs'),distance=nextStoryBossDistance(14);
   Object.assign(r,{routeDistance:distance,distance,bossesDefeated:14,nextBossAt:distance,nextRaid:Infinity,nextObstacle:Infinity});
  });
  await page.waitForFunction(()=>document.getElementById('game').dataset.boss==='povo');
  assert.equal(await page.locator('#game-attack').isVisible(),false);
  assert.equal(await page.locator('#game-boss-health').isVisible(),false);
  assert.match(await page.locator('#game-battle-attack').textContent(),/Povo Brasileiro/);
  await page.keyboard.press('j');assert.equal(await page.evaluate(()=>__testRun.shotsFired),0);
  await page.waitForFunction(()=>globalThis.__crowdFrames?.some(f=>f.preparing&&f.action==='move'&&f.reducedMotion));
  await page.waitForFunction(()=>globalThis.__crowdFrames?.some(f=>f.attacking&&f.reducedMotion));
  assert.equal(await page.evaluate(()=>__testRun.obstacles.some(o=>o.type==='crowd-lane')),true);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('treino opcional de Sofia começa no mapa paulista sem abrir urna',async()=>{
 const {context,page,errors}=await open({instrument:true,viewport:{width:390,height:844}});
 try{
  await page.getByRole('button',{name:'Começar corrida',exact:true}).waitFor();
  await page.locator('#game-mode-chooser').getByRole('button',{name:'Treinar chefões'}).click();
  await page.locator('[data-practice-id="sofia"]').click();
  await page.waitForFunction(()=>__testRun.boss?.type==='sofia');
  assert.match(await page.locator('#game-stage-name').textContent(),/São Paulo/);
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.getByText('Treino concluído!',{exact:true}).waitFor();
  assert.equal(await page.locator('#game-ballot').isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const width of [390,900])test(`atacantes regionais soltam suas próprias armas com corpo completo: ${width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentCasting:true,viewport:{width,height:900}});
 try{
  await begin(page);
  const rows=await page.evaluate(async()=>{const {STORY_ROSTERS}=await import('./runner-stage-roster.mjs');return STORY_ROSTERS.map(row=>({stageId:row.stageId,...row.overhead[0]}));});
  for(let stage=0;stage<rows.length;stage++){
   const expected=rows[stage];await page.evaluate(async stage=>{
    const c=await import('./runner-core.mjs'),r=__testRun;for(const k of ['nextBossAt','nextRaid','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
    r.elapsed=40;r.terrain.nextAt=Infinity;r.routeDistance=r.distance=c.STORY_OPENING_DISTANCE+stage*c.SCENE_DISTANCE+3100;r.obstacles=[];r.pickups=[];r.raid=null;r.boss=null;r.cameo=null;r.lastAction=null;r.actionStreak=0;r.nextObstacle=0;c.crouchRun(r,true);__castPoses=[];
    const rolls=[.1,.99,.5,.5];c.advanceRun(r,1/120,()=>rolls.shift()??.5);r.nextObstacle=Infinity;
   },stage);
   await page.waitForFunction(actor=>__castPoses.some(p=>p.type===actor&&p.attacking),expected.actor);
   const shots=await page.evaluate(()=>__testRun.obstacles.filter(o=>o.cast).map(o=>({actor:o.sourceActor,type:o.type,stageId:o.stageId,launched:o.launched})));
   assert.ok(shots.some(shot=>shot.actor===expected.actor&&shot.type===expected.weapon&&shot.stageId===expected.stageId&&shot.launched),JSON.stringify(shots));
   await page.locator('#runner-canvas').screenshot({path:path.resolve(__dirname,`../ux-captures/regional-${expected.stageId}-${width}.png`)});
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

test('toc-toc aparece no navegador em todas as oito etapas da História',async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentCasting:true,viewport:{width:390,height:844}});
 try{
  await begin(page);
  for(let stage=0;stage<8;stage++){
   await page.evaluate(async stage=>{const c=await import('./runner-core.mjs'),r=__testRun;for(const k of ['nextBossAt','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;r.nextRaid=999;r.elapsed=40;r.routeDistance=r.distance=c.STORY_OPENING_DISTANCE+stage*c.SCENE_DISTANCE+3100;r.obstacles=[];r.pickups=[];r.raid=null;r.boss=null;r.cameo=null;r.bossCooldown=0;__castPoses=[];},stage);
   await page.waitForFunction(()=>!!__testRun.raid&&__castPoses.some(p=>p.type==='joice'));
   const info=await page.evaluate(async()=>{const c=await import('./runner-core.mjs');return {stage:c.routeStageFor(__testRun).id,raid:__testRun.raid.stageId,count:__testRun.raidStages[c.routeStageFor(__testRun).id]};});
   assert.equal(info.raid,info.stage);assert.ok(info.count>=1);assert.match(await page.locator('#game-raid-title').textContent(),/JOICE/);
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:900,height:720}])test(`action boss controls move, slide both ways and charge the existing fire button at ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentSprites:true,instrumentCasting:true,viewport});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   for(const key of ['nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.obstacles=[];r.pickups=[];r.terrain.nextAt=Infinity;r.shieldFor=Infinity;
   r.distance=r.routeDistance=r.nextBossAt=nextStoryBossDistance(0);globalThis.__measureHero=true;
  });
  await page.waitForFunction(()=>__testRun.boss?.phase==='charge');
  await page.waitForFunction(()=>__castPoses.some(p=>p.type==='ana-elisa'&&p.platform===false));
  assert.equal(await page.evaluate(()=>__testRun.boss.platformer),true,'the real campaign uses the ground arena and its own character');
  const held=await page.evaluate(()=>({distance:__testRun.distance,route:__testRun.routeDistance}));
  for(const key of ['ArrowLeft','ArrowRight']){
   await page.evaluate(()=>{__testRun.player.x=180;__actorMotion=[];});
   await page.keyboard.down(key);
   await page.waitForFunction(()=>__actorMotion.some(a=>a.type==='flavio'&&!a.standing));
   await page.keyboard.down('ArrowDown');
   await page.waitForFunction(()=>__testRun.player.sliding);
   await page.waitForTimeout(100);
   const x=await page.evaluate(()=>__testRun.player.x);
   assert.ok(key==='ArrowLeft'?x<180:x>180,'the slide must actually travel in the chosen direction');
   await page.keyboard.up('ArrowDown');await page.keyboard.up(key);
  }
  await page.evaluate(()=>{const r=__testRun;r.boss.phase='recover';r.boss.phaseFor=100;r.boss.recover=100;r.obstacles=[];r.ammo=12;});
  await page.keyboard.down('j');
  await page.waitForFunction(()=>__testRun.player.chargeFor>.35);
  assert.equal(await page.locator('#game-power-loadout').getAttribute('data-charging'),'true');
  assert.match(await page.locator('#game-attack').getAttribute('aria-label'),/carregar o tiro/);
  await page.waitForFunction(()=>__testRun.player.chargedFlashFor>0);
  const battle=await page.evaluate(()=>({distance:__testRun.distance,route:__testRun.routeDistance,shots:__testRun.shotsFired,ammo:__testRun.ammo}));
  assert.equal(battle.distance,held.distance);assert.equal(battle.route,held.route);
  assert.ok(battle.ammo<=12-battle.shots-1,'a charge costs an additional round');
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/megaman-duel-${viewport.width}.png`)});
  await page.keyboard.up('j');assert.equal(await page.evaluate(()=>__testRun.player.chargeFor),0);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:900,height:720}])test(`stage progress and objectives follow running, pursuit and platform preparation at ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   for(const key of ['nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[key]=Infinity;
   r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.bossesDefeated=2;
   r.distance=r.routeDistance=28150;r.nextBossAt=nextStoryBossDistance(2);
  });
  await page.waitForFunction(()=>document.getElementById('game-stage-name').textContent==='Rio de Janeiro'&&document.getElementById('game').dataset.stageSection==='run');
  assert.match(await page.locator('#game-stage-time').getAttribute('aria-label'),/Rick Azevedo/);
  const progress=Number(await page.locator('#game-stage-progress').getAttribute('aria-valuenow'));assert.ok(progress>=5&&progress<10);
  const [header,meter]=await Promise.all([page.locator('.game-stage-header').boundingBox(),page.locator('#game-stage-progress').boundingBox()]);
  assert.ok(meter.width>100&&meter.x>=header.x&&meter.x+meter.width<=header.x+header.width+1);
  assert.ok(meter.y>=header.y&&meter.y+meter.height<=header.y+header.height+1);
  assert.match(await page.locator('#game-route li[data-stage="rio"] .game-route-guide').textContent(),/Dois vilões · 100 km de fuga/);
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/stage-flow-${viewport.width}.png`)});
  await page.evaluate(()=>{__testRun.raid={phase:'warning',stageId:'rio',remaining:30,recoveryFor:2.5,factIndex:0,id:1,waves:0,stageKeys:['0:rio']};});
  await page.waitForFunction(()=>document.getElementById('game').dataset.stageSection==='pursuit');
  assert.match(await page.locator('#game-stage-time').textContent(),/Perseguição/);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   r.raid=null;r.bossesDefeated=4;r.distance=r.routeDistance=34900;r.nextBossAt=nextStoryBossDistance(4);
   r.terrain.nextAt=r.elapsed+100;r.player.x=120;r.player.y=0;r.player.velocity=0;r.player.grounded=true;
  });
  await page.waitForFunction(()=>document.getElementById('game').dataset.stageSection==='prepare');
  assert.match(await page.locator('#game-stage-time').textContent(),/Plataformas/);
  await page.waitForFunction(()=>__testRun.terrain.active?.kind==='ground-lesson');
  await page.waitForFunction(()=>document.getElementById('game').dataset.stageSection==='platforms');
  assert.match(await page.locator('#game-stage-time').getAttribute('aria-label'),/pouse no topo/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});


for(const viewport of [{width:390,height:844},{width:900,height:720}])test(`one hundred kilometre legs and airborne platform travel are visible at ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   for(const k of ['nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.bossesDefeated=1;
   r.distance=r.routeDistance=r.nextBossAt=nextStoryBossDistance(1);
  });
  await page.waitForFunction(()=>__testRun.boss?.type==='xandao');
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.waitForFunction(()=>document.getElementById('game').dataset.stageSection==='leg');
  const readLeg=()=>page.evaluate(()=>({text:document.getElementById('game-stage-time').textContent,required:__testRun.storyLeg.requiredDistance,remaining:__testRun.storyLeg.requiredDistance-__testRun.storyLeg.groundDistance}));
  const before=await readLeg();
  const shown=state=>Number(state.text.match(/Fuga · (\d+,\d) km até a dupla/)[1].replace(',','.'))*1000;
  assert.equal(before.required,100000);assert.ok(before.remaining>99000);
  assert.ok(Math.abs(shown(before)-before.remaining)<=100,'the running counter matches physical distance within rounding and one UI frame');
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/pair-leg-${viewport.width}.png`)});
  await page.evaluate(async()=>{
   const c=await import('./runner-core.mjs'),r=__testRun,start=r.storyLeg.groundDistance;
   for(let i=0;i<1200&&r.storyLeg.groundDistance-start<2500;i++)c.advanceRun(r,1/120);
  });
  await page.waitForFunction(()=>Number(document.getElementById('game-stage-progress').getAttribute('aria-valuenow'))>=2);
  const after=await readLeg();assert.ok(shown(after)<shown(before)-2000);
  assert.ok(Math.abs(shown(after)-after.remaining)<=100,'the counter keeps following the moving run after two and a half kilometres');
  assert.equal(await page.evaluate(()=>__testRun.boss),null);
  await page.evaluate(async()=>{
   const c=await import('./runner-core.mjs'),{beginAirTransfer}=await import('./runner-terrain.mjs'),{pilotDodge}=await import('../tools/story-pilot.mjs'),r=__testRun;
   r.storyLeg=null;r.bossCooldown=0;r.bossesDefeated=6;r.nextBossAt=44000;r.distance=r.routeDistance=40400;
   Object.assign(r.player,{y:0,velocity:0,grounded:true,supportY:0});
   const a=beginAirTransfer(r,c.difficultyAt(r.distance,r.elapsed).speed,{routeStart:40400,routeEnd:41800,from:'sao-paulo',to:'argentina',fromName:'São Paulo',toName:'Argentina'});
   for(let i=0;i<1200&&r.status==='running';i++){
    pilotDodge(r);c.advanceRun(r,1/120);
    if(a.flight.progress>.30&&!r.player.grounded&&r.player.y>70)break;
   }
  });
  await page.waitForFunction(()=>document.getElementById('game').dataset.stageSection==='transfer');
  assert.match(await page.locator('#game-stage-time').textContent(),/Sem chão/);
  assert.match(await page.locator('#game-stage-time').getAttribute('aria-label'),/Cair no vazio encerra/);
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/air-platforms-${viewport.width}.png`)});
  assert.equal(await page.evaluate(()=>__testRun.status),'running');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:900,height:720}])test(`platform style arena receives jump release from keyboard, mouse, touch and controller at ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,viewport,init:()=>{window.__pads=[];Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__pads});}});
 try{
  await begin(page);
  await page.evaluate(()=>{
   const r=__testRun;for(const k of ['nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.routeDistance=r.nextBossAt=22000;
  });
  await page.waitForFunction(()=>__testRun.boss?.phase==='charge');
  await page.evaluate(()=>{Object.assign(__testRun.boss,{phase:'recover',phaseFor:100,reducedMotion:true});});
  await page.locator('#runner-canvas').focus();
  await page.keyboard.down('Space');await page.waitForFunction(()=>__testRun.player.y>15&&__testRun.player.velocity>300);
  await page.keyboard.up('Space');
  assert.ok(await page.evaluate(()=>__testRun.player.velocity<=260));
  await page.waitForFunction(()=>__testRun.player.grounded);
  // Releasing one bound jump key keeps another held key in control.
  const combined=await page.evaluate(()=>{
   const target=document.getElementById('runner-canvas');
   target.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
   target.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',bubbles:true}));
   document.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}));
   const one=__testRun.player.velocity;
   document.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowUp',bubbles:true}));
   return {one,both:__testRun.player.velocity};
  });
  assert.ok(combined.one>260);assert.equal(combined.both,260);
  await page.waitForFunction(()=>__testRun.player.grounded);
  const box=await page.locator('#runner-canvas').boundingBox();await page.mouse.move(box.x+box.width*.4,box.y+box.height*.5);
  await page.mouse.down();await page.waitForFunction(()=>__testRun.player.y>15&&__testRun.player.velocity>300);
  await page.mouse.up();assert.ok(await page.evaluate(()=>__testRun.player.velocity<=260));
  await page.waitForFunction(()=>__testRun.player.grounded);
  const canvas=page.locator('#runner-canvas'),touch={pointerId:724,pointerType:'touch',isPrimary:true,button:0,clientX:220,clientY:280};
  await canvas.dispatchEvent('pointerdown',touch);await canvas.dispatchEvent('pointermove',{...touch,clientY:230});
  await page.waitForFunction(()=>__testRun.player.y>15&&__testRun.player.velocity>300);
  await canvas.dispatchEvent('pointerup',{...touch,clientY:230});assert.ok(await page.evaluate(()=>__testRun.player.velocity<=260));
  await page.waitForFunction(()=>__testRun.player.grounded);
  await page.evaluate(()=>{window.__pads=[{connected:true,id:'Controle de plataforma',index:0,axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}];});
  await page.waitForFunction(()=>document.getElementById('game-controller-status').textContent.includes('Controle de plataforma'));
  await page.evaluate(()=>__pads[0].buttons[0]={pressed:true,value:1});
  await page.waitForFunction(()=>__testRun.player.y>15&&__testRun.player.velocity>300);
  await page.evaluate(()=>__pads[0].buttons[0]={pressed:false,value:0});
  await page.waitForFunction(()=>__testRun.player.velocity<=260);
  await page.waitForFunction(()=>__testRun.player.grounded);
  await fs.mkdir(path.resolve(__dirname,'../ux-captures'),{recursive:true});
  await page.locator('#game').screenshot({path:path.resolve(__dirname,`../ux-captures/maker-arena-${viewport.width}.png`)});
  const resumed=await page.evaluate(async()=>{
   const c=await import('./runner-core.mjs'),r=__testRun;r.boss.hp=0;c.advanceRun(r,1/120);
   const opening=!!r.arenaExit,before=r.distance;c.advanceRun(r,1/120);return {opening,moved:r.distance>before,status:r.status};
  });
  // A estrada retoma automaticamente após vencer o chefe no Runner.
  assert.deepEqual(resumed,{opening:true,moved:true,status:'running'});
  const postVictory=await page.evaluate(()=>__testRun.distance);
  await page.waitForFunction(distance=>__testRun.distance>distance,postVictory);
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 }finally{await context.close();}
});

for(const viewport of [{width:390,height:844},{width:900,height:720}])test(`Runner Story pauses its road during duels and resumes automatically at ${viewport.width}px`,async()=>{
 const {context,page,errors}=await open({instrument:true,instrumentSprites:true,viewport});
 try{
  await begin(page);
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   for(const k of ['nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;
   r.terrain.nextAt=Infinity;r.obstacles=[];r.pickups=[];r.routeDistance=nextStoryBossDistance(0);r.nextBossAt=0;__measureHero=true;
  });
  await page.waitForFunction(()=>__testRun.boss&&!__testRun.boss.traversal&&__actorMotion.at(-1)?.standing);
  const held=await page.evaluate(()=>({distance:__testRun.distance,elapsed:__testRun.elapsed}));
  await page.waitForFunction(t=>__testRun.elapsed>t+.25,held.elapsed);
  assert.equal(await page.evaluate(()=>__testRun.distance),held.distance,'duel stops the road without pausing combat');
  await page.evaluate(()=>{__testRun.boss.hp=0;});
  await page.waitForFunction(()=>!__testRun.boss);
   await page.waitForFunction(d=>__testRun.distance>d&&!__actorMotion.at(-1)?.standing,held.distance);
   assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);
  assert.equal(await page.evaluate(()=>__testRun.status),'running');
  await page.evaluate(async()=>{
   const r=__testRun,{nextStoryBossDistance}=await import('./runner-bosses.mjs');
   r.bossesDefeated=8;r.routeDistance=nextStoryBossDistance(8);r.nextBossAt=0;r.bossCooldown=0;r.obstacles=[];r.pickups=[];
  });
  await page.waitForFunction(()=>__testRun.boss?.traversal);
  const moving=await page.evaluate(()=>__testRun.distance);
  await page.waitForFunction(d=>__testRun.distance>d+25&&!__actorMotion.at(-1)?.standing,moving);
  assert.equal(await page.evaluate(()=>__testRun.player.moveHeld),0);
  assert.equal(await page.evaluate(()=>__testRun.status),'running');assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
