const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('cloud.html is a compatibility redirect to the web player',()=>{
 const html=fs.readFileSync('cloud.html','utf8');
 assert.match(html,/url=\.\//);
 assert.match(html,/href="\.\/"/);
 assert.doesNotMatch(html,/supabase|radio_playlists/);
});
