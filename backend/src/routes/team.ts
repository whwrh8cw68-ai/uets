import { Router, Request, Response } from 'express';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import * as teamService from '../services/teamService.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

router.get('/members', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const members = await teamService.getTeamMembers();
    res.json(members);
  } catch (error) {
    console.error('Fetch team error:', error);
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

router.post('/members', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, role, password } = req.body;

    if (!name || !email || !role) {
      return res.status(400).json({ error: 'Name, email, and role are required' });
    }

    const member = await teamService.createTeamMember({
      name,
      email,
      role,
      password: password || undefined,
    });

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'TEAM_MEMBER_ADDED',
      entityType: 'user',
      entityId: member.id,
    });

    console.log('✅ Team member added:', member.name);

    res.status(201).json(member);
  } catch (error) {
    console.error('Add team member error:', error);
    res.status(500).json({ error: 'Failed to add team member' });
  }
});

router.patch(
  '/members/:id',
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const member = await teamService.updateTeamMember(id, req.body);

      if (!member) {
        return res.status(404).json({ error: 'Team member not found' });
      }

      await createAuditLog({
        userId: req.user!.id,
        userName: req.user!.email,
        action: 'TEAM_MEMBER_UPDATED',
        entityType: 'user',
        entityId: id,
        changes: req.body,
      });

      console.log('✅ Team member updated:', id);

      res.json(member);
    } catch (error) {
      console.error('Update team member error:', error);
      res.status(500).json({ error: 'Failed to update team member' });
    }
  }
);

router.delete('/members/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await teamService.deleteTeamMember(id);

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'TEAM_MEMBER_DELETED',
      entityType: 'user',
      entityId: id,
    });

    console.log('✅ Team member deleted:', id);

    res.json({ success: true });
  } catch (error) {
    console.error('Delete team member error:', error);
    res.status(500).json({ error: 'Failed to delete team member' });
  }
});

export default router;
