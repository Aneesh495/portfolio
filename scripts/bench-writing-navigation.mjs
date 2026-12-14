import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout } from "node:timers/promises";
import { chromium } from "playwright";

const dist=join(process.cwd(),"dist/public");
const chrome=process.env.CHROMIUM;
const browser=await chromium.launch(chrome?{executablePath:chrome}:{});
const suffixTypes={html:"text/html",js:"text/javascript",css:"text/css",svg:"image/svg+xml",png:"image/png"};
const incident=[];
async function measure(enabled) {
  const requests=[];
  const server=createServer(async (req,res)=>{
    const path=new URL(req.url,"http://localhost").pathname;
    if(!/^\/[a-zA-Z0-9/_.-]*$/.test(path)||path.includes("..")){res.writeHead(404).end();return;}
    const reported=req.headers["sec-purpose"]??req.headers["purpose"]??"navigate";
    requests.push({path,reported});
    const file=path.endsWith("/")?path+"index.html":path;
    try {
      // Fixed delay models a moderate-latency HTML fetch. Subresources are unchanged.
      if(file.startsWith("/writing/")&&file.endsWith(".html")) await setTimeout(500);
      let content=await readFile(dist+file);
      if(!enabled&&file==="/writing-prefetch.js")content=Buffer.from("// control");
      res.writeHead(200,{"Content-Type":suffixTypes[file.split(".").pop()]??"application/octet-stream","Cache-Control":"public, max-age=20"}).end(content);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const url="http://127.0.0.1:"+server.address().port;
  const context=await browser.newContext();
  const page=await context.newPage();
  // Do not emulate network through routing: interception can suppress prerender and cache.
  try {
    await page.goto(url,{waitUntil:"load"});
    const notes=page.getByRole("link",{name:"Engineering notes",exact:true});
    await notes.waitFor();
    if(enabled){
      for(let i=0;i<30&&!requests.some(x=>x.path==="/writing/"&&x.reported.includes("prefetch"));i++) await setTimeout(100);
      assert.ok(!requests.some(x=>x.path.endsWith("demoscene.png")), "homepage warm-up fetched a project image");
    }
    await setTimeout(750);
    const startIndex=performance.now();
    await notes.click();
    await page.getByRole("heading",{name:"Engineering notes",exact:true}).waitFor();
    const indexMs=performance.now()-startIndex;
    const indexNav=await page.evaluate(()=>performance.getEntriesByType("navigation")[0].deliveryType);
    const target=page.locator(".essay-list a").first();
    if(enabled){
      for(let i=0;i<30&&new Set(requests.filter(x=>/^\/writing\/[^/]+\/$/.test(x.path)&&x.reported.includes("prefetch")).map(x=>x.path)).size<6;i++) await setTimeout(100);
      assert.ok(!requests.some(x=>x.path.endsWith("demoscene.png")), "prefetching essay HTML fetched an unread essay's image");
    }
    await target.hover();
    await setTimeout(850);
    const startEssay=performance.now();
    await target.click();
    await page.getByRole("heading",{name:"The work behind “saved”",exact:true}).waitFor();
    const essayMs=performance.now()-startEssay;
    const essayNav=await page.evaluate(()=>performance.getEntriesByType("navigation")[0].deliveryType);
    incident.push({enabled,indexMs:Math.round(indexMs),essayMs:Math.round(essayMs),indexDelivery:indexNav,essayDelivery:essayNav,speculative:requests.filter(x=>x.reported!=="navigate")});
  } finally {
    await context.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
}
try {
  await measure(false);
  await measure(true);
  console.log(JSON.stringify(incident,null,2));
  assert.ok(incident[1].speculative.some(x=>x.path==="/writing/" && x.reported.includes("prefetch")));
  assert.equal(new Set(incident[1].speculative.filter(x=>/^\/writing\/[^/]+\/$/.test(x.path)).map(x=>x.path)).size,6);
  assert.ok(incident[1].indexMs < incident[0].indexMs && incident[1].essayMs < incident[0].essayMs);
} finally {
  await browser.close();
}
