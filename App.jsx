import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { Wallet, TrendingUp, LogOut, Plus, Minus, History, Target, ShieldCheck, Eye, EyeOff } from 'lucide-react';

const money = n => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:2}).format(Number(n||0));
const today = () => new Date().toISOString().slice(0,10);

export default function App(){
  const [session,setSession]=useState(null), [loading,setLoading]=useState(true);
  const [phone,setPhone]=useState(''), [otp,setOtp]=useState(''), [sent,setSent]=useState(false);
  const [profile,setProfile]=useState(null), [transactions,setTransactions]=useState([]), [goal,setGoal]=useState(null);
  const [pin,setPin]=useState(''), [pinReady,setPinReady]=useState(false), [pinGate,setPinGate]=useState(false), [pinMode,setPinMode]=useState('verify');
  const [amount,setAmount]=useState(''), [note,setNote]=useState(''), [goalAmount,setGoalAmount]=useState('');
  const [kind,setKind]=useState('deposit'), [tab,setTab]=useState('overview'), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  const [showBalance,setShowBalance]=useState(true);

  useEffect(()=>{
    if(!supabase){setLoading(false);return;}
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);});
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{if(session) loadData(); else {setProfile(null);setTransactions([]);setGoal(null);setPinGate(false);}},[session]);

  async function loadData(){
    setError('');
    const [{data:p,error:pe},{data:t,error:te},{data:g,error:ge},{data:pinStatus,error:pinErr}] = await Promise.all([
      supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle(),
      supabase.from('transactions').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('weekly_goals').select('*').eq('user_id',session.user.id).maybeSingle(),
      supabase.rpc('has_pin')
    ]);
    if(pe||te||ge){setError((pe||te||ge).message);return;}
    setProfile(p);setTransactions(t||[]);setGoal(g);
    const ready=!pinErr && pinStatus===true;
    setPinReady(ready);setPinMode(ready?'verify':'create');setPinGate(true);
  }
  const balance=useMemo(()=>transactions.reduce((s,t)=>s+(t.type==='deposit'?Number(t.amount):-Number(t.amount)),0),[transactions]);
  const thisWeek=useMemo(()=>{
    const now=new Date(); const day=(now.getDay()+6)%7; const start=new Date(now); start.setDate(now.getDate()-day); start.setHours(0,0,0,0);
    return transactions.filter(t=>new Date(t.created_at)>=start && t.type==='deposit').reduce((s,t)=>s+Number(t.amount),0);
  },[transactions]);
  const progress=goal?.target_amount?Math.min(100,thisWeek/Number(goal.target_amount)*100):0;

  async function sendOtp(e){e.preventDefault();setError('');setBusy(true);const {error}=await supabase.auth.signInWithOtp({phone:phone.trim()});setBusy(false);if(error)setError(error.message);else setSent(true);}
  async function verifyOtp(e){e.preventDefault();setError('');setBusy(true);const {error}=await supabase.auth.verifyOtp({phone:phone.trim(),token:otp.trim(),type:'sms'});setBusy(false);if(error)setError(error.message);}
  async function submitPin(e){
    e.preventDefault();setError('');if(!/^\d{6}$/.test(pin)){setError('Enter exactly 6 digits.');return;}
    setBusy(true);
    const {data,error}=await supabase.rpc(pinMode==='create'?'set_pin':'verify_pin',{p_pin:pin});
    setBusy(false);
    if(error){setError(error.message);return;}
    if(data===true){setPinGate(false);setPin('');}else{setError(pinMode==='create'?'PIN could not be saved.':'Incorrect PIN or too many attempts.');}
  }
  async function addTransaction(e){
    e.preventDefault();setError('');const n=Number(amount);
    if(!Number.isFinite(n)||n<=0){setError('Enter an amount greater than zero.');return;}
    if(kind==='withdrawal'&&n>balance){setError('Withdrawal cannot exceed your tracked balance.');return;}
    setBusy(true);
    const {error}=await supabase.from('transactions').insert({user_id:session.user.id,type:kind,amount:n,note:note.trim()||null});
    setBusy(false);if(error){setError(error.message);return;}
    setAmount('');setNote('');await loadData();
  }
  async function saveGoal(e){
    e.preventDefault();const n=Number(goalAmount);if(!Number.isFinite(n)||n<=0){setError('Enter a valid weekly target.');return;}
    setBusy(true);const payload={user_id:session.user.id,target_amount:n};
    const result=goal?await supabase.from('weekly_goals').update({target_amount:n}).eq('user_id',session.user.id):await supabase.from('weekly_goals').insert(payload);
    setBusy(false);if(result.error)setError(result.error.message);else{setGoal({...(goal||{}),...payload});setGoalAmount('');}
  }
  async function resetPin(){setPinMode('create');setPin('');setPinReady(false);setError('Choose a new PIN. Your phone OTP session is your account recovery check.');}
  async function logout(){await supabase.auth.signOut();setSent(false);setOtp('');setPhone('');}

  if(!supabase)return <main className="center"><section className="panel"><h1>SaveWise</h1><p>Add your Supabase project URL and publishable key to a <code>.env</code> file.</p><p>See README.md for setup instructions.</p></section></main>;
  if(loading)return <main className="center">Loading SaveWise…</main>;
  if(!session)return <main className="auth-wrap"><section className="auth-card"><div className="brand-mark"><Wallet/></div><h1>SaveWise</h1><p className="muted">Your savings, clearly tracked.</p>{error&&<p className="error">{error}</p>}
    {!sent?<form onSubmit={sendOtp}><label>Phone number</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+2348012345678" required/><button disabled={busy}>Send verification code</button></form>:
    <form onSubmit={verifyOtp}><label>SMS verification code</label><input value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter OTP" inputMode="numeric" required/><button disabled={busy}>Verify and sign in</button><button type="button" className="ghost" onClick={()=>{setSent(false);setOtp('');}}>Change phone number</button></form>}
    <small>Use your own phone number. SMS delivery must be enabled in Supabase.</small></section></main>;
  if(pinGate)return <main className="auth-wrap"><section className="auth-card"><div className="brand-mark"><ShieldCheck/></div><h1>{pinMode==='create'?'Create your PIN':'Welcome back'}</h1><p className="muted">{pinMode==='create'?'Set a private 6-digit PIN for this app.':'Enter your 6-digit PIN to continue.'}</p>{error&&<p className="error">{error}</p>}<form onSubmit={submitPin}><label>6-digit PIN</label><input type="password" inputMode="numeric" maxLength="6" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))} placeholder="••••••" required/><button disabled={busy}>{pinMode==='create'?'Save PIN':'Unlock SaveWise'}</button></form><button className="ghost" onClick={resetPin}>Forgot PIN? Verify by phone and reset</button><button className="ghost" onClick={logout}>Sign out</button></section></main>;

  return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark"><Wallet/></span><b>SaveWise</b></div><nav><button className={tab==='overview'?'active':''} onClick={()=>setTab('overview')}><TrendingUp/> Overview</button><button className={tab==='transactions'?'active':''} onClick={()=>setTab('transactions')}><History/> Transactions</button><button className={tab==='goal'?'active':''} onClick={()=>setTab('goal')}><Target/> Weekly target</button></nav><button className="logout" onClick={logout}><LogOut/> Sign out</button></aside>
  <main className="content"><header><div><p className="eyebrow">PERSONAL SAVINGS TRACKER</p><h2>Hello{profile?.display_name?', '+profile.display_name:''}</h2></div><span className="account">ID: {profile?.account_id||'Loading…'}</span></header>
  {error&&<p className="error banner">{error}</p>}
  {tab==='overview'&&<><section className="balance-card"><div className="balance-top"><span>Tracked balance</span><button className="icon-btn" onClick={()=>setShowBalance(!showBalance)}>{showBalance?<Eye/>:<EyeOff/>}</button></div><h1>{showBalance?money(balance):'••••••••'}</h1><p>This is a record of your entries, not money held by SaveWise.</p></section>
  <div className="stats"><article><span>Deposits this week</span><b>{money(thisWeek)}</b></article><article><span>Weekly target</span><b>{goal?money(goal.target_amount):'Not set'}</b></article></div>
  {goal&&<section className="panel"><div className="section-title"><h3>Weekly progress</h3><b>{Math.round(progress)}%</b></div><div className="progress"><i style={{width:progress+'%'}}/></div><p className="muted">{money(thisWeek)} of {money(goal.target_amount)} deposited this week</p></section>}
  <section className="panel"><h3>Record a transaction</h3><form className="transaction-form" onSubmit={addTransaction}><div className="switch"><button type="button" className={kind==='deposit'?'chosen':''} onClick={()=>setKind('deposit')}><Plus/> Deposit</button><button type="button" className={kind==='withdrawal'?'chosen':''} onClick={()=>setKind('withdrawal')}><Minus/> Withdrawal</button></div><label>Amount (₦)</label><input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 2000" required/><label>Note (optional)</label><input value={note} onChange={e=>setNote(e.target.value)} placeholder="What is this for?"/><button disabled={busy}>Save {kind}</button></form></section>
  <section className="panel"><h3>Recent activity</h3>{transactions.length===0?<p className="muted">No transactions yet. Record your first deposit above.</p>:transactions.slice(0,5).map(t=><Transaction key={t.id} t={t}/>)}</section></>}
  {tab==='transactions'&&<section className="panel"><h3>Transaction history</h3>{transactions.length===0?<p className="muted">No transactions yet.</p>:transactions.map(t=><Transaction key={t.id} t={t}/>)}</section>}
  {tab==='goal'&&<section className="panel goal-panel"><h3>Set your weekly target</h3><p className="muted">Your weekly progress counts deposits made from Monday to Sunday.</p><form onSubmit={saveGoal}><label>Weekly target (₦)</label><input type="number" min="1" step="0.01" value={goalAmount} onChange={e=>setGoalAmount(e.target.value)} placeholder={goal?String(goal.target_amount):'e.g. 5000'} required/><button disabled={busy}>Save weekly target</button></form>{goal&&<p className="success">Current target: {money(goal.target_amount)}</p>}</section>}
  <footer>SaveWise · Private savings tracking · <button className="text-btn" onClick={resetPin}>Change PIN</button></footer></main></div>;
}
function Transaction({t}){return <div className="transaction-row"><span className={'tx-icon '+t.type}>{t.type==='deposit'?<Plus/>:<Minus/>}</span><div className="tx-info"><b>{t.type==='deposit'?'Deposit':'Withdrawal'}</b><small>{t.note||'No note'} · {new Date(t.created_at).toLocaleString()}</small></div><strong className={t.type==='deposit'?'positive':'negative'}>{t.type==='deposit'?'+':'−'}{money(t.amount)}</strong></div>}