import test from 'node:test';import assert from 'node:assert/strict';
import * as core from '../tanahoraflavio/runner-core.mjs';
import {advanceHeroShots} from '../tanahoraflavio/runner-projectile-combat.mjs';
import {legacyBossAt,optionalStoryBossAt,storyBossAt,STORY_ENCOUNTERS} from '../tanahoraflavio/runner-bosses.mjs';
const make=()=>{const r=core.createRun();core.startRun(r);for(const k of ['nextBossAt','nextRaid','nextObstacle','nextAllyAt','nextSupportAt','nextPower','nextPassport'])r[k]=Infinity;return r;};
const step=(r,t)=>{for(let i=0;i<t*120&&r.status==='running';i++)core.advanceRun(r,1/120,()=>.5);};
test('vencer Dilma concede e equipa vento; a revanche melhora o mesmo poder sem duplicar o inventário',()=>{
 const r=make();r.mode='story';r.bossesDefeated=11;r.boss={...legacyBossAt(11),combat:true,hp:0,maxHp:50,total:50,remaining:0,fired:0,nextAttack:100};
 core.advanceRun(r,1/120);assert.ok(r.ownedPowers?.includes('dilma'));assert.equal(r.activePower,'dilma');assert.equal(r.powerLevels.dilma,1);assert.equal(r.lastPowerReward.id,'dilma');
 assert.equal(typeof core.grantBossPower,'function');core.grantBossPower(r,'dilma');assert.equal(r.powerLevels.dilma,2);assert.equal(r.ownedPowers.filter(id=>id==='dilma').length,1);
 assert.equal(core.grantBossPower(r,'santiago'),false);assert.deepEqual(core.createRun().ownedPowers,['ivermectina']);
});
test('tiros na corrida derrotam um perseguidor hostil e interceptam um projétil sem gastar passaportes',()=>{
 const r=make(),body={type:'pf',x:320,width:34,height:44,speed:0,action:'jump'},y=core.heroMuzzleFor(r).y;
 r.passports=8;r.obstacles=[body,{type:'message',x:455,width:34,height:44,y,speed:100,projectile:true,launched:true,launchX:472,targetX:r.player.x+17,launchY:y,targetY:y}];
 assert.equal(core.setAttackRun(r,true),true);assert.equal(core.attackRun(r),true);step(r,1);
 assert.equal(body.destroyed,true);assert.equal(body.hitPoints,0);assert.equal(r.defeatedEnemies,1);
 assert.deepEqual(r.obstacles,[]);assert.equal(r.passports,8);assert.equal(r.status,'running');
});
test('vento herdado da Dilma dispersa projéteis; trocar poder respeita bloqueios e mantém o tiro em voo',()=>{
 const r=make();assert.equal(typeof core.equipHeroPower,'function');assert.equal(core.equipHeroPower(r,'dilma'),false);
 core.grantBossPower(r,'dilma');core.attackRun(r);const shot=r.heroShots[0];assert.equal(shot.powerId,'dilma');assert.equal(shot.type,'wind');
 r.obstacles=[{type:'hammer',owner:'xandao',bossAttack:true,projectile:true,launched:true,x:shot.x+60,y:shot.y,width:25,height:28,speed:0,waitFor:0,action:'jump',launchX:shot.x+72,targetX:r.player.x,launchY:shot.y,targetY:shot.y}];
 core.equipHeroPower(r,'ivermectina');assert.equal(r.heroShots[0],shot);step(r,.2);assert.ok(!r.obstacles.length,'vento remove o projétil em sua trajetória');
});
test('rajada de Janones, planilha de Simone e selo de Dino têm comportamento físico próprio',()=>{
 for(const id of ['janones','simone','dino']){
  const r=make();core.grantBossPower(r,id);core.attackRun(r);
  if(id==='dino'){assert.equal(r.heroShots.length,1);assert.ok(r.heroShots[0].damage>2);}
  else{assert.equal(r.heroShots.length,3);step(r,.1);assert.equal(new Set(r.heroShots.map(s=>Math.round(s.y))).size,3);}
 }
});

