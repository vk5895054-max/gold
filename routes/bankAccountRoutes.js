import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getBankAccounts,
  addBankAccount,
  getBankAccountById,
  setPrimaryBankAccount,
  deleteBankAccount,
} from '../controllers/bankAccountController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getBankAccounts);
router.post('/', addBankAccount);
router.get('/:id', getBankAccountById);
router.put('/:id/primary', setPrimaryBankAccount);
router.delete('/:id', deleteBankAccount);

export default router;
