import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../tanahoraflavio/runner-core.mjs';
import {pilotCounter,pilotDodge} from '../tools/story-pilot.mjs';
import {arenaPatternFor,bossPresentationFor,bossArenaPose} from '../tanahoraflavio/runner-bosses.mjs';

const DT=1/120;
const storyStages=[
 ['brasilia',['ana-elisa','xandao'],['renato-freitas','jones']],
 ['rio',['rick','joice'],['maestro']],
 ['sao-paulo',['guilherme','erika'],['sofia']],
 ['argentina',['soraya','dilma'],['capita']],
 ['paraguai',['fiscal','haddad'],[]],
 ['florida',['boulos','simone'],[]],
 ['casa-branca',['dino','meme-army'],[]],
 ['brasilia-final',['povo','janones','lula'],[]]
];
const crossings=['fiscal','povo','renato-freitas'];
const settings={mode:'story',seed:17};

function enterPractice(practiceId,width=900,assisted=false,seed=settings.seed){
 const run=core.createRun({...settings,practiceId,assisted,seed});
 core.resizeRun(run,width);
 core.startRun(run);
 core.advanceRun(run,DT);
 return run;
}

function crossingOpening(run,id,maxFrames){
 let entry;
 for(let frame=0;frame<maxFrames&&run.status==='running';frame++){
  pilotCounter(run);
  if(run.reserveShields&&run.shieldFor<=0)core.activateReserveShield(run);
  core.advanceRun(run,DT);
  if(run.boss?.type!==id)continue;
  entry??={distance:run.distance,elapsed:run.elapsed};
  const attack=run.obstacles.find(o=>o.bossAttack&&o.owner===id);
  if(attack){
   return {speed:(run.distance-entry.distance)/(run.elapsed-entry.elapsed),
    attackAt:run.boss.age,attack:{...attack,x:attack.x-core.playerX(run)}};
  }
 }
 assert.fail(`Crossing ${id} did not launch: ${run.status} · ${JSON.stringify(run.lastHit)}`);
}

test('direct practice opens every Story encounter in its own stage with canonical and actor IDs',()=>{
 for(const [stage,mandatory,optional] of storyStages){
  for(const [prefix,ids] of [['campaign',mandatory],['optional',optional]]){
   for(const id of ids){
    for(const practiceId of [id,`${prefix}-${id}`]){
     const run=enterPractice(practiceId);
     const traversal=crossings.includes(id);
     assert.equal(run.boss?.type,id,practiceId);
     assert.equal(run.boss.id,`${prefix}-${id}`,practiceId);
     assert.equal(run.boss.stageId,stage,practiceId);
     assert.equal(core.routeStageFor(run).id,stage,practiceId);
     assert.equal(run.boss.traversal,traversal,practiceId);
     assert.equal(run.boss.platformer,!traversal,practiceId);
     assert.equal(run.ammo,6,practiceId);
     assert.equal(run.bossesDefeated,0,practiceId);
     if(!traversal)assert.equal(core.scoreFor(run),0,practiceId);
    }
   }
  }
 }
});

test('practice preserves the challenge of the final duel on both difficulty settings',()=>{
 for(const assisted of [false,true]){
  const run=core.createRun({...settings,practiceId:'lula',assisted});
  core.startRun(run);
  core.advanceRun(run,DT);
  assert.equal(run.boss?.hp,assisted?104:130);
  assert.equal(run.boss?.maxHp,run.boss.hp);
  assert.ok(Math.abs(run.boss.challengePressure-(assisted?0:.169))<1e-10);
 }
});

