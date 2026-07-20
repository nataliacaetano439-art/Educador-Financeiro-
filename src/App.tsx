import { FormEvent, useEffect, useMemo, useState } from 'react'

type Expense = { id: number; name: string; value: number; type: 'need' | 'want'; color: string }
type Goal = { id: number; name: string; target: number; saved: number }

const colors = ['#6956e8', '#4fcaa3', '#5098ef', '#f5a84b', '#ff7e73']
const exampleExpenses: Expense[] = [
  { id: 1, name: 'Moradia', value: 800, type: 'need', color: colors[0] },
  { id: 2, name: 'Alimentação', value: 430, type: 'need', color: colors[1] },
  { id: 3, name: 'Transporte', value: 220, type: 'need', color: colors[2] },
  { id: 4, name: 'Lazer', value: 260, type: 'want', color: colors[3] },
]
const exampleGoals: Goal[] = [{ id: 1, name: 'Reserva de emergência', target: 1000, saved: 350 }]
const currency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)

function load<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || '') as T } catch { return fallback }
}

export default function App() {
  // Apenas quatro informações são salvas: renda, gastos, metas e tema.
  const [income, setIncome] = useState(() => load('income', 2500))
  const [expenses, setExpenses] = useState<Expense[]>(() => load('expenses', exampleExpenses))
  const [goals, setGoals] = useState<Goal[]>(() => load('goals', exampleGoals))
  const [dark, setDark] = useState(() => load('dark', false))
  const [advice, setAdvice] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => { localStorage.setItem('income', JSON.stringify(income)) }, [income])
  useEffect(() => { localStorage.setItem('expenses', JSON.stringify(expenses)) }, [expenses])
  useEffect(() => { localStorage.setItem('goals', JSON.stringify(goals)) }, [goals])
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('dark', JSON.stringify(dark)) }, [dark])

  const spent = expenses.reduce((sum, expense) => sum + expense.value, 0)
  const balance = income - spent
  const needs = expenses.filter(expense => expense.type === 'need').reduce((sum, expense) => sum + expense.value, 0)
  const wants = spent - needs
  const chart = useMemo(() => {
    let position = 0
    return expenses.map(expense => {
      const end = position + (expense.value / (spent || 1)) * 100
      const slice = `${expense.color} ${position}% ${end}%`
      position = end
      return slice
    }).join(', ')
  }, [expenses, spent])

  function addExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('expenseName')).trim()
    const value = Number(form.get('expenseValue'))
    const type = form.get('expenseType') as Expense['type']
    if (!name || value <= 0) return
    setExpenses([...expenses, { id: Date.now(), name, value, type, color: colors[expenses.length % colors.length] }])
    event.currentTarget.reset()
  }

  function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('goalName')).trim()
    const target = Number(form.get('goalTarget'))
    if (!name || target <= 0) return
    setGoals([...goals, { id: Date.now(), name, target, saved: 0 }])
    event.currentTarget.reset()
  }

  async function getAdvice() {
    setLoading(true)
    const localAdvice = `✨ Você usou ${currency(spent)} do seu salário de ${currency(income)}. ${balance >= 0 ? `Ainda há ${currency(balance)} para decidir com calma.` : 'Seu mês passou do limite, mas dá para ajustar sem culpa.'}\n\n🎯 Tente separar ${currency(Math.max(50, Math.round(Math.max(balance, 0) * 0.3)))} assim que receber. Pequenos passos fortalecem suas metas!`
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY
    if (!apiKey) { setAdvice(localAdvice); setLoading(false); return }
    try {
      const prompt = `Você é um educador financeiro gentil para jovens brasileiros no primeiro salário. Renda: ${income}. Necessidades: ${needs}. Vontades: ${wants}. Saldo: ${balance}. Responda em português informal, com até 80 palavras, emojis e uma dica prática. Não seja julgador.`
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      })
      const data = await response.json()
      setAdvice(data.candidates?.[0]?.content?.parts?.[0]?.text || localAdvice)
    } catch { setAdvice(localAdvice) }
    setLoading(false)
  }

  return <main className="simple-app">
    <header className="simple-header">
      <div><span className="brand-mark">$</span><b>Saldo leve</b></div>
      <button className="theme-toggle" onClick={() => setDark(!dark)}>{dark ? '☀ Modo claro' : '◐ Modo escuro'}</button>
    </header>

    <section className="simple-hero">
      <span className="pill">SEU PRIMEIRO SALÁRIO ✨</span>
      <h1>Seu dinheiro, suas escolhas.</h1>
      <p>Não precisa acertar tudo de primeira. Vamos aprender juntos?</p>
    </section>

    <section className="summary">
      <label>Meu salário mensal <input type="number" value={income} min="0" onChange={event => setIncome(Number(event.target.value))} /></label>
      <article><small>Já usei</small><strong>{currency(spent)}</strong></article>
      <article className={balance < 0 ? 'negative' : ''}><small>Disponível</small><strong>{currency(balance)}</strong></article>
    </section>

    <section className="main-grid">
      <article className="card">
        <p className="eyebrow">VISÃO DO MÊS</p><h2>Para onde foi seu dinheiro?</h2>
        <div className="donut-wrap">
          <div className="donut" style={{ background: `conic-gradient(${chart || '#e5e7ef 0 100%'})` }}><div><strong>{currency(balance)}</strong><span>disponível</span></div></div>
          <div className="legend">{expenses.map(expense => <div key={expense.id}><span style={{ background: expense.color }} /><label>{expense.name}</label><b>{currency(expense.value)}</b><button onClick={() => setExpenses(expenses.filter(item => item.id !== expense.id))}>×</button></div>)}</div>
        </div>
        <div className="split"><div><span className="tag need">NECESSIDADES</span><strong>{currency(needs)}</strong></div><div><span className="tag want">VONTADES</span><strong>{currency(wants)}</strong></div></div>
      </article>

      <article className="card form-card">
        <p className="eyebrow">NOVO GASTO</p><h2>Registrar é cuidar</h2>
        <form onSubmit={addExpense}>
          <input name="expenseName" placeholder="Ex.: Academia" required />
          <input name="expenseValue" type="number" min="1" placeholder="Valor em R$" required />
          <select name="expenseType" defaultValue="need"><option value="need">Necessidade</option><option value="want">Vontade</option></select>
          <button className="primary">Adicionar gasto</button>
        </form>
      </article>
    </section>

    <section className="bottom-grid">
      <article className="card goals simple-goals"><div className="card-title"><div><p className="eyebrow">SEUS SONHOS</p><h2>Metas que te movem</h2></div></div>
        {goals.map(goal => { const progress = Math.min(100, Math.round(goal.saved / goal.target * 100)); return <div className="goal-row" key={goal.id}><div><b>{goal.name}</b><div className="progress"><i style={{ width: `${progress}%` }} /></div><small>{currency(goal.saved)} de {currency(goal.target)}</small></div><button className="add-money" onClick={() => setGoals(goals.map(item => item.id === goal.id ? { ...item, saved: Math.min(item.target, item.saved + 50) } : item))}>+ R$50</button></div> })}
        <form className="goal-form" onSubmit={addGoal}><input name="goalName" placeholder="Nova meta" required /><input name="goalTarget" type="number" min="1" placeholder="Valor" required /><button className="link-button">+ Criar</button></form>
      </article>
      <article className="card coach-card"><span className="sparkle">✦</span><p className="eyebrow">EDUCADOR FINANCEIRO</p><h2>Um passo de cada vez.</h2><p>Receba uma leitura leve e prática do seu mês.</p><button className="primary" onClick={getAdvice} disabled={loading}>{loading ? 'Pensando…' : 'Analisar meu mês ✦'}</button>{advice && <div className="ai-answer">{advice}</div>}</article>
    </section>
  </main>
}
