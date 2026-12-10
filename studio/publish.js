const $=id=>document.getElementById(id);
const pattern=/^radio-(?:release-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.zip|metadata-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:-[0-9a-f]{12})?\.json)$/;
let selected=false,revision=0;
function sync(){const enabled=selected&&$('publicConsent').checked;$('uploadLink').setAttribute('aria-disabled',String(!enabled));$('uploadLink').tabIndex=enabled?0:-1}
$('uploadLink').addEventListener('click',e=>{if(!selected||!$('publicConsent').checked)e.preventDefault()});
$('publicConsent').addEventListener('change',sync);
$('submission').addEventListener('change',async e=>{
 const ticket=++revision,f=e.target.files[0];selected=false;$('publicConsent').checked=false;$('publicConsent').disabled=true;sync();
 for(const k of ['packageType','packageSize','packageHash'])$(k).textContent='—';$('uploadAdvice').textContent='';
 try{
  if(!f)throw Error('尚未选择文件。');
  if(!pattern.test(f.name))throw Error('文件名不符合工作台发布包规范。');
  const zip=f.name.endsWith('.zip');if(f.size<1||f.size>=100*1024*1024||(!zip&&f.size>=2*1024*1024))throw Error('文件超过提交大小限制。');
  $('packageType').textContent=zip?'新曲目 ZIP':'资料变更 JSON';$('packageSize').textContent=(f.size/1048576).toFixed(2)+' MiB';
  $('fileStatus').textContent='正在计算文件摘要…';
  const hash=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());if(ticket!==revision)return;
  $('packageHash').textContent=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  $('fileStatus').textContent='文件名及大小预检通过；完整内容尚待 GitHub 验收。';
  $('uploadAdvice').textContent=f.size>25*1024*1024?'此文件超过网页上传限制，请使用 Git 客户端提交。':'可使用 GitHub 网页上传，无需解压。';
  if(f.size<=25*1024*1024){selected=true;$('publicConsent').disabled=false;sync()}
 }catch(err){if(ticket===revision)$('fileStatus').textContent=err.message}
});
async function load(){try{
 const [v,d]=await Promise.all([fetch('../version.json',{cache:'no-store'}),fetch('../data/tracks.json',{cache:'no-store'})]);if(!v.ok||!d.ok)throw Error();
 const ver=await v.json(),doc=await d.json(),records=Object.entries(doc.studio_release_ledger||{});
 $('siteVersion').textContent=ver.version;$('trackCount').textContent=doc.tracks.length;$('ledgerCount').textContent=records.length;
 $('ledger').replaceChildren(...(records.length?records.map(([name,sha])=>{const li=document.createElement('li');li.textContent=name+' · '+sha.slice(0,12);return li}):[Object.assign(document.createElement('li'),{textContent:'暂无已应用提交记录'})]));
 }catch{$('ledger').textContent='目录暂不可用。'}}
sync();void load();