test('ordem das primeiras lutas forma uma cadeia: o poder ganho é a fraqueza do próximo vilão novo',async()=>{
 const {bossProfileFor}=await import('../tanahoraflavio/runner-boss-profiles.mjs');
 const order=[...new Set(Array.from({length:24},(_,i)=>legacyBossAt(i).type))];
 for(let i=1;i<order.length;i++)assert.equal(bossProfileFor(order[i]).weakness,order[i-1],order[i]);
});
test('projétil alto já lançado mantém velocidade de saída e posição contínua após girar a tela',()=>{
 const r=make();r.viewportWidth=900;r.obstacles=[{type:'microphone',sourceActor:'joice',approach:'overhead',projectile:true,launched:true,x:317,y:84,width:46,height:72,speed:200,waitFor:0,launchX:600,targetX:137,targetY:84,cast:{fromX:600,fromY:84,toX:400,flightFor:.4,flightAge:.7}}];
 core.resizeRun(r,480);const shot=r.obstacles[0],before=shot.x;
 assert.ok(Math.abs(shot.speed)>=180);core.advanceRun(r,1/120);assert.ok(Math.abs(shot.x-before+shot.speed/120)<1e-7,'resize não faz salto tardio na cauda do voo');
});

test('Lula no Infinito conclui a luta quando seus bumerangues foram evitados',()=>{
 const r=make();r.nextBossAt=0;r.bossBag=['lula'];r.shieldFor=Infinity;step(r,90);assert.ok(r.bossesDefeated>=1,'retorno visual não prende a contagem de ataques do chefe');
});


test('vencer cada novo duelo equipa sua técnica própria e o disparo usa a física correspondente',()=>{
 const specs={
  'ana-elisa':['network-panel','stack',3],rick:['signal-pulse','wave',1],sofia:['arrow-panel','pierce',1],
  guilherme:['garden-box','bounce',1],erika:['stage-spotlight','double',2],jones:['debate-card','return',1],
  maestro:['baton-wave','orbit',1],capita:['wind-flag','gust',1]
 };
 const campaign=Array.from({length:STORY_ENCOUNTERS},(_,i)=>storyBossAt(i));
 for(const [id,[projectile,behavior,count]] of Object.entries(specs)){
  const r=make(),b=campaign.find(row=>row.type===id)||optionalStoryBossAt(id);
  r.boss={...b,combat:true,phase:'recover',phaseFor:1,hp:0,maxHp:b.hp,total:b.hp,remaining:0,fired:0,nextAttack:100};
  core.advanceRun(r,1/120);
  assert.equal(r.activePower,id);assert.equal(r.lastPowerReward.id,id);
  assert.equal(r.powerLevels[id],1);assert.ok(r.ownedPowers.includes(id));
  assert.equal(core.attackRun(r),true);assert.equal(r.heroShots.length,count);
  assert.ok(r.heroShots.every(shot=>shot.type===projectile&&shot.behavior===behavior&&shot.powerId===id));
 }
});

test('as travessias não entregam armamento nem alteram a arma equipada',()=>{
 const r=make();
 for(const id of ['fiscal','povo','renato-freitas'])assert.equal(core.grantBossPower(r,id),false,id);
 assert.deepEqual(r.ownedPowers,['ivermectina']);assert.equal(r.activePower,'ivermectina');
});


test('martelo herdado amplia temporariamente a colisão real perto do impacto, sem alterar a órbita do Maestro',()=>{
 for(const target of ['body','projectile'])for(const [id,age,expected] of [
  ['xandao',.1,false],['xandao',.84,true],['xandao',1.1,false],['maestro',.84,false]
 ]){
  const r=make();core.grantBossPower(r,id);assert.equal(core.attackRun(r),true);
  const shot=r.heroShots[0];Object.assign(shot,{x:200,y:70,vx:0,vy:0,age,flightFor:1});
  const body=target==='body'?{type:'pf',x:226,width:12,height:90,speed:0}:
   {type:'message',x:226,width:12,height:12,y:70,speed:0,projectile:true,launched:true};
  r.obstacles=[body];advanceHeroShots(r,.01);
  const label=id+'/'+age+'/'+target;
  assert.equal(!!body.destroyed,expected,label);
  if(id==='xandao')assert.ok(Math.abs(shot.impactRadius-(expected?16:0))<1e-6,label);
  else assert.equal(shot.impactRadius,undefined,label);
 }
});

