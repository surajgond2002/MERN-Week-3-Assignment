import React, { useState, useEffect, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import styles from './App.module.css';
const base = '/api';
const SessionContext = createContext(null);
const useSession = () => useContext(SessionContext);
async function api(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(base + path, { method, headers: { ...(body !== undefined && !(body instanceof FormData) ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:`Bearer ${token}`} : {}) }, ...(body !== undefined ? {body:body instanceof FormData ? body : JSON.stringify(body)} : {}) });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}
function ProductCard({ name, price, description }) {
  const [quantity, setQuantity] = useState(1);
  return <article className={styles.product}><span className={styles.kicker}>REACT PRACTICE · PROPS & STATE</span><h2>{name}</h2><p>{description}</p><strong>₹{price} per item</strong><div className={styles.actions}><button onClick={()=>setQuantity(q=>Math.max(1,q-1))} aria-label="Decrease quantity">−</button><span>{quantity}</span><button onClick={()=>setQuantity(q=>q+1)} aria-label="Increase quantity">+</button></div><p>Total: <b>₹{price*quantity}</b></p></article>;
}
function Home() {
  return <><section className={styles.hero}><span className={styles.kicker}>SKILL NEXIS · MERN WEEK 3</span><h1>Smart Task Manager</h1><p>Manage daily work, save notes, and learn React and REST APIs.</p></section><section className={styles.grid}><ProductCard name="Study Notebook" price={149} description="A sample product demonstrating reusable React components."/><ProductCard name="Desk Planner" price={249} description="Change quantity to see React state update instantly."/></section><section className={styles.panel}><h2>What this project demonstrates</h2><p>React Context, protected routes, Fetch API, Express, MongoDB, JWT and Multer image uploads.</p><p>Register or login to manage tasks, notes, images and your profile.</p></section></>;
}
function PracticeTodo(){
  const [items,setItems]=useState([]), [title,setTitle]=useState('');
  return <section className={styles.panel}><h1>Practice To-Do</h1><p>React-only add/delete exercise. Items reset on refresh.</p><form className={styles.inline} onSubmit={e=>{e.preventDefault(); if(title.trim()){setItems(a=>[...a,{id:crypto.randomUUID(),title:title.trim()}]);setTitle('');}}}><input aria-label="Task" placeholder="Enter a task" value={title} onChange={e=>setTitle(e.target.value)} required/><button>Add</button></form>{items.length===0 && <p>No tasks yet.</p>}{items.map(item=><div className={styles.item} key={item.id}><span>{item.title}</span><button className={styles.danger} onClick={()=>setItems(a=>a.filter(x=>x.id!==item.id))}>Delete</button></div>)}</section>;
}
function AuthPage() {
  const {session,setSession}=useSession();
  const [register,setRegister]=useState(false), [name,setName]=useState(''), [email,setEmail]=useState(''), [password,setPassword]=useState(''), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  if(session) return <Navigate to="/tasks" replace/>;
  async function submit(e){e.preventDefault();setError('');setBusy(true);try{setSession(await api('/auth/'+(register?'register':'login'),{method:'POST',body:{name,email,password}}));}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className={styles.panel}><h1>{register?'Create account':'Login'}</h1><form className={styles.form} onSubmit={submit}>{register&&<label>Name<input value={name} onChange={e=>setName(e.target.value)} required maxLength={80}/></label>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} autoComplete={register?'new-password':'current-password'}/></label>{error&&<p role="alert" className={styles.error}>{error}</p>}<button disabled={busy}>{busy?'Please wait…':register?'Register':'Login'}</button></form><button className={styles.secondary} onClick={()=>{setRegister(r=>!r);setError('');}}>{register?'Already have an account? Login':'New user? Register'}</button></section>;
}
function Manager({ kind }) {
  const {session}=useSession(); const token=session.token; const [filter,setFilter]=useState('all');
  const notes=kind==='notes', path='/'+kind;
  const [items,setItems]=useState([]), [title,setTitle]=useState(''), [content,setContent]=useState(''), [editing,setEditing]=useState(null), [error,setError]=useState(''), [busy,setBusy]=useState(false), [loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;api(path,{token}).then(data=>{if(active)setItems(data);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[path,token]);
  function reset(){setEditing(null);setTitle('');setContent('');}
  async function action(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
  function submit(e){e.preventDefault();action(async()=>{const item=await api(path+(editing?'/'+editing:''),{token,method:editing?'PUT':'POST',body:{title,...(notes?{content}:{})}});setItems(a=>editing?a.map(x=>x._id===editing?item:x):[item,...a]);reset();});}
  function remove(id){action(async()=>{await api(path+'/'+id,{token,method:'DELETE'});setItems(a=>a.filter(x=>x._id!==id));if(editing===id)reset();});}
  function toggle(item){action(async()=>{const updated=await api(path+'/'+item._id,{token,method:'PUT',body:{completed:!item.completed}});setItems(a=>a.map(x=>x._id===item._id?updated:x));});}
  const shown=notes||filter==='all'?items:items.filter(x=>filter==='completed'?x.completed:!x.completed);
  return <section className={styles.panel}><h1>{notes?'My Notes':'My Tasks'}</h1><p>Private records saved in MongoDB.</p>{!notes&&<div className={styles.actions}>{['all','pending','completed'].map(f=><button key={f} type="button" className={filter===f?undefined:styles.secondary} onClick={()=>setFilter(f)}>{f}</button>)}</div>}<form className={styles.form} onSubmit={submit}><label>Title<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={150}/></label>{notes&&<label>Content<textarea rows={4} maxLength={5000} value={content} onChange={e=>setContent(e.target.value)}/></label>}<div className={styles.actions}><button disabled={busy||loading}>{editing?'Save changes':notes?'Add note':'Add task'}</button>{editing&&<button type="button" className={styles.secondary} onClick={reset}>Cancel</button>}</div></form>{error&&<p className={styles.error} role="alert">{error}</p>}{loading?<p>Loading…</p>:shown.length===0?<p>No matching records.</p>:shown.map(item=><article className={styles.item} key={item._id}><div>{!notes&&<label className={styles.check}><input type="checkbox" checked={item.completed} disabled={busy} onChange={()=>toggle(item)}/> Done</label>}<strong className={item.completed?styles.done:''}>{item.title}</strong>{notes&&<p className={styles.note}>{item.content}</p>}</div><div className={styles.actions}><button disabled={busy} className={styles.secondary} onClick={()=>{setEditing(item._id);setTitle(item.title);setContent(item.content||'');}}>Edit</button><button disabled={busy} className={styles.danger} onClick={()=>remove(item._id)}>Delete</button></div></article>)}</section>;
}
function Protected({children}) { const {session}=useSession(); return session?children:<Navigate to="/login" replace/>; }
function PrivateImage({id,token}) {
  const [src,setSrc]=useState(''),[error,setError]=useState('');
  useEffect(()=>{let active=true,url;fetch(base+'/images/'+id,{headers:{Authorization:`Bearer ${token}`}}).then(r=>{if(!r.ok)throw new Error('Image unavailable');return r.blob();}).then(b=>{if(active){url=URL.createObjectURL(b);setSrc(url);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;if(url)URL.revokeObjectURL(url);};},[id,token]);
  return error?<p role="alert">{error}</p>:src?<img className={styles.image} src={src} alt="Uploaded task reference"/>:<p>Loading image…</p>;
}
function Gallery(){
  const {session}=useSession();const token=session.token;
  const [items,setItems]=useState([]),[file,setFile]=useState(null),[preview,setPreview]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;api('/images',{token}).then(x=>{if(active)setItems(x);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[token]);
  useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
  function choose(e){const f=e.target.files?.[0];setError('');setFile(null);if(f&&(!['image/png','image/jpeg'].includes(f.type)||f.size>2*1024*1024)){setError('Choose PNG or JPEG up to 2 MB');e.target.value='';return;}setFile(f||null);}
  async function upload(e){e.preventDefault();if(!file)return;const form=e.currentTarget;setBusy(true);setError('');try{const body=new FormData();body.append('image',file);const result=await api('/images',{token,method:'POST',body});setItems(a=>[result,...a]);setFile(null);form.reset();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function remove(id){setBusy(true);setError('');try{await api('/images/'+id,{token,method:'DELETE'});setItems(a=>a.filter(x=>x._id!==id));}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className={styles.panel}><h1>Image uploads</h1><p>Upload a private PNG or JPEG reference image (maximum 2 MB).</p><form className={styles.form} onSubmit={upload}><label>Choose image<input type="file" accept="image/png,image/jpeg" onChange={choose} required disabled={busy}/></label>{preview&&<img className={styles.image} src={preview} alt="Selected image preview"/>}<button disabled={busy||!file}>Upload image</button></form>{error&&<p role="alert" className={styles.error}>{error}</p>}<div className={styles.grid}>{items.map(item=><article className={styles.product} key={item._id}><PrivateImage id={item._id} token={token}/><button disabled={busy} className={styles.danger} onClick={()=>remove(item._id)}>Delete image</button></article>)}</div></section>;
}
function Profile(){
  const {session,setSession}=useSession();const [name,setName]=useState(session.user.name),[email,setEmail]=useState(session.user.email),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;api('/users/me',{token:session.token}).then(u=>{if(active){setName(u.name);setEmail(u.email);}}).catch(e=>{if(active)setMessage(e.message);});return()=>{active=false;};},[session.token]);
  async function save(e){e.preventDefault();setBusy(true);setMessage('');try{const user=await api('/users/me',{token:session.token,method:'PUT',body:{name,email,password}});setSession(s=>({...s,user}));setPassword('');setMessage('Profile updated.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  async function remove(){if(!password||!window.confirm('Delete your account and all tasks, notes and images?'))return;setBusy(true);try{await api('/users/me',{token:session.token,method:'DELETE',body:{password}});setSession(null);}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return <section className={styles.panel}><h1>My profile</h1><form className={styles.form} onSubmit={save}><label>Name<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Current password<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><div className={styles.actions}><button disabled={busy}>Save profile</button><button type="button" className={styles.danger} disabled={busy||!password} onClick={remove}>Delete account</button></div></form><p role="status">{message}</p></section>;
}
function App(){
  const [session,setSession]=useState(null);
  return <SessionContext.Provider value={{session,setSession}}><BrowserRouter><header className={styles.header}><strong>Task Manager</strong><nav><NavLink to="/" end>Home</NavLink><NavLink to="/tasks">Tasks</NavLink><NavLink to="/notes">Notes</NavLink><NavLink to="/images">Images</NavLink><NavLink to="/profile">Profile</NavLink>{session?<button onClick={()=>setSession(null)}>Logout</button>:<NavLink to="/login">Login</NavLink>}</nav></header><main className={styles.main}>{session&&<p className={styles.kicker}>Signed in as {session.user.name}</p>}<Routes><Route path="/" element={<Home/>}/><Route path="/login" element={<AuthPage/>}/><Route path="/tasks" element={<Protected><Manager key="tasks" kind="tasks"/></Protected>}/><Route path="/notes" element={<Protected><Manager key="notes" kind="notes"/></Protected>}/><Route path="/images" element={<Protected><Gallery/></Protected>}/><Route path="/profile" element={<Protected><Profile/></Protected>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></main><footer className={styles.footer}>Week 3 · Full Stack Integration · Surajkumar Gond</footer></BrowserRouter></SessionContext.Provider>;
}
createRoot(document.getElementById('root')).render(<App/>);