test('late practice crossings match the running tempo and opening attack of a complete Story route',()=>{
 const campaign=core.createRun(settings);
 core.resizeRun(campaign,480);
 core.startRun(campaign);
 for(const id of ['fiscal','povo']){
  const reference=crossingOpening(campaign,id,120*4200);
  const practice=core.createRun({...settings,practiceId:id});
  const practiceStart=practice.distance;
  assert.equal(core.scoreFor(practice),0,id);
  core.resizeRun(practice,480);
  core.startRun(practice);
  const direct=crossingOpening(practice,id,120*5);
  // Campaign play adds elapsed time and metres on each flight and detour.
  assert.ok(Math.abs(direct.speed-reference.speed)<reference.speed*.01,`${id}: ${direct.speed} vs ${reference.speed} m/s`);
  assert.equal(direct.attackAt,reference.attackAt,id);
  assert.deepEqual(direct.attack,reference.attack,id);
  assert.equal(practice.routeDistance,campaign.routeDistance,id);
  assert.equal(core.scoreFor(practice),Math.floor(practice.distance-practiceStart),id);
  assert.equal(core.scoreFor(campaign),Math.floor(campaign.distance),id);
 }
});

test('mandatory practice equips preceding Story rewards without awarding campaign progress',()=>{
 const first=enterPractice('ana-elisa');
 assert.deepEqual(first.ownedPowers,['ivermectina']);
 assert.equal(first.movementSkills.doubleJump,false);
 const soraya=enterPractice('soraya');
 assert.deepEqual(soraya.ownedPowers,['ivermectina','ana-elisa','xandao','rick','joice','guilherme','erika']);
 assert.equal(soraya.activePower,'erika');
 assert.equal(soraya.movementSkills.doubleJump,false);
 const haddad=enterPractice('haddad');
 assert.equal(haddad.activePower,'dilma','a traversal does not grant a weapon');
 assert.equal(haddad.movementSkills.doubleJump,true);
 assert.equal(haddad.lastPowerReward,null);
 assert.equal(haddad.lastSkillReward,null);
 assert.equal(haddad.storyLeg,null);
 assert.equal(haddad.bossesDefeated,0);
 assert.equal(haddad.passports,0);
 assert.deepEqual(haddad.ballot,{digits:'',message:''});
 const optional=enterPractice('maestro');
 assert.deepEqual(optional.ownedPowers,['ivermectina']);
 assert.equal(optional.movementSkills.doubleJump,false);
 assert.equal(optional.distance,optional.routeDistance);
});

test('invalid, mismatched and non-Story practice IDs keep the ordinary run factory',()=>{
 const campaign=core.createRun(settings);
 for(const practiceId of ['',null,0,{},'not-a-boss','pf','constructor','optional-lula','campaign-jones']){
  assert.deepEqual(core.createRun({...settings,practiceId}),campaign);
 }
 const endless={...settings,mode:'endless'};
 assert.deepEqual(core.createRun({...endless,practiceId:'lula'}),core.createRun(endless));
});

test('all 22 encounters can be won in practice on both difficulties without continuing the campaign',()=>{
 const ids=storyStages.flatMap(([,mandatory,optional])=>[...mandatory,...optional]);
 for(const id of ids)for(const width of [480,900])for(const assisted of [false,true]){
  const run=enterPractice(id,width,assisted);
  const traversal=crossings.includes(id);
  if(traversal)assert.equal(core.attackRun(run),false,id);
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);
   core.advanceRun(run,DT);
  }
  assert.equal(run.lastBoss,id,`${id}/${width}/assisted=${assisted}: ${JSON.stringify(run.lastHit)}`);
  assert.equal(run.status,'won',id);
  assert.equal(run.boss,null,id);
  assert.equal(run.storyLeg,null,id);
  assert.equal(run.nextBossAt,Infinity,id);
  assert.equal(core.ballotDigit(run,1),false,id);
  assert.equal(core.ballotConfirm(run),false,id);
  assert.deepEqual(run.ballot,{digits:'',message:''},id);
  if(traversal)assert.equal(run.shotsFired,0,id);
 }
});