test('pulso herdado de Rick alterna alcance real, ao contrário da onda crescente de Joice',()=>{
 for(const target of ['body','projectile'])for(const [id,age,expected,radius] of [
  ['rick',.19,true,34],['rick',.39,false,11],['rick',.59,true,34],
  ['joice',.19,false,null],['joice',.39,true,null],['joice',.59,true,null]
 ]){
  const r=make();core.grantBossPower(r,id);assert.equal(core.attackRun(r),true);
  const shot=r.heroShots[0];Object.assign(shot,{x:200,y:70,vx:0,vy:0,age,flightFor:1});
  const body=target==='body'?{type:'pf',x:226,width:12,height:90,speed:0}:
   {type:'message',x:226,width:12,height:12,y:70,speed:0,projectile:true,launched:true};
  r.obstacles=[body];advanceHeroShots(r,.01);
  const label=id+'/'+age+'/'+target;
  assert.equal(!!body.destroyed,expected,label);
  if(id==='rick')assert.ok(Math.abs(shot.signalRadius-radius)<1e-6,label);
  else assert.equal(shot.signalRadius,undefined,label);
 }
});


test('mala de Boulos faz um arco longo e dois curtos, jardineira mantém três arcos uniformes',()=>{
 for(const id of ['boulos','guilherme']){
  const r=make();core.resizeRun(r,900);core.grantBossPower(r,id);assert.equal(core.attackRun(r),true);
  const shot=r.heroShots[0],initialY=shot.y,initialX=shot.x,flight=shot.flightFor,dt=flight/8;
  const samples=[];
  for(let i=1;i<=8;i++){
   advanceHeroShots(r,dt);
   assert.ok(r.heroShots.includes(shot),id+' uninterrupted flight');
   const u=i/8,expected=id==='boulos'?(u<.5?42*Math.sin(u*2*Math.PI):18*Math.abs(Math.sin((u-.5)*4*Math.PI))):28*Math.abs(Math.sin(u*Math.PI*3));
   const lift=shot.y-initialY-shot.vy*shot.age;
   assert.ok(Math.abs(lift-expected)<1e-7,id+'/'+u+' lift '+lift);
   assert.ok(Math.abs(shot.x-initialX-shot.vx*shot.age)<1e-7,id+'/'+u+' aim');
   samples.push(lift);
  }
  if(id==='boulos'){assert.ok(samples[1]>40);assert.ok(samples[4]<19);assert.ok(Math.abs(samples[3])<1e-7);}
  assert.ok(Math.abs(samples[7])<1e-7,id+' landing');
 }
});


test('descrições de Rick e Boulos refletem as trajetórias distintas na corrida',async()=>{
 const {HERO_POWERS}=await import('../tanahoraflavio/runner-earned-powers.mjs');
 assert.match(HERO_POWERS.rick.description,/expande e contrai/);
 assert.match(HERO_POWERS.boulos.description,/um salto longo e dois curtos/);
});


test('painéis de Ana Elisa abrem e convergem, planilhas de Simone mantêm faixas paralelas',()=>{
 for(const id of ['ana-elisa','simone']){
  const r=make();core.resizeRun(r,900);core.grantBossPower(r,id);const ammo=r.ammo;assert.equal(core.attackRun(r),true);
  const shots=[...r.heroShots],flight=shots[1].flightFor;assert.equal(shots.length,3);assert.equal(r.ammo,ammo-1);
  for(let i=1;i<=4;i++){
   advanceHeroShots(r,flight/4);assert.equal(r.heroShots.length,3,id);
   const u=i/4,expected=id==='ana-elisa'?18*(1-u+Math.sin(Math.PI*u)):18;
   for(const [j,shot] of shots.entries())assert.ok(Math.abs(shot.y-shots[1].y-(j-1)*expected)<1e-7,id+'/'+u+'/'+j);
  }
 }
});

test('abertura dos painéis intercepta ameaça fora das faixas paralelas de Simone',()=>{
 for(const id of ['ana-elisa','simone']){
  const r=make();core.resizeRun(r,900);core.grantBossPower(r,id);core.attackRun(r);
  const middle=r.heroShots[1];advanceHeroShots(r,middle.flightFor/2);
  const threat={type:'message',x:middle.x+2,y:middle.y+27,width:2,height:2,speed:0,projectile:true,launched:true};
  r.obstacles=[threat];advanceHeroShots(r,1/120);
  assert.equal(!!threat.destroyed,id==='ana-elisa',id);
 }
});
