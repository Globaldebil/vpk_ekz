const express = require('express');
const Task = require('../models/Task');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// Список задач (с фильтрами и поиском)
router.get('/', async (req, res) => {
  try {
    const { status, tags, search } = req.query;
    const filter = { userId: req.user._id };
    if (status) filter.status = status;
    if (tags) filter.tags = { $in: tags.split(',') };
    if (search) filter.text = { $regex: search, $options: 'i' };
    const tasks = await Task.find(filter).sort({ dueDate: 1, createdAt: -1 });
    res.json(tasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Добавить задачу
router.post('/', async (req, res) => {
  try {
    const task = await Task.create({ ...req.body, userId: req.user._id });
    res.status(201).json(task);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Изменить задачу (в т.ч. статус)
router.patch('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      req.body,
      { new: true }
    );
    if (!task) return res.status(404).json({ error: 'Задача не найдена' });
    res.json(task);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Удалить задачу
router.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!task) return res.status(404).json({ error: 'Задача не найдена' });
    res.json({ message: 'Удалено' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Экспорт в CSV
router.get('/export/csv', async (req, res) => {
  try {
    const tasks = await Task.find({ userId: req.user._id }).sort({ dueDate: 1 });
    const header = 'Текст,Дата выполнения,Статус,Теги\n';
    const rows = tasks.map(t =>
      `"${(t.text || '').replace(/"/g, '""')}",${t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : ''},${t.status},"${(t.tags || []).join(', ')}"`
    ).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=tasks.csv');
    res.send('\uFEFF' + header + rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
