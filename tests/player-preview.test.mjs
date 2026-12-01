import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Store } from '../../maffia3-backend/src/db.ts';
import { addUser } from '../../maffia3-backend/src/auth.ts';
import { demoState } from '../../maffia3-backend/src/demo.ts';
import { createGame, gameView, setPhase, setPublicRoleNames, submitAction } from '../../maffia3-backend/src/game.ts';

test('spelarvyn visar skrivkontroller endast i aktivt skrivläge och behåller vanlig mobilvy',async()=>{
  const vite=await createServer({server:{middlewareMode:true}});const store=new Store(':memory:');
  try{
    const { PlayerApp }=await vite.ssrLoadModule('/src/components/PlayerApp.tsx');
    const { PlayerPreviewDrawer }=await vite.ssrLoadModule('/src/components/PlayerPreviewDrawer.tsx');
    const gm=addUser(store,'GM','2468',true);const state=demoState(store,8);const role=state.roles[2];
    const id=createGame(store,gm,'Paneltest','test',state);setPhase(store,id,gm,1);
    const user={id:role.userId,name:role.player,admin:false};const view=gameView(store,id,user);
    const props={user,view,waiting:false,connection:'Live',error:'',busy:false,command:async()=>{},onRefresh:async()=>{},onError:()=>{},onLogout:async()=>{}};
    const render=preview=>renderToStaticMarkup(createElement(PlayerApp,{...props,preview}));
    const read=render({base:'/preview',revision:view.revision,writable:false});
    assert.ok(read.includes(role.name));assert.ok(read.includes('Min roll &amp; val'));assert.ok(!read.includes('<form'));assert.ok(!read.includes('Logga ut'));assert.ok(!read.includes('href="/camera"'));
    const write=render({base:'/preview',revision:view.revision,writable:true});assert.ok(write.includes('Spara nattval'));assert.ok(write.includes('player-compose'));
    const mobile=render(undefined);assert.ok(mobile.includes('Spara nattval'));assert.ok(mobile.includes('Logga ut'));assert.ok(mobile.includes('href="/camera"'));
    const gmView=gameView(store,id,gm);const panelProps={gmView,roleId:role.id,connection:'Live',onRole:()=>{},onClose:()=>{},onRefresh:async()=>{}};
    const panel=renderToStaticMarkup(createElement(PlayerPreviewDrawer,panelProps));assert.ok(panel.includes('Skrivskyddad spelarvy'));assert.ok(panel.includes('Aktivera skrivläge'));assert.ok(!panel.includes('checked=""'));
    const live=renderToStaticMarkup(createElement(PlayerPreviewDrawer,{...panelProps,gmView:{...gmView,game:{...gmView.game,mode:'live'}}}));assert.ok(!live.includes('Aktivera skrivläge'));
    const past=renderToStaticMarkup(createElement(PlayerPreviewDrawer,{...panelProps,gmView:{...gmView,viewedRound:0}}));assert.ok(!past.includes('Aktivera skrivläge'));
  }finally{store.close();await vite.close();}
});

test('offentliga rollnamn visas först i val, kvittens, foto och spelarlista och kan döljas igen',async()=>{
  const vite=await createServer({server:{middlewareMode:true}});const store=new Store(':memory:');
  try{
    const { PlayerApp }=await vite.ssrLoadModule('/src/components/PlayerApp.tsx');
    const { ActionInput }=await vite.ssrLoadModule('/src/components/GmTable.tsx');
    const { playerLabel,orderedTargets }=await vite.ssrLoadModule('/src/playerNames.ts');
    const gm=addUser(store,'GM','2468',true);const state=demoState(store,8);const role=state.roles[2],target=state.roles[0];
    const id=createGame(store,gm,'Djungel','test',state);setPhase(store,id,gm,1);
    const user={id:role.userId,name:role.player,admin:false};
    submitAction(store,id,user,role.id,role.powers[0].id,'',target.id);
    const props={user,waiting:false,connection:'Live',error:'',busy:false,command:async()=>{},onRefresh:async()=>{},onError:()=>{},onLogout:async()=>{}};
    const render=preview=>renderToStaticMarkup(createElement(PlayerApp,{...props,view:gameView(store,id,user),preview}));
    const hidden=render();assert.ok(hidden.includes('>Alex</option>'));assert.ok(!hidden.includes('Lejonet'));
    setPublicRoleNames(store,id,gm,true);const publicView=gameView(store,id,user);
    const visible=render();assert.ok(visible.includes('>Lejonet (Alex)</option>'));assert.ok(visible.includes('Inskickat: <strong>Lejonet (Alex)</strong>'));assert.ok(visible.includes('<strong>Lejonet (Alex)</strong>'));assert.ok(visible.includes('<figcaption>Lejonet (Alex)</figcaption>'));
    const preview=render({base:'/preview',revision:publicView.revision,writable:false});assert.ok(preview.includes('Inskickat: <strong>Lejonet (Alex)</strong>'));assert.ok(!preview.includes('<form'));
    const gmChoice=renderToStaticMarkup(createElement(ActionInput,{role:publicView.roles[0],power:publicView.roles[0].powers[0],view:publicView,command:async()=>{}}));assert.ok(gmChoice.includes('>Lejonet (Alex)</option>'));
    const labels=orderedTargets(publicView).map(playerLabel);assert.deepEqual(labels,[...labels].sort((a,b)=>a.localeCompare(b,'sv')));
    setPublicRoleNames(store,id,gm,false);const restored=render();assert.ok(restored.includes('Inskickat: <strong>Alex</strong>'));assert.ok(!restored.includes('Lejonet'));
    assert.equal(gameView(store,id,user).roles[0].powers[0].action.targetId,target.id);
  }finally{store.close();await vite.close();}
});
