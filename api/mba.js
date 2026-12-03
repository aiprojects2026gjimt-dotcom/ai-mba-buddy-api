/* AI MBA Buddy – PDF popup and download gateway V10.4 */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const fail = (status, message, extra = {}) => {
    console.warn('MBA Gateway rejected:', status, message);
    return res.status(status).json({success:false,message,...extra});
  };
  if (!['GET','POST'].includes(req.method)) return fail(405,'Method not allowed');
  const {GOOGLE_SCRIPT_URL,MBA_API_SECRET,MBA_GATEWAY_SECRET} = process.env;
  if (!GOOGLE_SCRIPT_URL || !MBA_API_SECRET || !MBA_GATEWAY_SECRET) return fail(500,'API configuration incomplete');
  try {
    if (req.method === 'GET' && req.query?.preview !== undefined) {
      const token = req.query.preview;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return fail(400,'Invalid preview link');
      const file = '/api/mba?download=' + encodeURIComponent(token);
      const inline = file + '&amp;mode=inline';
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.setHeader('X-Content-Type-Options','nosniff');
      const nonce = require('crypto').randomBytes(18).toString('base64');
      res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"' https://cdnjs.cloudflare.com; worker-src blob: https://cdnjs.cloudflare.com; connect-src 'self' https://cdnjs.cloudflare.com; font-src data:; img-src data: blob:; frame-src 'self'; base-uri 'none'; frame-ancestors 'none'");
      return res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Noor – MBA Report</title><style>
      *{box-sizing:border-box}body{margin:0;font:15px system-ui,sans-serif;background:#f5f0f3;color:#25212a}main{text-align:center;padding:40px 16px}button,a.action{font:inherit;font-weight:600;border:1px solid #ddd;border-radius:8px;padding:10px 14px;cursor:pointer;background:white;color:#800d3d;text-decoration:none}button:disabled{opacity:.5;cursor:default}dialog{border:0;border-radius:14px;padding:0;width:min(960px,96vw);height:92vh;height:92dvh;max-height:96dvh;max-width:96vw;box-shadow:0 20px 80px #0005}dialog::backdrop{background:#161019b8}dialog[open]{display:flex;flex-direction:column}header{background:#800d3d;color:white;padding:14px;display:flex;align-items:center;justify-content:space-between;gap:12px}h1{font-size:18px;margin:0}small{display:block;margin-top:4px}header button{font-size:20px;padding:4px 12px}.tools,footer{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;padding:10px;background:white}.viewer{flex:1;min-height:0;overflow:auto;background:#e6e7eb;padding:12px;text-align:center}canvas{display:block;margin:0 auto 12px;background:white;box-shadow:0 2px 8px #0002}iframe{width:100%;height:100%;border:0;background:white}a.primary{background:#800d3d;color:white}#status{padding:8px}#pages{width:max-content;min-width:100%}[hidden]{display:none!important}@media(max-width:600px){dialog{width:96vw;height:96dvh}header{padding:10px}button,a.action{padding:8px 10px}}
      </style></head><body><main><h1>Noor – AI MBA Buddy</h1><p>Your personalized MBA report is ready.</p><button id="reopen">Open report</button> <a class="action primary" href="${file}" download>Download PDF</a></main><dialog id="popup" aria-labelledby="heading"><header><div><h1 id="heading">Your Personalized MBA Report</h1><small>Noor – AI MBA Buddy</small></div><button id="close" aria-label="Close preview">×</button></header><div class="tools"><button id="minus" disabled aria-label="Zoom out">−</button><span id="zoom">100%</span><button id="plus" disabled aria-label="Zoom in">+</button><button id="fit" disabled>Fit width</button></div><div class="viewer" id="viewer"><div id="status" role="status">Loading your report…</div><div id="pages"></div><iframe id="fallback" title="PDF preview" hidden></iframe></div><footer><button id="closeBottom">Close</button><a class="action" href="${inline}">Open PDF</a><a class="action primary" href="${file}" download>Download PDF</a></footer></dialog>
      <script nonce="${nonce}">
      const popup=document.getElementById('popup');
      function openReport(){if(!popup.open)popup.showModal();}
      document.getElementById('reopen').onclick=openReport;
      document.getElementById('close').onclick=()=>popup.close();
      document.getElementById('closeBottom').onclick=()=>popup.close();
      openReport();
      </script><script type="module" nonce="${nonce}">
      const viewer=document.getElementById('viewer'), pages=document.getElementById('pages'), status=document.getElementById('status');
      const minus=document.getElementById('minus'),plus=document.getElementById('plus'),fit=document.getElementById('fit');
      let pdf, zoom=1, busy=false;
      async function render(){if(busy||!pdf)return;busy=true;minus.disabled=plus.disabled=fit.disabled=true;try{pages.replaceChildren();for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const base=page.getViewport({scale:1});const scale=Math.max(0.1,(viewer.clientWidth-26)/base.width)*zoom;const viewport=page.getViewport({scale});const ratio=Math.min(window.devicePixelRatio||1,2);const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width*ratio);canvas.height=Math.ceil(viewport.height*ratio);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';pages.append(canvas);await page.render({canvasContext:canvas.getContext('2d'),viewport,transform:[ratio,0,0,ratio,0,0]}).promise;}document.getElementById('zoom').textContent=Math.round(zoom*100)+'%';status.hidden=true;}finally{busy=false;minus.disabled=zoom<=0.5;plus.disabled=zoom>=2.5;fit.disabled=false;}}
      function fallback(){status.hidden=false;status.textContent='Preview unavailable? Use Open PDF or Download PDF below.';pages.replaceChildren();const frame=document.getElementById('fallback');frame.src='${file}&mode=inline';frame.hidden=false;minus.disabled=plus.disabled=fit.disabled=true;}
      minus.onclick=()=>{zoom=Math.max(.5,zoom-.25);render().catch(fallback);};plus.onclick=()=>{zoom=Math.min(2.5,zoom+.25);render().catch(fallback);};fit.onclick=()=>{zoom=1;render().catch(fallback);};
      try{const lib=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';const response=await fetch('${file}&mode=inline',{cache:'no-store'});if(!response.ok)throw Error('Report unavailable');pdf=await lib.getDocument({data:new Uint8Array(await response.arrayBuffer()),isEvalSupported:false}).promise;await render();}catch(e){fallback();}
      </script></body></html>`);
    }
    if (req.method === 'GET' && req.query?.download !== undefined) {
      const token = req.query.download;
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) return fail(400,'Invalid download link');
      const upstream = new URL(GOOGLE_SCRIPT_URL);
      upstream.searchParams.set('download',token);
      upstream.searchParams.set('format','pdf-json');
      const response = await fetch(upstream,{redirect:'follow',headers:{Accept:'application/json'}});
      if (!response.ok) return fail(502,'PDF service unavailable');
      const data = await response.json();
      if (data.success !== true) return fail(410,'PDF unavailable or link expired');
      if (typeof data.base64 !== 'string' || data.base64.length > 5333336) return fail(502,'Invalid PDF content');
      const pdf = Buffer.from(data.base64,'base64');
      if (pdf.length > 4000000 || pdf.subarray(0,5).toString() !== '%PDF-') return fail(502,'Invalid PDF content');
      const name = String(data.fileName || 'MBA_Report.pdf').replace(/[^a-zA-Z0-9._-]/g,'_');
      res.setHeader('Content-Type','application/pdf');
      const disposition = req.query?.mode === 'inline' ? 'inline' : 'attachment';
      res.setHeader('Content-Disposition',disposition+'; filename="'+name+'"');
      res.setHeader('X-Content-Type-Options','nosniff');
      return res.status(200).send(pdf);
    }
    const options = {method:req.method,redirect:'follow',headers:{Accept:'application/json'}};
    let action;
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') {try {body=JSON.parse(body);} catch {return fail(400,'Invalid JSON request');}}
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400,'Invalid request body');
      action=body.action;
      if (!['test','assess'].includes(action)) return fail(400,'Invalid action');
      if (action === 'assess') {
        if (req.headers['x-mba-key'] !== MBA_GATEWAY_SECRET) return fail(401,'Unauthorized request');
        const clean = v => String(v ?? '').trim();
        const exam=clean(body.exam).toUpperCase();
        const required=['name','mobile','exam','class10','class12','graduation'];
        if (exam !== 'NO ENTRANCE EXAM') required.push('score');
        const missing=required.filter(k=>!clean(body[k]) || clean(body[k]).startsWith('$'));
        if (missing.length) return fail(400,'Missing student information',{missing});
        if (!/^\+?\d{10,15}$/.test(clean(body.mobile))) return fail(400,'Valid mobile number required');
        if (body.consent !== 'Granted') return fail(400,'Student consent is required');
        const reportType=clean(body.reportType || 'all').toLowerCase();
        if (!['ambitious','realistic','backup','all'].includes(reportType)) return fail(400,'Invalid report type');
        body={...body,reportType};
        for (const key of [...required,'score']) if (body[key]!=null) body[key]=clean(body[key]);
        if (exam==='NO ENTRANCE EXAM') body.score='Not applicable';
      }
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify({...body,apiKey:MBA_API_SECRET});
    }
    console.info('MBA Gateway request:',req.method,action || 'health');
    const response=await fetch(GOOGLE_SCRIPT_URL,options);
    console.info('MBA upstream HTTP status:',response.status);
    if (!response.ok) return fail(502,'Google Apps Script request failed');
    let data;
    try {data=await response.json();} catch {return fail(502,'Invalid Google Apps Script response');}
    if (!data || data.success !== true) return fail(data?.message==='Unauthorized request'?401:422,data?.message || 'Assessment failed');
    if (action!=='assess') return res.status(200).json({...data,data:{...data}});
    const reportlink=String(data.reportlink || data.pdfurl || data.pdf_url || '').trim();
    let url;
    try {url=new URL(reportlink);} catch {return fail(502,'Report URL missing or invalid');}
    // Accept only the configured Apps Script deployment and legacy Drive links.
    const upstream=new URL(GOOGLE_SCRIPT_URL);
    const privateDownload=url.hostname==='script.google.com' && upstream.hostname==='script.google.com' && url.pathname===upstream.pathname && /^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) && /^[a-f0-9]{64}$/i.test(url.searchParams.get('download') || '');
    const legacyDrive=url.hostname==='drive.google.com';
    if (url.protocol!=='https:' || url.username || url.password || url.port || !(privateDownload || legacyDrive)) return fail(502,'Unexpected report URL');
    if (!privateDownload) return fail(502,'Private download token required');
    const directLink='https://ai-mba-buddy-api.vercel.app/api/mba?download='+encodeURIComponent(url.searchParams.get('download'));
    const result={...data,pdfurl:directLink,pdf_url:directLink,reportlink:directLink};
    console.info('MBA Gateway assessment successful; report link accepted');
    return res.status(200).json({...result,data:{...result}});
  } catch(error) {
    console.error('MBA Gateway error:',error.name);
    return fail(502,'Unable to process assessment request');
  }
};
