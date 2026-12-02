const $ = id => document.getElementById(id);
const msg = s => $('message').textContent = s;
const redirect = location.origin + '/';
function action(id, fn) { $(id).onclick = async () => { try { const result = await fn(); if(result?.error) throw result.error; } catch(e) { msg(e.message); } }; }
action('login',()=>db.auth.signInWithPassword({email:$('email').value,password:$('password').value}));
action('register',async()=>{const r=await db.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:redirect}});if(!r.error)msg('E-posta doğrulama bağlantısını kontrol et.');return r;});
action('reset',async()=>{const r=await db.auth.resetPasswordForEmail($('email').value,{redirectTo:redirect});if(!r.error)msg('Şifre yenileme e-postasını kontrol et.');return r;});
action('logout',()=>db.auth.signOut());
$('play').onclick=()=>location.href='game.html';
$('guest').onclick=()=>location.href='game.html?guest=1';
async function scores(){const {data,error}=await db.rpc('geo_leaderboard',{p_period:$('period').value});if(error){msg(error.message);return;} $('scores').replaceChildren();for(const row of data){const tr=document.createElement('tr');for(const v of [row.player,row.score,row.games,row.average]){const td=document.createElement('td');td.textContent=v;tr.append(td);} $('scores').append(tr);}}
const palette=['#2563eb','#dc2626','#9333ea','#ea580c','#0891b2','#db2777','#4f46e5','#a16207','#475569','#0f766e'];
let refreshVersion=0;
function renderHistory(g){
 const card=document.createElement('article');card.style.cssText='border:1px solid #526071;border-radius:10px;padding:12px;margin:10px 0;text-align:left';
 const title=document.createElement('strong');title.textContent=`${g.guess_count} tahmin · ${g.players.length} katılımcı`;card.append(title);
 const info=document.createElement('p');info.textContent=`Senin sonucun: ${g.score} puan · ${g.km==null?'FAILED':Number(g.km).toFixed(2)+' km'} · ${new Date(g.completed_at).toLocaleString('tr-TR')}`;card.append(info);
 const players=document.createElement('div');players.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
 const sorted=[...g.players].sort((a,b)=>String(a.player).localeCompare(String(b.player)) || a.lat-b.lat || a.lng-b.lng);
 sorted.forEach((r,i)=>{const chip=document.createElement('span');chip.style.cssText=`background:${palette[i%palette.length]};color:white;border-radius:12px;padding:4px 9px;font-size:13px`;chip.textContent=r.player+(r.km==null?' · FAILED':'');players.append(chip);});card.append(players);
 const best=g.players.filter(r=>r.km!=null).sort((a,b)=>b.score-a.score||a.km-b.km)[0];if(best){const winner=document.createElement('p');winner.textContent=`En iyi tahmin: ${best.player} · ${best.score} puan`;card.append(winner);}
 const a=document.createElement('a');a.href='game.html?result='+encodeURIComponent(g.location_id);a.textContent='Haritada karşılaştır →';a.style.cssText='display:inline-block;margin-top:10px';card.append(a);$('historyList').append(card);
}
async function refresh(session){const version=++refreshVersion;$('auth').hidden=!!session;$('account').hidden=!session;$('identity').textContent=session?'Giriş yapıldı: '+session.user.email:'';$('historyList').replaceChildren();$('scores').replaceChildren();if(session){const {data,error}=await db.rpc('geo_comparison_history');if(version!==refreshVersion)return;if(error)msg(error.message);else {for(const g of data)renderHistory(g);if(!data.length)$('historyList').textContent='Henüz tamamlanmış oyun yok.';}await scores();}}
$('period').onchange=async()=>{const {data:{session}}=await db.auth.getSession();if(session)await scores();};
db.auth.onAuthStateChange((event,session)=>{setTimeout(async()=>{if(event==='PASSWORD_RECOVERY'){const password=prompt('Yeni şifren (en az 6 karakter)');if(password){const {error}=await db.auth.updateUser({password});msg(error?error.message:'Şifre güncellendi.');}}await refresh(session);},0);});
