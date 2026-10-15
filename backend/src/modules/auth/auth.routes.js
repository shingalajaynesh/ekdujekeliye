import { Router } from 'express';
import {
  sendOtp,
  verifyOtp,
  googleLogin,
  clerkLogin,
  emailPasswordLogin,
  getMe,
  logout
} from './auth.controller.js';

export const authRouter = Router();

// Send OTP to WhatsApp
authRouter.post('/otp/send', sendOtp);

// Verify OTP and generate 21-day signed session
authRouter.post('/otp/verify', verifyOtp);

// Google OAuth Login
authRouter.post('/google', googleLogin);

// Clerk Authentication
authRouter.post('/clerk', clerkLogin);

// Email & Password Authentication (Connected with Clerk Backend)
authRouter.post('/email-password', emailPasswordLogin);
authRouter.post('/login', emailPasswordLogin);

// Current Session Info
authRouter.get('/me', getMe);

// Logout and clear cookie
authRouter.post('/logout', logout);
