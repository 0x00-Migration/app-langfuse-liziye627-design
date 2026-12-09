function pageShell(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
  :root{color-scheme:dark}body{margin:0;background:#0b0d12;color:#e7eaf0;font:14px/1.55 system-ui}main{max-width:920px;margin:40px auto;padding:0 20px}h1{font-size:24px;margin:0 0 8px}p{color:#9aa4b2;margin:0 0 24px}section{background:#141821;border:1px solid #262d3a;border-radius:14px;padding:20px;margin:16px 0}label{display:block;font-weight:600;margin:12px 0 6px}input,textarea{box-sizing:border-box;width:100%;background:#0b0d12;border:1px solid #303847;border-radius:8px;color:#e7eaf0;padding:10px;font:inherit}textarea{min-height:90px}button{cursor:pointer;background:#c7f36b;color:#101507;border:0;border-radius:8px;padding:10px 14px;font-weight:700;margin-top:14px}button.secondary{background:#242c39;color:#e7eaf0}pre{white-space:pre-wrap;overflow:auto;max-height:420px;background:#0b0d12;border-radius:8px;padding:12px;color:#b8c2d1}a{color:#c7f36b}.row{display:flex;gap:10px;flex-wrap:wrap}.status{min-height:24px;margin-top:12px;color:#c7f36b}small{color:#7f8998}
  </style></head><body><main><h1>${title}</h1><p>Langfuse on Dopame OS</p>${body}</main></body></html>`;
}

export function testPage() {
  return pageShell('Langfuse test trace', `<section>
    <p>Send a trace through the same public ingestion API used by the Langfuse SDK. Keys stay in this browser.</p>
    <div class="row"><button id="load-keys" class="secondary">Load demo project keys</button></div>
    <label for="public-key">Public key</label><input id="public-key" autocomplete="off" placeholder="pk-lf-...">
    <label for="secret-key">Secret key</label><input id="secret-key" type="password" autocomplete="off" placeholder="sk-lf-...">
    <label for="trace-name">Trace name</label><input id="trace-name" value="Dopame smoke trace">
    <label for="trace-input">Input</label><textarea id="trace-input">hello from Dopame</textarea>
    <label for="trace-output">Output</label><textarea id="trace-output">trace received</textarea>
    <button id="send">Send trace</button><div id="result" class="status" role="status" aria-live="polite"></div>
  </section><p><a href="/">Back to Langfuse</a> · <a href="/__status">Runtime status</a></p>
  <script>
  const $ = (id) => document.getElementById(id);
  try { const keys = JSON.parse(localStorage.getItem('dopame-langfuse-keys') || '{}'); if (keys.publicKey) $('public-key').value = keys.publicKey; if (keys.secretKey) $('secret-key').value = keys.secretKey; } catch {}
  $('load-keys').onclick = async () => { try { const r = await fetch('/__lf/keys'); if (!r.ok) throw new Error(await r.text()); const k = await r.json(); $('public-key').value = k.publicKey; $('secret-key').value = k.secretKey; } catch (e) { $('result').textContent = e.message; } };
  $('send').onclick = async () => {
    const publicKey = $('public-key').value.trim(); const secretKey = $('secret-key').value.trim();
    if (!publicKey || !secretKey) { $('result').textContent = 'Public and secret keys are required.'; return; }
    localStorage.setItem('dopame-langfuse-keys', JSON.stringify({publicKey, secretKey}));
    const credentials = btoa(String.fromCharCode(...new TextEncoder().encode(publicKey + ':' + secretKey)));
    const body = {batch:[{id:crypto.randomUUID(),timestamp:new Date().toISOString(),type:'trace-create',body:{id:'dopame-smoke-trace',name:$('trace-name').value,input:$('trace-input').value,output:$('trace-output').value,metadata:{source:'dopame-os'}}}]};
    $('result').textContent = 'Sending…';
    try { const r = await fetch('/api/public/ingestion',{method:'POST',headers:{'content-type':'application/json',authorization:'Basic '+credentials},body:JSON.stringify(body)}); const text = await r.text(); $('result').textContent = 'HTTP '+r.status+' · '+text; } catch (e) { $('result').textContent = e.message; }
  };
  </script>`);
}

export function statusPage() {
  return pageShell('Langfuse runtime status', `<section><div class="row"><button id="refresh">Refresh</button><a href="/__logs">Raw logs</a></div><h2>Startup phases</h2><pre id="phases">Loading…</pre><h2>Health</h2><pre id="health">Loading…</pre><h2>Demo account</h2><pre id="account">Loading…</pre><h2>Recent logs</h2><pre id="logs">Loading…</pre></section><p><a href="/">Back to Langfuse</a> · <a href="/__test">Test trace</a></p>
  <script>async function refresh(){for(const [id,url] of [['phases','/api/dopame/status'],['health','/api/dopame/health'],['account','/__lf/account'],['logs','/__logs']]){try{const r=await fetch(url,{cache:'no-store'});document.getElementById(id).textContent=await r.text()}catch(e){document.getElementById(id).textContent=e.message}}}document.getElementById('refresh').onclick=refresh;refresh();setInterval(refresh,3000);</script>`);
}

export function toolbarScript() {
  return `(() => {
    if (window.__dopameToolbar) return; window.__dopameToolbar = true;
    const root = document.createElement('div'); root.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2147483647;font:13px system-ui';
    const button = document.createElement('button'); button.textContent = 'Dopame'; button.style.cssText = 'border:0;border-radius:999px;padding:10px 14px;background:#c7f36b;color:#101507;font-weight:700;box-shadow:0 6px 24px #0006;cursor:pointer';
    const menu = document.createElement('div'); menu.style.cssText = 'display:none;position:absolute;right:0;bottom:46px;min-width:170px;background:#141821;border:1px solid #303847;border-radius:12px;padding:6px';
    for (const [label, href] of [['Test trace','/__test'],['Runtime status','/__status'],['Logs','/__logs'],['Langfuse','/']]) { const a=document.createElement('a'); a.textContent=label; a.href=href; a.style.cssText='display:block;padding:8px 10px;border-radius:8px;color:#e7eaf0;text-decoration:none'; a.onmouseenter=()=>a.style.background='#242c39'; a.onmouseleave=()=>a.style.background='transparent'; menu.appendChild(a); }
    button.onclick=()=>menu.style.display=menu.style.display==='none'?'block':'none'; root.append(button,menu); document.body.appendChild(root);
    import('acde:actions').then(({actions}) => {
      for (const name of ['get_status','get_project_keys','ingest_test_trace','list_traces','search_traces','create_prompt_version','create_dataset','create_dataset_item','score_trace']) {
        actions.handle(name, async (args) => {
          const response = await fetch('/__lf/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name,args:args||{}})});
          return await response.json();
        });
      }
      actions.handle('open_test_page', async () => { window.location.href = '/__test'; return {ok:true,output:{opened:true}}; });
    }).catch(() => {});
  })();`;
}
