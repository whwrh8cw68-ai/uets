import { Router, Request, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { AuthRequest, authMiddleware } from '../middleware/auth.js';
import * as documentService from '../services/documentService.js';
import { createAuditLog } from '../services/auditService.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}.pdf`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files are allowed'));
    }
    cb(null, true);
  },
  limits: {
    fileSize: env.MAX_FILE_SIZE,
  },
});

router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const documents = await documentService.getDocuments();
    res.json(documents);
  } catch (error) {
    console.error('Fetch documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

router.post(
  '/upload',
  authMiddleware,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const document = await documentService.createDocument({
        fileName: req.file.originalname,
        filePath: `/uploads/${req.file.filename}`,
        fileSize: req.file.size,
        uploadedBy: req.user!.id,
      });

      await createAuditLog({
        userId: req.user!.id,
        userName: req.user!.email,
        action: 'DOCUMENT_UPLOADED',
        entityType: 'document',
        entityId: document.id,
      });

      console.log('✅ Document uploaded:', req.file.originalname);

      res.status(201).json(document);
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Upload failed' });
    }
  }
);

router.post(
  '/:id/analyze',
  authMiddleware,
  async (req: AuthRequest, res: Response) => {
    try {
      const { id } = req.params;

      console.log('🔄 Analyzing document:', id);
      const analysis = await documentService.analyzeDocumentById(id);

      await createAuditLog({
        userId: req.user!.id,
        userName: req.user!.email,
        action: 'DOCUMENT_ANALYZED',
        entityType: 'document_analysis',
        entityId: analysis.id,
      });

      res.json(analysis);
    } catch (error) {
      console.error('Analysis error:', error);
      res.status(500).json({ error: 'Analysis failed' });
    }
  }
);

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const document = await documentService.getDocumentById(id);

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json(document);
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ error: 'Failed to fetch document' });
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await documentService.deleteDocument(id);

    await createAuditLog({
      userId: req.user!.id,
      userName: req.user!.email,
      action: 'DOCUMENT_DELETED',
      entityType: 'document',
      entityId: id,
    });

    console.log('✅ Document deleted:', id);

    res.json({ success: true });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

export default router;
