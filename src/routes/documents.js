const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { uploadSingle, uploadMultiple, getSignedDownloadUrl, deleteFile } = require('../services/fileUpload');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();
const router = express.Router();

// Upload single document
router.post('/upload', authenticateToken, (req, res) => {
  uploadSingle(req, res, async (err) => {
    if (err) {
      logger.error('File upload error:', err);
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
      const { category, tags, propertyId } = req.body;

      const document = await prisma.document.create({
        data: {
          userId: req.user.id,
          propertyId: propertyId || null,
          filename: req.file.key,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          size: req.file.size,
          url: req.file.location,
          category: category || 'other',
          tags: tags ? JSON.parse(tags) : [],
          sharedWith: []
        }
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'UPLOAD_DOCUMENT',
          resource: 'DOCUMENT',
          resourceId: document.id,
          details: { filename: document.originalName }
        }
      });

      res.status(201).json({
        message: 'File uploaded successfully',
        document
      });
    } catch (error) {
      logger.error('Document creation error:', error);
      res.status(500).json({ error: 'Failed to save document' });
    }
  });
});

// Upload multiple documents
router.post('/upload-multiple', authenticateToken, (req, res) => {
  uploadMultiple(req, res, async (err) => {
    if (err) {
      logger.error('Multiple file upload error:', err);
      return res.status(400).json({ error: err.message });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    try {
      const { category, propertyId } = req.body;

      const documents = await Promise.all(
        req.files.map(file =>
          prisma.document.create({
            data: {
              userId: req.user.id,
              propertyId: propertyId || null,
              filename: file.key,
              originalName: file.originalname,
              mimeType: file.mimetype,
              size: file.size,
              url: file.location,
              category: category || 'other',
              tags: [],
              sharedWith: []
            }
          })
        )
      );

      res.status(201).json({
        message: `${documents.length} files uploaded successfully`,
        documents
      });
    } catch (error) {
      logger.error('Multiple documents creation error:', error);
      res.status(500).json({ error: 'Failed to save documents' });
    }
  });
});

// Get all user documents
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { category, propertyId } = req.query;
    
    const where = {
      userId: req.user.id,
      ...(category && { category }),
      ...(propertyId && { propertyId })
    };

    const documents = await prisma.document.findMany({
      where,
      include: {
        property: {
          select: {
            id: true,
            address: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Generate signed URLs for each document
    const documentsWithUrls = await Promise.all(
      documents.map(async (doc) => ({
        ...doc,
        downloadUrl: await getSignedDownloadUrl(doc.filename, 3600)
      }))
    );

    res.json({ documents: documentsWithUrls });
  } catch (error) {
    logger.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
});

// Get single document
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      },
      include: {
        property: true
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const downloadUrl = await getSignedDownloadUrl(document.filename, 3600);

    res.json({
      ...document,
      downloadUrl
    });
  } catch (error) {
    logger.error('Get document error:', error);
    res.status(500).json({ error: 'Failed to retrieve document' });
  }
});

// Update document metadata
router.patch('/:id', authenticateToken, async (req, res) => {
  try {
    const { category, tags, propertyId } = req.body;

    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data: {
        ...(category && { category }),
        ...(tags && { tags }),
        ...(propertyId !== undefined && { propertyId })
      }
    });

    res.json({
      message: 'Document updated successfully',
      document: updated
    });
  } catch (error) {
    logger.error('Update document error:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
});

// Share document with professional
router.post('/:id/share', authenticateToken, async (req, res) => {
  try {
    const { professionalId } = req.body;

    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Verify professional connection exists
    const connection = await prisma.professionalConnection.findFirst({
      where: {
        userId: req.user.id,
        professionalId,
        status: 'accepted'
      }
    });

    if (!connection) {
      return res.status(403).json({ error: 'No active connection with this professional' });
    }

    const sharedWith = [...new Set([...document.sharedWith, professionalId])];

    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data: { sharedWith }
    });

    res.json({
      message: 'Document shared successfully',
      document: updated
    });
  } catch (error) {
    logger.error('Share document error:', error);
    res.status(500).json({ error: 'Failed to share document' });
  }
});

// Delete document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Delete from S3
    await deleteFile(document.filename);

    // Delete from database
    await prisma.document.delete({
      where: { id: req.params.id }
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE_DOCUMENT',
        resource: 'DOCUMENT',
        resourceId: document.id,
        details: { filename: document.originalName }
      }
    });

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    logger.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// Get documents by category
router.get('/category/:category', authenticateToken, async (req, res) => {
  try {
    const documents = await prisma.document.findMany({
      where: {
        userId: req.user.id,
        category: req.params.category
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ documents });
  } catch (error) {
    logger.error('Get documents by category error:', error);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
});

module.exports = router;
