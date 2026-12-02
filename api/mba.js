/* AI MBA Buddy – API Gateway V10.1 */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, message, extra = {}) => {
    console.warn('MBA Gateway rejected:', status, message);
    return res.status(status).json({success:false,message,...extra});
  };
  if (!['GET','POST'].includes(req.method)) return fail(405,'Method not allowed');
  const {GOOGLE_SCRIPT_URL,MBA_API_SECRET,MBA_GATEWAY_SECRET} = process.env;
  if (!GOOGLE_SCRIPT_URL || !MBA_API_SECRET || !MBA_GATEWAY_SECRET) return fail(500,'API configuration incomplete');
  try {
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
    const privateDownload=url.hostname==='script.google.com' && upstream.hostname==='script.google.com' && url.pathname===upstream.pathname && /^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) && /^[a-f0-9]{32,128}$/i.test(url.searchParams.get('download') || '');
    const legacyDrive=url.hostname==='drive.google.com';
    if (url.protocol!=='https:' || url.username || url.password || url.port || !(privateDownload || legacyDrive)) return fail(502,'Unexpected report URL');
    const result={...data,pdfurl:reportlink,pdf_url:reportlink,reportlink};
    console.info('MBA Gateway assessment successful; report link accepted');
    return res.status(200).json({...result,data:{...result}});
  } catch(error) {
    console.error('MBA Gateway error:',error.name);
    return fail(502,'Unable to process assessment request');
  }
};