test('a repeated practice and a new campaign each start with fresh run state',()=>{
 const first=enterPractice('soraya');
 assert.equal(first.boss?.type,'soraya');
 const expected=structuredClone(first);
 first.boss.hp=0;
 core.advanceRun(first,DT);
 assert.equal(first.status,'won');
 assert.equal(first.movementSkills.doubleJump,true);
 assert.deepEqual(enterPractice('soraya'),expected);
 const campaign=core.createRun(settings);
 assert.equal(campaign.practice,null);
 assert.equal(campaign.routeDistance,0);
 assert.equal(core.scoreFor(campaign),0);
 assert.equal(campaign.bossesDefeated,0);
 assert.deepEqual(campaign.ownedPowers,['ivermectina']);
 assert.equal(campaign.movementSkills.doubleJump,false);
 assert.deepEqual(campaign.ballot,{digits:'',message:''});
});


test('every direct arena exposes its own authored opening and windup before its first attack',()=>{
 const ids=storyStages.flatMap(([,mandatory,optional])=>[...mandatory,...optional]).filter(id=>!crossings.includes(id));
 const signatures=new Set();
 for(const id of ids){
  const example=enterPractice(id);
  const opening=arenaPatternFor(example.boss,0);
  assert.ok(opening.signature,id);
  assert.ok(!signatures.has(opening.signature),`${id}: repeated opening ${opening.signature}`);
  signatures.add(opening.signature);
  for(const width of [480,900])for(const assisted of [false,true]){
   const label=`${id}/${width}/assisted=${assisted}`,run=enterPractice(id,width,assisted);
   let prepared=false,attack=false;
   const poses=new Set();
   for(let frame=0;frame<120*15&&run.status==='running'&&run.boss;frame++){
    const boss=run.boss;
    const cue=bossPresentationFor(boss,run.obstacles,{continuousCast:true});
    const pose=bossArenaPose(boss,width);
    assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.platformY),label);
    assert.ok(cue.progress>=0&&cue.progress<=1,label);
    assert.ok(Number(cue.preparing)+Number(cue.attacking)+Number(cue.recovering)<=1,label);
    poses.add(`${Math.round(pose.x)},${Math.round(pose.platformY)}`);
    if(cue.preparing)prepared=true;
    if(run.obstacles.some(o=>o.bossAttack&&o.owner===id)){
     attack=true;break;
    }
    pilotDodge(run);
    core.advanceRun(run,DT);
   }
   assert.ok(prepared,`${label}: missing windup`);
   assert.ok(attack,`${label}: missing attack`);
   assert.ok(poses.size>1,`${label}: static arena pose`);
   assert.equal(run.shotsFired,0,label);
  }
 }
});

test('every ground practice encounter preserves continuous movement and a mobile reaction corridor across seeds',()=>{
 const ids=storyStages.flatMap(([,mandatory,optional])=>[...mandatory,...optional]).filter(id=>!crossings.includes(id));
 assert.equal(ids.length,19);
 for(const id of ids)for(const width of [480,900])for(const assisted of [false,true])for(const seed of [17,31]){
  const run=enterPractice(id,width,assisted,seed),boss=run.boss;
  const label=`${id}/${width}/assisted=${assisted}/seed=${seed}`;
  assert.equal(boss?.platformer,true,label);
  let prior,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<1200;i++){
   const pose=bossArenaPose({...boss,age:1.1+i*DT,phase:'recover'},width);
   assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.platformY),label);
   assert.ok(pose.x>=width-132&&pose.x<=width-52,label+' corridor');
   assert.ok(pose.platformY>=0&&pose.platformY<=96,label+' height');
   if(prior)assert.ok(Math.hypot(pose.x-prior.x,pose.platformY-prior.platformY)<8,label+' continuity');
   minY=Math.min(minY,pose.platformY);maxY=Math.max(maxY,pose.platformY);prior=pose;
  }
  assert.equal(minY,0,label+' landing');
  assert.ok(maxY>=60,label+' leap');
 }
});

test('each practice encounter remains winnable using controls on an independent seed',()=>{
 const ids=storyStages.flatMap(([,mandatory,optional])=>[...mandatory,...optional]);
 for(const id of ids)for(const width of [480,900])for(const assisted of [false,true]){
  const run=enterPractice(id,width,assisted,31);
  const label=`${id}/${width}/assisted=${assisted}/seed=31`;
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);
   core.advanceRun(run,DT);
  }
  assert.equal(run.status,'won',label+' '+JSON.stringify(run.lastHit));
  assert.equal(run.lastBoss,id,label);
  assert.equal(run.boss,null,label);
  assert.equal(run.nextBossAt,Infinity,label);
  if(crossings.includes(id))assert.equal(run.shotsFired,0,label);
 }
});


