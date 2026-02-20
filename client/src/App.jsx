import { useState, useEffect, useCallback } from 'react';

const API = 'http://localhost:3001/api';

function getToken() {
  return localStorage.getItem('token');
}

function api(url, options = {}) {
  const token = getToken();
  return fetch(API + url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }), ...options.headers },
  });
}

export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterTags, setFilterTags] = useState('');
  const [search, setSearch] = useState('');
  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const loadTasks = useCallback(async () => {
    if (!getToken()) return;
    const params = new URLSearchParams();
    if (filterStatus) params.set('status', filterStatus);
    if (filterTags) params.set('tags', filterTags);
    if (search) params.set('search', search);
    const res = await api('/tasks?' + params);
    if (res.ok) setTasks(await res.json());
  }, [filterStatus, filterTags, search]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleRegister = async (e) => {
    e.preventDefault();
    const res = await api('/auth/register', { method: 'POST', body: JSON.stringify({ email: loginEmail, password: loginPassword }) });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('token', data.token);
      setUser(data.user);
    } else alert(data.error || 'Ошибка');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const res = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: loginEmail, password: loginPassword }) });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('token', data.token);
      setUser(data.user);
      loadTasks();
    } else alert(data.error || 'Ошибка');
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setTasks([]);
  };

  const addTask = async (e) => {
    e.preventDefault();
    const res = await api('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        text,
        dueDate: dueDate || undefined,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      }),
    });
    if (res.ok) {
      setText('');
      setDueDate('');
      setTags('');
      loadTasks();
    } else alert((await res.json()).error);
  };

  const updateStatus = async (id, status) => {
    const res = await api('/tasks/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) loadTasks();
  };

  const deleteTask = async (id) => {
    if (!confirm('Удалить задачу?')) return;
    const res = await api('/tasks/' + id, { method: 'DELETE' });
    if (res.ok) loadTasks();
  };

  const exportCsv = () => {
    const header = 'Текст,Дата выполнения,Статус,Теги\n';
    const rows = tasks.map(t =>
      `"${(t.text || '').replace(/"/g, '""')}",${t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : ''},${t.status},"${(t.tags || []).join(', ')}"`
    ).join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tasks.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 400, margin: '2rem auto' }}>
        <h2>Планировщик задач</h2>
        <form onSubmit={handleLogin}>
          <input type="email" placeholder="Email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required />
          <input type="password" placeholder="Пароль" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required />
          <button type="submit">Войти</button>
          <button type="button" onClick={handleRegister}>Регистрация</button>
        </form>
      </div>
    );
  }

  const allTags = [...new Set(tasks.flatMap(t => t.tags || []))];

  return (
    <div>
      <h1>Планировщик задач</h1>
      <p>Пользователь: {user?.email} <button onClick={logout}>Выйти</button></p>

      <form onSubmit={addTask} className="card">
        <h3>Новая задача</h3>
        <input placeholder="Текст задачи" value={text} onChange={e => setText(e.target.value)} required />
        <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
        <input placeholder="Теги через запятую" value={tags} onChange={e => setTags(e.target.value)} />
        <button type="submit">Добавить</button>
      </form>

      <div className="card filters">
        <input placeholder="Поиск по тексту" value={search} onChange={e => setSearch(e.target.value)} />
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">Все статусы</option>
          <option value="ожидает">Ожидает</option>
          <option value="в процессе">В процессе</option>
          <option value="завершено">Завершено</option>
        </select>
        <select value={filterTags} onChange={e => setFilterTags(e.target.value)}>
          <option value="">Все теги</option>
          {allTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
        </select>
        <button onClick={exportCsv}>Экспорт в CSV</button>
      </div>

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {tasks.map(task => (
          <li key={task._id} className="card">
            <strong>{task.text}</strong>
            {task.dueDate && <span> — {new Date(task.dueDate).toLocaleDateString('ru')}</span>}
            <span> [{task.status}]</span>
            {task.tags?.length > 0 && <span> Теги: {task.tags.join(', ')}</span>}
            <div style={{ marginTop: 8 }}>
              <select value={task.status} onChange={e => updateStatus(task._id, e.target.value)}>
                <option value="ожидает">Ожидает</option>
                <option value="в процессе">В процессе</option>
                <option value="завершено">Завершено</option>
              </select>
              <button className="danger" onClick={() => deleteTask(task._id)}>Удалить</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
