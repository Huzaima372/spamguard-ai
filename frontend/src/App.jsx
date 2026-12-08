import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowRight, BarChart3, Brain, CheckCircle2, ChevronRight, Clock3,
  Code2, Copy, Github, Info, Mail, Menu, MessageCircle, Play, RefreshCw,
  ShieldCheck, Sparkles, Target, Trash2, X, Zap, BookOpen, Send, AlertTriangle
} from 'lucide-react'
import { getHealth, getModelInfo, predictEmail, errorMessage } from './api'

const GITHUB = import.meta.env.VITE_GITHUB_URL || 'https://github.com/Huzaima372/Email_Spam_Classification'

const examples = {
  spam: `Subject: Special Offer Just For You!

Hi,

Congratulations! You have been selected for a limited time offer.
Get your 50% discount on our premium product.
Click the link below to claim your reward now!!!

http://freereward-now.com/claim

Hurry up, this offer will expire soon.

Best Regards,
Claim Team`,
  ham: `Subject: Meeting schedule for tomorrow

Hi team,

Please find the attached report before our meeting tomorrow.
Let's review the project progress and discuss the next steps.

Best regards,
Project Team`,
}

function App() {
  const [health, setHealth] = useState(null)
  useEffect(() => {
    let cancelled = false
    let timer
    const check = async (attempt = 0) => {
      try {
        const h = await getHealth()
        if (cancelled) return
        setHealth(h)
        if (!h.model_loaded && h.training && attempt < 30) timer = setTimeout(() => check(attempt + 1), 4000)
      } catch {
        if (cancelled) return
        setHealth({ status: 'offline' })
        if (attempt < 6) timer = setTimeout(() => check(attempt + 1), 10000)
      }
    }
    check()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [])

  return (
    <div className="min-h-screen bg-[#f8faff] text-slate-900">
      <Header health={health} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/predict" element={<Predict />} />
        <Route path="/history" element={<History />} />
        <Route path="/about" element={<About />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/model" element={<Model />} />
        <Route path="/contact" element={<Contact />} />
      </Routes>
      <Footer />
    </div>
  )
}

function Header({ health }) {
  const [mobile, setMobile] = useState(false)
  const nav = [
    ['Home', '/'],
    ['Predict', '/predict'],
    ['About', '/about'],
    ['How It Works', '/how-it-works'],
    ['Model', '/model'],
    ['Contact', '/contact'],
  ]

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 lg:px-10">
        <Link to="/" className="flex items-center gap-3">
          <Logo />
          <div>
            <div className="text-[23px] font-extrabold tracking-tight">SpamGuard <span className="gradient-text">AI</span></div>
            <div className="text-xs text-slate-500">Email Spam Classification System</div>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex">
          {nav.map(([label, href]) => (
            <NavLink key={href} to={href} className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>{label}</NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 sm:flex">
          <StatusBadge health={health} />
          <a href={GITHUB} target="_blank" rel="noreferrer" className="btn-secondary">
            <Github size={17} /> GitHub
          </a>
          <Link to="/predict" className="btn-primary">Try Prediction <ArrowRight size={17}/></Link>
        </div>

        <button className="rounded-xl border p-2 lg:hidden" aria-label={mobile ? 'Close menu' : 'Open menu'} aria-expanded={mobile} onClick={() => setMobile(!mobile)}>
          {mobile ? <X /> : <Menu />}
        </button>
      </div>
      {mobile && (
        <div className="border-t bg-white px-5 py-4 lg:hidden">
          {nav.map(([label, href]) => (
            <NavLink key={href} onClick={() => setMobile(false)} to={href} className="block rounded-lg px-3 py-3 font-semibold">{label}</NavLink>
          ))}
          <Link onClick={() => setMobile(false)} to="/predict" className="btn-primary mt-3 w-full justify-center">Try Prediction</Link>
        </div>
      )}
    </header>
  )
}

function StatusBadge({ health }) {
  let cls = 'status-badge status-wait', text = 'Connecting…'
  if (health?.model_loaded) { cls = 'status-badge status-ok'; text = 'API online' }
  else if (health?.training) { text = 'Training model…' }
  else if (health?.status === 'offline') { cls = 'status-badge status-err'; text = 'API offline' }
  else if (health) { cls = 'status-badge status-err'; text = 'Model missing' }
  return <span className={cls} title={health?.error || text}><span className="status-dot" />{text}</span>
}

function Logo() {
  return <div className="logo-box"><Mail size={27} strokeWidth={2.5}/><ShieldCheck size={16} className="absolute -bottom-1 -right-1 rounded-full bg-white"/></div>
}

function Home() {
  return (
    <main>
      <section className="mx-auto grid max-w-[1440px] items-center gap-10 px-6 py-16 lg:grid-cols-2 lg:px-12 lg:py-20">
        <div>
          <div className="pill"><Sparkles size={15}/> AI Powered • NLP Based • Accurate</div>
          <h1 className="mt-6 text-5xl font-extrabold leading-[1.08] tracking-tight md:text-6xl">
            AI Email Spam<br/><span className="gradient-text">Classification</span> System
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Detect spam emails with the power of Machine Learning and NLP.
            Built using TF-IDF, Logistic Regression and designed as a full-stack web application.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/predict" className="btn-primary px-7 py-3.5">Try It Now <ArrowRight size={18}/></Link>
            <Link to="/how-it-works" className="btn-secondary px-7 py-3.5">Learn More <Info size={18}/></Link>
          </div>
        </div>
        <HeroIllustration/>
      </section>

      <StatsStrip/>
      <HowStrip/>
    </main>
  )
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto flex h-[380px] w-full max-w-[560px] items-center justify-center overflow-hidden rounded-[36px] bg-gradient-to-br from-indigo-50 via-white to-blue-50">
      <div className="absolute h-64 w-64 rounded-full bg-indigo-200/40 blur-3xl"/>
      <div className="email-art">
        <div className="paper"><div className="spam-label">SPAM</div><div className="line w-40"/><div className="line w-32"/><div className="line w-24"/></div>
      </div>
      <div className="shield-art"><ShieldCheck size={43}/></div>
      <div className="warning-art"><AlertTriangle size={27}/></div>
    </div>
  )
}

function StatsStrip() {
  const items = [
    [Activity, '96.7%', 'Model Accuracy', 'On Test Dataset'],
    [ShieldCheck, '2 Classes', 'Spam / Ham', 'Binary Classification'],
    [BarChart3, 'TF-IDF', 'Feature Extraction', 'Text Vectorization'],
    [Brain, 'Logistic Regression', 'ML Algorithm', 'Fast & Lightweight'],
    [Zap, 'FastAPI + React', 'Full Stack', 'Production-style App'],
  ]
  return <section className="mx-auto grid max-w-[1440px] gap-4 px-6 pb-10 md:grid-cols-2 lg:grid-cols-5 lg:px-12">
    {items.map(([Icon, a,b,c]) => <div className="stat-card" key={a}><div className="icon-soft"><Icon size={24}/></div><div><div className="text-xl font-extrabold">{a}</div><div className="font-semibold">{b}</div><div className="text-xs text-slate-500">{c}</div></div></div>)}
  </section>
}

function HowStrip() {
  const steps = [
    [Mail, '1. Input Email', 'Paste your email content into the text area.'],
    [BookOpen, '2. Preprocess Text', 'The fitted TF-IDF vectorizer transforms text into features.'],
    [Brain, '3. ML Prediction', 'Features are passed into the Logistic Regression model.'],
    [CheckCircle2, '4. Get Result', 'The system returns Spam or Ham with probability.'],
  ]
  return <section className="mx-6 mb-20 rounded-3xl bg-[#f0f6ff] px-6 py-10 lg:mx-auto lg:max-w-[1320px]">
    <h2 className="text-center text-3xl font-extrabold">How It Works</h2>
    <div className="mt-9 grid gap-8 lg:grid-cols-4">
      {steps.map(([I,t,d]) => <div key={t} className="text-center"><div className="mx-auto icon-circle"><I/></div><h3 className="mt-4 font-bold">{t}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{d}</p></div>)}
    </div>
  </section>
}

function Predict() {
  const [email, setEmail] = useState(examples.spam)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const analyze = async () => {
    if (!email.trim()) return setError('Please enter an email message.')
    setLoading(true); setError(''); setResult(null)
    try {
      const data = await predictEmail(email)
      setResult(data)
      const item = { ...data, email, timestamp: new Date().toISOString() }
      try { localStorage.setItem('spamguard_history', JSON.stringify([item, ...readHistory()].slice(0, 50))) } catch { /* storage full or blocked */ }
    } catch (e) {
      setError(errorMessage(e))
    } finally { setLoading(false) }
  }

  return <main className="mx-auto grid max-w-[1440px] gap-6 px-5 py-8 lg:grid-cols-[260px_1fr_420px] lg:px-10">
    <aside className="hidden lg:block">
      <Sidebar/>
    </aside>
    <section className="card">
      <div className="flex items-start justify-between"><div><h2 className="section-title"><Mail size={22}/> Enter Email Text</h2><p className="muted">Paste the email content below to classify it.</p></div><button className="btn-secondary" onClick={() => {setEmail('');setResult(null)}}><Trash2 size={16}/> Clear</button></div>
      <textarea value={email} onChange={e=>setEmail(e.target.value)} className="email-input mt-6" placeholder="Paste an email here..."/>
      <div className="flex justify-end gap-5 py-3 text-xs text-slate-500">Words: {wordCount(email)} <span>Characters: {email.length}</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button className="btn-primary justify-center py-3.5" onClick={analyze} disabled={loading}>{loading ? <><RefreshCw className="animate-spin"/> Analyzing...</> : <><Send size={17}/> Predict Email</>}</button>
        <button className="btn-secondary justify-center py-3.5" onClick={() => {setEmail('');setResult(null)}}><Trash2 size={17}/> Clear Text</button>
      </div>
      {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <div className="info-box mt-6"><Info size={20}/><div><b>Supported Input</b><p>You can paste email subject and body. The trained pipeline classifies it as Spam or Ham.</p></div></div>
      <div className="mt-6"><h3 className="font-bold">Example Emails</h3><p className="muted">Click an example below to try it.</p><div className="mt-4 grid gap-4 sm:grid-cols-2">
        <button className="example spam-example" onClick={()=>setEmail(examples.spam)}><b>Spam Example</b><p>Win a $1000 gift card now! Click here to claim...</p><span>Spam</span></button>
        <button className="example ham-example" onClick={()=>setEmail(examples.ham)}><b>Ham Example</b><p>Hi team, Please find the attached report...</p><span>Ham</span></button>
      </div></div>
    </section>
    <ResultPanel result={result}/>
  </main>
}

function ResultPanel({result}) {
  if (!result) return <div className="card flex min-h-[520px] flex-col items-center justify-center text-center"><div className="icon-circle large"><Target/></div><h2 className="mt-5 text-2xl font-extrabold">Prediction Result</h2><p className="mt-2 max-w-xs text-slate-500">Your result will appear here after you analyze an email.</p><Link to="/model" className="btn-secondary mt-6">View Model</Link></div>
  const spam = result.label === 'SPAM'
  return <div className="card">
    <h2 className="section-title"><Activity size={22}/> Prediction Result</h2>
    <div className={`result-box ${spam ? 'result-spam' : 'result-ham'}`}>
      <div className="result-icon">{spam ? <AlertTriangle/> : <CheckCircle2/>}</div>
      <div className="mt-3 text-4xl font-extrabold">{result.label}</div>
      <div className="mt-2 font-semibold">{spam ? 'This email is classified as Spam' : 'This email appears to be legitimate'}</div>
    </div>
    <div className="mt-5 card-inner"><div className="flex items-center justify-between"><b>Confidence Score</b><span className="text-2xl font-extrabold">{pct(result.confidence)}</span></div><div className={`progress mt-3 ${spam ? '' : 'progress-ham'}`}><div style={{width:`${result.confidence*100}%`}}/></div><p className="mt-2 text-center text-xs text-slate-500">Based on model probability</p></div>
    <div className="mt-4 card-inner"><h3 className="font-bold">Prediction Details</h3><Detail label="Model Used" value="Logistic Regression"/><Detail label="Vectorizer" value="TF-IDF"/><Detail label="Classes" value="2 (Spam / Ham)"/><Detail label="Processing Time" value={`${result.processing_time_ms} ms`}/></div>
    <div className="mt-4 card-inner"><h3 className="font-bold">Probability Distribution</h3><div className="mt-4 grid grid-cols-2 gap-3"><Prob label="Spam" value={result.spam_probability} danger/><Prob label="Ham" value={result.ham_probability}/></div></div>
  </div>
}

function Detail({label,value}) { return <div className="flex justify-between border-b border-slate-100 py-3 text-sm last:border-0"><span className="text-slate-500">{label}</span><b>{value}</b></div> }
function Prob({label,value,danger}) { return <div className={`rounded-xl p-4 ${danger ? 'bg-red-50' : 'bg-emerald-50'}`}><div className="text-sm text-slate-500">{label}</div><div className={`mt-1 text-xl font-extrabold ${danger?'text-red-600':'text-emerald-600'}`}>{pct(value)}</div></div> }
function readHistory() { try { const v = JSON.parse(localStorage.getItem('spamguard_history') || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
function pct(n) { return `${(Number(n)*100).toFixed(2)}%` }
function wordCount(s) { return s.trim() ? s.trim().split(/\s+/).length : 0 }

function Sidebar() {
  const links = [['New Prediction','/predict',Send],['Prediction History','/history',Clock3],['Model Info','/model',Brain],['How It Works','/how-it-works',BookOpen],['About Project','/about',Info]]
  return <div className="space-y-2">{links.map(([label,href,I])=><NavLink key={href} to={href} className={({isActive})=>`side-link ${isActive?'selected':''}`}><I size={19}/>{label}</NavLink>)}<div className="mt-8 side-promo"><ShieldCheck/><b>Keep Your Inbox Safe</b><p>Use your trained ML model to identify suspicious emails.</p><Link to="/predict">Start Detection <ArrowRight size={15}/></Link></div></div>
}

function History() {
  const [items,setItems] = useState(readHistory)
  const clear=()=>{try{localStorage.removeItem('spamguard_history')}catch{/* ignore */}setItems([])}
  return <Page title="Prediction History" subtitle="Your recent predictions are stored locally in this browser.">
    <div className="mb-5 flex justify-between"><span className="muted">{items.length} prediction(s)</span><button className="btn-secondary" onClick={clear} disabled={!items.length}><Trash2 size={16}/> Clear History</button></div>
    <div className="overflow-hidden rounded-2xl border bg-white">{items.length ? items.map((x,i)=><div className="history-row" key={i}><div className="min-w-0"><p className="truncate font-semibold">{x.email.split('\n')[0].slice(0,90)}</p><p className="text-xs text-slate-400">{new Date(x.timestamp).toLocaleString()}</p></div><span className={x.label==='SPAM'?'badge-red':'badge-green'}>{x.label}</span><b>{pct(x.confidence)}</b></div>) : <div className="p-16 text-center text-slate-500">No predictions yet. <Link className="text-indigo-600 font-bold" to="/predict">Analyze your first email.</Link></div>}</div>
  </Page>
}

function About() { return <Page title="About SpamGuard AI" subtitle="A machine-learning email classification project built from your existing training pipeline."><div className="grid gap-5 md:grid-cols-2"><InfoCard icon={Brain} title="Machine Learning" text="The supplied notebook uses TF-IDF feature extraction and Logistic Regression for binary spam/ham classification."/><InfoCard icon={Code2} title="Full Stack" text="This version serves the saved sklearn artifacts through FastAPI and provides a responsive React interface."/><InfoCard icon={ShieldCheck} title="Purpose" text="Paste email text and receive a Spam or Ham prediction with model probabilities."/><InfoCard icon={Github} title="Source Code" text="Explore the original project repository and its ML notebook on GitHub." link={GITHUB}/></div></Page> }

function HowItWorks() { return <Page title="How It Works" subtitle="The prediction flow mirrors the fitted pipeline in the supplied notebook."><div className="grid gap-5 md:grid-cols-4">{[['01','Input Email','Paste subject/body text.'],['02','TF-IDF','The saved vectorizer converts text into numerical features.'],['03','Logistic Regression','The saved classifier predicts class probabilities.'],['04','Result','The API returns Spam/Ham, confidence and timing.']].map(([n,t,d])=><div className="card" key={n}><div className="step-number">{n}</div><h3 className="mt-5 text-xl font-bold">{t}</h3><p className="mt-2 leading-7 text-slate-600">{d}</p></div>)}</div></Page> }

function Model() {
  const [info,setInfo]=useState(null)
  useEffect(()=>{getModelInfo().then(setInfo).catch(()=>{})},[])
  return <Page title="Model Information" subtitle="Training and architecture information from the supplied notebook and final UI.">
    <div className="grid gap-5 lg:grid-cols-2"><div className="card">
      <h2 className="text-xl font-extrabold">Model Configuration</h2>
      <Detail label="Algorithm" value="Logistic Regression"/><Detail label="Feature Extraction" value="TF-IDF"/><Detail label="Classes" value="Ham / Spam"/><Detail label="Split" value="80% Train / 20% Test"/><Detail label="Random State" value="42"/><Detail label="Max Iterations" value="1000"/><Detail label="Test Accuracy" value={info?.test_accuracy ? pct(info.test_accuracy) : '96.7%'}/>{info?.spam_precision != null && <Detail label="Spam Precision" value={pct(info.spam_precision)}/>}{info?.spam_recall != null && <Detail label="Spam Recall" value={pct(info.spam_recall)}/>}{info?.samples && <Detail label="Dataset Size" value={`${info.samples.toLocaleString()} messages`}/>}
    </div><div className="card"><h2 className="text-xl font-extrabold">TF-IDF Settings</h2><Detail label="min_df" value="1"/><Detail label="stop_words" value="english"/><Detail label="lowercase" value="True"/><div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm"><b>Runtime status</b><p className="mt-1 text-slate-500">{info?.artifacts_loaded ? `Loaded: ${info.model_file} + ${info.vectorizer_file}${info.trained_at ? ` · trained ${new Date(info.trained_at).toLocaleDateString()}` : ''}` : info ? 'The API is online but the model is not loaded yet (it trains automatically on deploy).' : 'Connecting to the API…'}</p></div></div></div>
  </Page>
}

function Contact() {
  const email = import.meta.env.VITE_CONTACT_EMAIL
  return <Page title="Contact" subtitle="Have feedback or want to discuss the project?"><div className="mx-auto max-w-2xl card text-center"><div className="icon-circle large mx-auto"><MessageCircle/></div><h2 className="mt-5 text-2xl font-extrabold">Let's Connect</h2><p className="mt-2 text-slate-600">Use GitHub for project issues, feedback and collaboration.</p><div className="mt-7 flex flex-wrap justify-center gap-3"><a className="btn-primary" href={GITHUB} target="_blank" rel="noreferrer"><Github size={17}/> Open GitHub</a>{email && <a className="btn-secondary" href={`mailto:${email}`}><Mail size={17}/> Email Me</a>}</div></div></Page>
}

function InfoCard({icon:I,title,text,link}) { return <div className="card"><div className="icon-soft"><I size={22}/></div><h3 className="mt-4 text-xl font-bold">{title}</h3><p className="mt-2 leading-7 text-slate-600">{text}</p>{link && <a className="mt-4 inline-flex items-center gap-2 font-bold text-indigo-600" href={link} target="_blank" rel="noreferrer">Open Repository <ArrowRight size={16}/></a>}</div> }

function Page({title,subtitle,children}) { return <main className="mx-auto max-w-[1240px] px-5 py-14 lg:px-8"><div className="mb-9"><div className="pill">SpamGuard AI</div><h1 className="mt-4 text-4xl font-extrabold tracking-tight">{title}</h1><p className="mt-2 max-w-2xl text-lg text-slate-500">{subtitle}</p></div>{children}</main> }

function Footer() { return <footer className="border-t bg-white"><div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-6 py-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between lg:px-12"><div>© {new Date().getFullYear()} SpamGuard AI · Email Spam Classification System</div><div className="flex gap-5"><Link to="/about">About</Link><Link to="/model">Model</Link><a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a></div></div></footer> }

export default App
