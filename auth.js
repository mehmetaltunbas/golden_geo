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
async function scores(){const {data,error}=await db.rpc('leaderboard',{p_period:$('period').value});if(error){msg(error.message);return;} $('scores').replaceChildren();for(const row of data){const tr=document.createElement('tr');for(const v of [row.player,row.score]){const td=document.createElement('td');td.textContent=v;tr.append(td);} $('scores').append(tr);}}
async function refresh(session){$('auth').hidden=!!session;$('account').hidden=!session;$('identity').textContent=session?'Giriş yapıldı: '+session.user.email:'';$('historyList').replaceChildren();if(session){const {data,error}=await db.from('games').select('region,total_score,completed_at').not('completed_at','is',null).order('completed_at',{ascending:false}).limit(20);if(error)msg(error.message);else for(const g of data){const el=document.createElement('p');el.textContent=`${g.region} • ${g.total_score} puan • ${new Date(g.completed_at).toLocaleString('tr-TR')}`;$('historyList').append(el);}}await scores();}
$('period').onchange=scores;
db.auth.onAuthStateChange((event,session)=>{setTimeout(async()=>{if(event==='PASSWORD_RECOVERY'){const password=prompt('Yeni şifren (en az 6 karakter)');if(password){const {error}=await db.auth.updateUser({password});msg(error?error.message:'Şifre güncellendi.');}}await refresh(session);},0);});
