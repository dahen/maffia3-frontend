import { useEffect, useRef, useState } from 'react';
import { request, type GameView } from '../api.ts';
import { PlayerApp } from './PlayerApp.tsx';
import { Icon } from './Icons.tsx';
import type { Command } from './GmTable.tsx';

export function PlayerPreviewDrawer({gmView,roleId,connection,onRole,onClose,onRefresh}:{gmView:GameView;roleId:string;connection:string;onRole:(id:string)=>void;onClose:()=>void;onRefresh:()=>Promise<void>}) {
  const [view,setView]=useState<GameView|null>(null);
  const [writable,setWritable]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const saving=useRef(false);
  const sequence=useRef(0);
  const base=`/games/${gmView.game.id}/preview/${roleId}`;
  const past=gmView.viewedRound!==gmView.game.round;
  const role=gmView.roles.find(r=>r.id===roleId)!;
  async function refresh(){
    const ticket=++sequence.current;
    const data=await request<GameView>(base);
    if(ticket===sequence.current)setView(data);
  }
  useEffect(()=>{
    void refresh().catch(e=>setError(e.message));
    return()=>{++sequence.current;};
  },[base,gmView.revision]);
  const command:Command=async(path,body,method='POST')=>{
    if(!view||!writable||past||gmView.game.mode!=='test'||saving.current)throw new Error('Skrivläge är inte tillgängligt.');
    saving.current=true;setBusy(true);setError('');
    try{
      const suffix=path.replace(`/roles/${roleId}`,'');
      await request(`${base}${suffix}`,method,{...(body as object),write:true,revision:view.revision});
      await refresh();await onRefresh();
    }catch(e){setError(e instanceof Error?e.message:'Kunde inte spara.');throw e;}
    finally{saving.current=false;setBusy(false);}
  };
  return <aside className="drawer player-preview-drawer" aria-label="Se som spelare">
    <div className="drawer-heading"><h2>Se som spelare</h2><button className="icon-button" aria-label="Stäng spelarvy" onClick={onClose}><Icon name="close"/></button></div>
    <div className="preview-controls"><label>Spelare<select value={roleId} onChange={e=>onRole(e.target.value)}>{gmView.roles.map(r=><option key={r.id} value={r.id}>{r.player}{!r.alive?' (död)':''}</option>)}</select></label>
      <strong role="status">{writable?'Skrivläge · skickar som spelaren':'Skrivskyddad spelarvy'}</strong>
      {gmView.game.mode==='test'&&!past&&<label className="preview-write"><input type="checkbox" checked={writable} disabled={busy} onChange={e=>setWritable(e.target.checked)}/>Aktivera skrivläge</label>}
      {past&&<p>Panelen visar spelarens aktuella dygn. Skrivläge är avstängt när GM läser historik.</p>}
    </div>
    <div className="preview-scroll"><PlayerApp user={{id:role.userId,name:role.player,admin:false}} waiting view={view} connection={connection} error={error} busy={busy} command={command} onRefresh={async()=>{await refresh();await onRefresh();}} onError={setError} onLogout={async()=>{}} preview={{base,writable:writable&&!past,revision:view?.revision??0}}/></div>
  </aside>;
}
