/* AI MBA Buddy – PDF preview and download gateway V10.3 */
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
      res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; frame-ancestors 'none'");
      return res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Noor – MBA Report</title><style>
      *{box-sizing:border-box}body{margin:0;font:15px system-ui,sans-serif;background:#eceef1;color:#222;display:flex;flex-direction:column;height:100vh;height:100dvh}header{background:#800d3d;color:white;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h1{font-size:18px;margin:0}small{display:block;margin-top:4px}a{color:#800d3d;background:white;padding:10px 14px;border-radius:6px;text-decoration:none;font-weight:600}iframe{width:100%;flex:1;min-height:0;border:0;background:white}footer{padding:10px;text-align:center;font-size:13px}footer a{padding:4px;background:transparent;text-decoration:underline}</style></head><body><header><div><h1>Noor – AI MBA Buddy</h1><small>Your personalized MBA report</small></div><a href="${file}" download>Download PDF</a></header><iframe title="MBA report preview" src="${inline}"></iframe><footer>Preview not visible? <a href="${inline}">Open PDF</a> or use Download PDF above.</footer></body></html>`);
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
    const directLink='https://ai-mba-buddy-api.vercel.app/api/mba?preview='+encodeURIComponent(url.searchParams.get('download'));
    const result={...data,pdfurl:directLink,pdf_url:directLink,reportlink:directLink};
    console.info('MBA Gateway assessment successful; report link accepted');
    return res.status(200).json({...result,data:{...result}});
  } catch(error) {
    console.error('MBA Gateway error:',error.name);
    return fail(502,'Unable to process assessment request');
  }
};
