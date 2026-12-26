import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import status from 'http-status';
import config from '../config';
import AppError from './appError';

let transporter: Transporter | undefined;

export const getSmtpOptions = () => {
  const { host, port, secure, requireTls, user, password } = config.smtp;
  if (!host || !port) {
    throw new AppError(status.SERVICE_UNAVAILABLE, 'Email delivery is not configured');
  }
  return {
    host,
    port,
    // secure: implicit TLS (465); requireTLS: mandatory STARTTLS (587).
    secure,
    requireTLS: requireTls,
    ...(user && password ? { auth: { user, pass: password } } : {}),
  };
};

export const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport(getSmtpOptions());
  }
  return transporter;
};

/** Checks the configured SMTP server without sending an email. */
export const verifySmtpConnection = async () => {
  await getTransporter().verify();
};

export const sendRegistrationOtp = async (email: string, otp: string) => {
  await getTransporter().sendMail({
    from: config.smtp.from,
    to: email,
    subject: 'Verify your StockFlow account',
    text: `Your StockFlow verification code is ${otp}. It expires in 5 minutes.`,
    html: `<p>Your StockFlow verification code is <strong>${otp}</strong>.</p><p>This code expires in 5 minutes. If you did not request it, you can ignore this email.</p>`,
  });
};

export const sendPasswordResetOtp = async (email: string, otp: string) => {
  await getTransporter().sendMail({
    from: config.smtp.from,
    to: email,
    subject: 'Reset your StockFlow password',
    text: `Your StockFlow password reset code is ${otp}. It expires in 5 minutes. If you did not request it, you can ignore this email.`,
    html: `<p>Your StockFlow password reset code is <strong>${otp}</strong>.</p><p>This code expires in 5 minutes. If you did not request it, you can ignore this email.</p>`,
  });
};
