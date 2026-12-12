import express from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { createSupportTicket, getFaqs } from '../controllers/supportController.js';

const router = express.Router();

router.get('/faqs', getFaqs);
router.post('/ticket', optionalAuth, createSupportTicket);

export default router;
