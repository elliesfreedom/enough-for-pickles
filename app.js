import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
const $=id=>document.getElementById(id);
let sb=null,user=null,householdId=null,kind='expense',transactions=[],credits=[],memberRole='me';
const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(Number(n||0));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=(id,on=true)=>$(id).classList.toggle('hidden',!on);
const message=(id,s)=>$(id).textContent=s;
$('month-label').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(new Date());
function render(){
 const inc=transactions.filter(t=>t.kind==='income').reduce((s,t)=>s+ +t.amount,0);
 const exp=transactions.filter(t=>t.kind==='expense').reduce((s,t)=>s+ +t.amount,0);
 $('balance').textContent=money(inc-exp);$('income').textContent=money(inc);$('expense').textContent=money(exp);
 $('mine').textContent=money(transactions.filter(t=>t.kind==='income'&&t.person==='me').reduce((s,t)=>s+ +t.amount,0));
 $('partner').textContent=money(transactions.filter(t=>t.kind==='income'&&t.person==='partner').reduce((s,t)=>s+ +t.amount,0));
 $('transactions').innerHTML=transactions.length?transactions.map(t=>`<div class="entry"><div><strong>${esc(t.category)}</strong><small>${esc(t.note||'Без комментария')} · ${t.person==='partner'?'Партнёр':'Я'} · ${new Date(t.created_at).toLocaleDateString('ru-RU')}</small></div><div class="value ${t.kind==='income'?'positive':'negative'}">${t.kind==='income'?'+':'−'}${money(t.amount)}</div></div>`).join(''):'<p class="muted">Пока операций нет.</p>';
 $('credits-list').innerHTML=credits.length?credits.map(c=>`<div class="entry"><div><strong>${esc(c.name)}</strong><small>Остаток долга</small></div><div class="value">${money(c.balance)}</div></div>`).join(''):'<p class="muted">Кредитов пока нет.</p>';
}
async function loadData(){
 const {data:m,error}=await sb.from('household_members').select('household_id,role').eq('user_id',user.id).maybeSingle();
 if(error)throw error;
 if(!m){householdId=null;show('household');show('app-content',false);return}
 householdId=m.household_id;memberRole=m.role;show('household',false);show('app-content');
 const [t,c]=await Promise.all([sb.from('transactions').select('*').eq('household_id',householdId).order('created_at',{ascending:false}),sb.from('credits').select('*').eq('household_id',householdId).order('created_at',{ascending:false})]);
 if(t.error)throw t.error;if(c.error)throw c.error;transactions=t.data||[];credits=c.data||[];render();
}
async function refresh(){
 const {data:{session}}=await sb.auth.getSession();user=session?.user||null;
 show('auth',!user);show('logout',!!user);
 if(user){await loadData()}else{show('household',false);show('app-content',false)}
}
$('connect').onclick=async()=>{
 const url=$('sb-url').value.trim(),key=$('sb-key').value.trim();
 if(!url||!key)return message('setup-msg','Нужны оба значения — URL и публичный ключ.');
 try{localStorage.setItem('efp-url',url);localStorage.setItem('efp-key',key);sb=createClient(url,key);await refresh();show('setup',false)}
 catch(e){message('setup-msg','Ошибка подключения: '+e.message)}
};
const savedUrl=localStorage.getItem('efp-url'),savedKey=localStorage.getItem('efp-key');
if(savedUrl&&savedKey){$('sb-url').value=savedUrl;$('sb-key').value=savedKey;sb=createClient(savedUrl,savedKey);show('setup',false);refresh().catch(e=>{show('setup');message('setup-msg',e.message)})}
$('signup').onclick=async()=>{if(!sb)return message('auth-msg','Сначала подключите Supabase.');const {data,error}=await sb.auth.signUp({email:$('email').value.trim(),password:$('password').value});if(error)return message('auth-msg',error.message);message('auth-msg',data.session?'Аккаунт создан.':'Проверьте почту и подтвердите регистрацию, затем войдите.')};
$('signin').onclick=async()=>{if(!sb)return;const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)message('auth-msg',error.message);else await refresh()};
$('logout').onclick=async()=>{await sb.auth.signOut();user=null;householdId=null;await refresh()};
$('create-house').onclick=async()=>{
 if(!user)return;message('house-msg','Создаём…');
 const {data,error}=await sb.rpc('create_household',{house_name:$('house-name').value.trim()||'Наш семейный бюджет'});
 if(error)return message('house-msg','Ошибка: '+error.message);
 await loadData();message('house-msg','Готово! Код приглашения: '+data+' — отправь его мужу.');
 alert('Код для второго участника: '+data);
};
$('join-house').onclick=async()=>{
 const code=$('invite-code').value.trim().toUpperCase();if(!code)return message('house-msg','Введи код приглашения.');
 const {error}=await sb.rpc('join_household',{invite_code:code});if(error)return message('house-msg','Не получилось: '+error.message);
 await loadData();message('house-msg','Вы подключились к общему бюджету.');
};
document.querySelectorAll('.seg').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;document.querySelectorAll('.seg').forEach(x=>x.classList.toggle('active',x===b))});
$('add-transaction').onclick=async()=>{
 const amount=Number($('amount-input').value);if(!(amount>0))return message('tx-msg','Укажи сумму больше нуля.');if(!householdId)return message('tx-msg','Сначала создай или подключи общий бюджет.');
 const row={household_id:householdId,created_by:user.id,kind,amount,category:$('category').value,person:$('person').value,note:$('note').value.trim()};
 const {error}=await sb.from('transactions').insert(row);if(error)return message('tx-msg','Не удалось сохранить: '+error.message);
 $('amount-input').value='';$('note').value='';message('tx-msg','Сохранено.');await loadData();
};
$('add-credit').onclick=async()=>{
 const name=$('credit-name').value.trim(),balance=Number($('credit-amount').value);if(!name||balance<0)return alert('Укажи название и остаток долга.');if(!householdId)return;
 const {error}=await sb.from('credits').insert({household_id:householdId,created_by:user.id,name,balance});if(error)return alert('Ошибка: '+error.message);
 $('credit-name').value='';$('credit-amount').value='';await loadData();
};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
