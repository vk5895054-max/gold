import SupportTicket from '../models/SupportTicket.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Submit support enquiry / message to 24/7 dedicated Gold advisor
 * @route   POST /api/v1/support/ticket
 * @access  Public / Private
 */
const createSupportTicket = async (req, res) => {
  try {
    const { name, phone, email = '', subject, message, category = 'General Query' } = req.body;

    if (!subject || !message) {
      return sendError(res, 'Subject and message are required.', 400);
    }

    const ticketName = name || (req.user ? req.user.fullName : 'Valued Customer');
    const ticketPhone = phone || (req.user ? req.user.phoneNumber : 'Not provided');

    const ticket = await SupportTicket.create({
      userId: req.user ? req.user._id : null,
      name: ticketName,
      phone: ticketPhone,
      email,
      subject,
      message,
      category,
      status: 'open',
      advisorAssigned: '24/7 Dedicated Gold Advisor',
    });

    return sendSuccess(res, '💬 Support: 24/7 Dedicated Gold Advisor has received your message. We will respond shortly.', ticket, 201);
  } catch (error) {
    return sendError(res, `Failed to submit support enquiry: ${error.message}`, 500);
  }
};

/**
 * @desc    Get frequently asked questions and trust pillars
 * @route   GET /api/v1/support/faqs
 * @access  Public
 */
const getFaqs = async (req, res) => {
  const faqs = [
    {
      question: 'Is my digital gold safe and insured?',
      answer: 'Yes! 100% of your digital gold is physically stored in Brink\'s state-of-the-art secure vaults and fully insured by global underwriters. You can inspect or withdraw physical coins anytime.',
    },
    {
      question: 'What is the purity of digital gold offered on Golden?',
      answer: 'We offer 24 Karat 99.9% (999.9) pure hallmarked gold certified by government-licensed refiners.',
    },
    {
      question: 'Can I sell my digital gold anytime?',
      answer: 'Yes, Golden offers 24/7 instant liquidity. Sell your gold at live market rates and receive payout directly into your verified bank account via instant IMPS or UPI.',
    },
    {
      question: 'What is Gullak and how does auto-invest work?',
      answer: 'Gullak is your micro-savings piggy bank where you can set goals (like Dream House, Wedding, Child\'s Future) and automate daily, weekly, or monthly savings starting from just ₹10.',
    },
    {
      question: 'Are there any storage or locker fees?',
      answer: 'Zero locker fees! Vault storage in Brink\'s insured vaults is completely free for lifetime on Golden.',
    },
    {
      question: 'What taxes apply to buying digital gold?',
      answer: 'A standard government GST of 3% is applicable on digital gold purchases. All quoted buying prices transparently include this GST.',
    },
  ];

  const trustBadges = [
    { title: '100% Insured', description: 'Underwritten by global insurance leaders' },
    { title: '24K Hallmark', description: '99.9% certified pure gold' },
    { title: 'Instant UPI', description: 'Instant bank deposit and withdrawal via IMPS' },
    { title: 'Brink\'s Vaulted', description: 'Stored in world-class maximum security vaults' },
  ];

  return sendSuccess(res, 'FAQs and trust details retrieved successfully', {
    faqs,
    trustBadges,
    advisorNotice: '💬 Support: 24/7 Dedicated Gold Advisor online',
  });
};

export {
  createSupportTicket,
  getFaqs,
};
