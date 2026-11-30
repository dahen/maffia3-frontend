import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Store } from '../../maffia3-backend/src/db.ts';
import { addUser } from '../../maffia3-backend/src/auth.ts';
import { demoState } from '../../maffia3-backend/src/demo.ts';
import { createGame, gameView, setPhase } from '../../maffia3-backend/src/game.ts';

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
