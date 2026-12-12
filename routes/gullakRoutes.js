import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getCatalog,
  getUserGoals,
  createGoal,
  getGoalById,
  updateGoal,
  depositToGoal,
  withdrawFromGoal,
  deleteGoal,
} from '../controllers/gullakController.js';

const router = express.Router();

// Public catalog
router.get('/catalog', getCatalog);

// Authenticated user goals CRUD
router.use(authenticate);
router.get('/goals', getUserGoals);
router.post('/goals', createGoal);
router.get('/goals/:id', getGoalById);
router.put('/goals/:id', updateGoal);
router.post('/goals/:id/deposit', depositToGoal);
router.post('/goals/:id/withdraw', withdrawFromGoal);
router.delete('/goals/:id', deleteGoal);

export default router;
