const $ = id => document.getElementById(id);
const msg = s => $('message').textContent = s;
const redirect = location.origin + '/';
function action(id, fn) { $(id).onclick = async () => { try { const result = await fn(); if(result?.error) throw result.error; } catch(e) { msg(e.message); } }; }
action('login',()=>db.auth.signInWithPassword({email:$('email').value,password:$('password').value}));
action('register',async()=>{const r=await db.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:redirect}});if(!r.error)msg('E-posta doğrulama bağlantısını kontrol et.');return r;});
action('reset',async()=>{const r=await db.auth.resetPasswordForEmail($('email').value,{redirectTo:redirect});if(!r.error)msg('Şifre yenileme e-postasını kontrol et.');return r;});
action('google',()=>db.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect}}));
action('logout',()=>db.auth.signOut());
$('play').onclick=()=>location.href='game.html';
$('guest').onclick=()=>location.href='game.html?guest=1';
async function scores(){const {data,error}=await db.rpc('geo_leaderboard',{p_period:$('period').value});if(error){msg(error.message);return;} $('scores').replaceChildren();for(const row of data){const tr=document.createElement('tr');for(const v of [row.player,row.score,row.games,row.average]){const td=document.createElement('td');td.textContent=v;tr.append(td);} $('scores').append(tr);}}
async function refresh(session){$('auth').hidden=!!session;$('account').hidden=!session;$('identity').textContent=session?'Giriş yapıldı: '+session.user.email:'';$('historyList').replaceChildren();$('scores').replaceChildren();if(session){const {data,error}=await db.rpc('geo_history');if(error)msg(error.message);else for(const g of data){const el=document.createElement('p');const a=document.createElement('a');a.href='game.html?result='+encodeURIComponent(g.location_id);a.textContent=`${g.region} · ${g.score} puan · ${g.km==null?'FAILED':g.km.toFixed(2)+' km'} · ${new Date(g.completed_at).toLocaleString('tr-TR')} · Karşılaştır`;el.append(a);$('historyList').append(el);}await scores();}}
$('period').onchange=async()=>{const {data:{session}}=await db.auth.getSession();if(session)await scores();};
db.auth.onAuthStateChange((event,session)=>{setTimeout(async()=>{if(event==='PASSWORD_RECOVERY'){const password=prompt('Yeni şifren (en az 6 karakter)');if(password){const {error}=await db.auth.updateUser({password});msg(error?error.message:'Şifre güncellendi.');}}await refresh(session);},0);});
