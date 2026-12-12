import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { getRewards, claimReward } from '../controllers/rewardController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getRewards);
router.post('/:id/claim', claimReward);

export default router;
