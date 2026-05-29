import { Router, Request, Response } from 'express';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import * as caseService from '../services/caseService.js';
import { createAuditLog } from '../services/auditService.js';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const cases = await caseService.getCases();
    res.json(cases);
  } catch (error) {
    console.error('Fetch cases error:', error);
    res.status(500).json({ error: 'Failed to fetch cases' });
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { caseNumber, title, clientId } = req.body;

    if (!caseNumber || !title) {
      return res.status(400).json({ error: 'Case number and title are required' });
    }

    const caseData = await caseService.createCase({
      caseNumber,
      title,
      clientId,
    });

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'CASE_CREATED',
      entityType: 'case',
      entityId: caseData.id,
    });

    console.log('✅ Case created:', caseData.caseNumber);

    res.status(201).json(caseData);
  } catch (error) {
    console.error('Create case error:', error);
    res.status(500).json({ error: 'Failed to create case' });
  }
});

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const caseData = await caseService.getCaseById(id);

    if (!caseData) {
      return res.status(404).json({ error: 'Case not found' });
    }

    res.json(caseData);
  } catch (error) {
    console.error('Get case error:', error);
    res.status(500).json({ error: 'Failed to fetch case' });
  }
});

router.patch(
  '/:id',
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;
      const caseData = await caseService.updateCase(id, req.body);

      if (!caseData) {
        return res.status(404).json({ error: 'Case not found' });
      }

      await createAuditLog({
        userId: req.user!.id,
        userName: req.user!.email,
        action: 'CASE_UPDATED',
        entityType: 'case',
        entityId: id,
        changes: req.body,
      });

      console.log('✅ Case updated:', id);

      res.json(caseData);
    } catch (error) {
      console.error('Update case error:', error);
      res.status(500).json({ error: 'Failed to update case' });
    }
  }
);

router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await caseService.deleteCase(id);

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'CASE_DELETED',
      entityType: 'case',
      entityId: id,
    });

    console.log('✅ Case deleted:', id);

    res.json({ success: true });
  } catch (error) {
    console.error('Delete case error:', error);
    res.status(500).json({ error: 'Failed to delete case' });
  }
});

export default router;
