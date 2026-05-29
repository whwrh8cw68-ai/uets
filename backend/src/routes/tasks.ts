import { Router, Request, Response } from 'express';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import * as taskService from '../services/taskService.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const tasks = await taskService.getTasks();
    res.json(tasks);
  } catch (error) {
    console.error('Fetch tasks error:', error);
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, priority, deadline, assignedTo, caseId, documentId } = req.body;

    if (!title || !deadline) {
      return res.status(400).json({ error: 'Title and deadline are required' });
    }

    const task = await taskService.createTask({
      title,
      description: description || '',
      priority: priority || 'medium',
      deadline: new Date(deadline),
      assignedTo: assignedTo || req.user!.id,
      createdBy: req.user!.id,
      caseId,
      documentId,
    });

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'TASK_CREATED',
      entityType: 'task',
      entityId: task.id,
    });

    console.log('✅ Task created:', task.title);

    res.status(201).json(task);
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

router.patch(
  '/:id',
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const task = await taskService.updateTask(id, req.body);

      if (!task) {
        return res.status(404).json({ error: 'Task not found' });
      }

      await createAuditLog({
        userId: req.user!.id,
        userName: req.user!.email,
        action: 'TASK_UPDATED',
        entityType: 'task',
        entityId: id,
        changes: req.body,
      });

      console.log('✅ Task updated:', id);

      res.json(task);
    } catch (error) {
      console.error('Update task error:', error);
      res.status(500).json({ error: 'Failed to update task' });
    }
  }
);

router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await taskService.deleteTask(id);

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'TASK_DELETED',
      entityType: 'task',
      entityId: id,
    });

    console.log('✅ Task deleted:', id);

    res.json({ success: true });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

export default router;
