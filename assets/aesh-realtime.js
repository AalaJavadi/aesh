/* Appwrite's message-based Realtime protocol: anonymous invalidation only.
 * Event payloads are never rendered; the UI re-fetches permission-filtered public rows.
 * If the socket is blocked, the caller's periodic HTTP refresh remains active. */
(function(root){'use strict';
 function watch(refresh){const cfg=root.AESH_APPWRITE_CONFIG;if(!cfg||typeof root.WebSocket!=='function')return ()=>{};const channels=['profiles','member_levels','works'].map(t=>'tablesdb.'+cfg.database+'.tables.'+t+'.rows');const id='public-'+Math.random().toString(36).slice(2,14);let socket,heartbeat,reconnect,debounce,attempt=0,stopped=false;
  const notify=()=>{clearTimeout(debounce);debounce=setTimeout(()=>{if(!stopped&&!document.hidden)refresh();},350);};
  const send=(ws,message)=>{if(ws.readyState===WebSocket.OPEN)try{ws.send(JSON.stringify(message));}catch{}};
  function disconnect(){clearInterval(heartbeat);clearTimeout(reconnect);if(socket){const ws=socket;socket=null;try{ws.close();}catch{}}}
  function connect(){if(stopped||document.hidden||socket)return;let ws;try{const u=new URL(cfg.endpoint);u.protocol='wss:';u.pathname=u.pathname.replace(/\/$/,'')+'/realtime';u.search='';u.searchParams.set('project',cfg.project);ws=new WebSocket(u.href);socket=ws;}catch{return;}
   ws.addEventListener('open',()=>{if(socket!==ws)return;clearInterval(heartbeat);heartbeat=setInterval(()=>send(ws,{type:'ping'}),20000);});
   ws.addEventListener('message',e=>{if(socket!==ws)return;let m;try{m=JSON.parse(e.data);}catch{return;}if(m.type==='connected'){attempt=0;send(ws,{type:'subscribe',data:[{subscriptionId:id,channels,queries:[]}]});notify();}else if(m.type==='event'&&((Array.isArray(m.data?.subscriptions)&&m.data.subscriptions.includes(id))||(Array.isArray(m.data?.channels)&&m.data.channels.some(c=>channels.includes(c)))))notify();else if(m.type==='error'){try{ws.close();}catch{}}});
   ws.addEventListener('close',()=>{if(socket!==ws)return;socket=null;clearInterval(heartbeat);if(!stopped&&!document.hidden){const ms=Math.min(60000,2000*Math.pow(2,attempt++));reconnect=setTimeout(connect,ms);}});
  }
  function visibility(){if(document.hidden)disconnect();else{notify();connect();}}document.addEventListener('visibilitychange',visibility);root.addEventListener('online',connect);connect();return()=>{stopped=true;clearTimeout(debounce);disconnect();document.removeEventListener('visibilitychange',visibility);root.removeEventListener('online',connect);};
 }
 root.AESHRealtime=Object.freeze({watch});
})(window);