test('hammer reward remains winnable against its next Story boss using controls across widths and seeds',()=>{
 for(const width of [480,900])for(const assisted of [false,true])for(const seed of [17,31]){
  const run=enterPractice('rick',width,assisted,seed);
  const label=`rick/hammer/${width}/assisted=${assisted}/seed=${seed}`;
  assert.ok(run.ownedPowers.includes('xandao'),label);
  assert.equal(core.equipHeroPower(run,'xandao'),true,label);
  let launched=false,expanded=false;
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);
   core.advanceRun(run,DT);
   for(const shot of run.heroShots){
    if(shot.powerId!=='xandao')continue;
    launched=true;
    if(shot.impactRadius>0)expanded=true;
   }
  }
  assert.ok(launched,label+' fired hammer');
  assert.ok(expanded,label+' reached timed expansion');
  assert.equal(run.status,'won',label+' '+JSON.stringify(run.lastHit));
  assert.equal(run.lastBoss,'rick',label);
 }
});

test('Rick signal reward remains winnable against Joice in Story practice across widths and seeds',()=>{
 for(const width of [480,900])for(const assisted of [false,true])for(const seed of [17,31]){
  const run=enterPractice('joice',width,assisted,seed);
  const label=`joice/signal/${width}/assisted=${assisted}/seed=${seed}`;
  assert.ok(run.ownedPowers.includes('rick'),label);
  assert.equal(core.equipHeroPower(run,'rick'),true,label);
  let launched=false,expanded=false;
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);
   core.advanceRun(run,DT);
   for(const shot of run.heroShots){
    if(shot.powerId!=='rick')continue;
    launched=true;
    if(shot.signalRadius>shot.radius+6)expanded=true;
   }
  }
  assert.ok(launched,label+' fired signal');
  assert.ok(expanded,label+' expanded signal');
  assert.equal(run.status,'won',label+' '+JSON.stringify(run.lastHit));
  assert.equal(run.lastBoss,'joice',label);
 }
});


test('Boulos suitcase reward remains winnable against Simone in Story practice across widths and seeds',()=>{
 for(const width of [480,900])for(const assisted of [false,true])for(const seed of [17,31]){
  const run=enterPractice('simone',width,assisted,seed);
  const label=`simone/suitcase/${width}/assisted=${assisted}/seed=${seed}`;
  assert.ok(run.ownedPowers.includes('boulos'),label);
  assert.equal(core.equipHeroPower(run,'boulos'),true,label);
  let launched=false;
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);core.advanceRun(run,DT);
   if(run.heroShots.some(shot=>shot.powerId==='boulos'))launched=true;
  }
  assert.ok(launched,label+' fired suitcase');
  assert.equal(run.status,'won',label+' '+JSON.stringify(run.lastHit));
  assert.equal(run.lastBoss,'simone',label);
 }
});


test('Ana Elisa panels remain winnable against Xandao across widths and seeds',()=>{
 for(const width of [480,900])for(const assisted of [false,true])for(const seed of [17,31]){
  const run=enterPractice('xandao',width,assisted,seed),label=`xandao/panels/${width}/assisted=${assisted}/seed=${seed}`;
  assert.ok(run.ownedPowers.includes('ana-elisa'),label);assert.equal(core.equipHeroPower(run,'ana-elisa'),true,label);
  let launched=false;
  for(let frame=0;frame<120*100&&run.status==='running';frame++){
   pilotCounter(run);core.advanceRun(run,DT);
   if(run.heroShots.some(shot=>shot.powerId==='ana-elisa'))launched=true;
  }
  assert.ok(launched,label);assert.equal(run.status,'won',label+' '+JSON.stringify(run.lastHit));assert.equal(run.lastBoss,'xandao',label);
 }
});
