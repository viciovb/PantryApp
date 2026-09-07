import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nodemailer from 'nodemailer';
import { getDatabase, closeDatabase } from '../../src/server/db/index.js';
import { setSetting } from '../../src/server/db/settings.js';
import {
  getSmtpConfig,
  sendPasswordResetEmail,
  sendTestEmail
} from '../../src/server/services/emailService.js';

describe('Email Service (SMTP & Nodemailer)', () => {
  beforeEach(() => {
    getDatabase(':memory:');
    vi.restoreAllMocks();
  });

  afterEach(() => {
    closeDatabase();
  });

  it('reads SMTP configuration with sensible defaults', () => {
    const config = getSmtpConfig();
    expect(config.host).toBe('smtp.gmail.com');
    expect(config.port).toBe(587);
    expect(config.secure).toBe(false);
  });

  it('reads custom SMTP configuration from settings table', () => {
    setSetting('smtp_host', 'mail.example.com');
    setSetting('smtp_port', '465');
    setSetting('smtp_secure', 'true');
    setSetting('smtp_user', 'pantry@example.com');
    setSetting('smtp_pass', 'secret123');
    setSetting('smtp_from', 'My Pantry <pantry@example.com>');

    const config = getSmtpConfig();
    expect(config.host).toBe('mail.example.com');
    expect(config.port).toBe(465);
    expect(config.secure).toBe(true);
    expect(config.auth?.user).toBe('pantry@example.com');
    expect(config.auth?.pass).toBe('secret123');
    expect(config.from).toBe('My Pantry <pantry@example.com>');
  });

  it('sends password reset email with formatted HTML and link', async () => {
    const mockSendMail = vi.fn().mockResolvedValue({ messageId: 'msg-123' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: mockSendMail
    } as any);

    const res = await sendPasswordResetEmail({
      to: 'viciovb@gmail.com',
      username: 'vicio',
      resetUrl: 'https://pantryapp.taila29d0.ts.net/?reset_token=token123'
    });

    expect(res.sent).toBe(true);
    expect(res.messageId).toBe('msg-123');
    expect(mockSendMail).toHaveBeenCalledTimes(1);

    const callArgs = mockSendMail.mock.calls[0][0];
    expect(callArgs.to).toBe('viciovb@gmail.com');
    expect(callArgs.subject).toMatch(/Reset Your Pantry Hub Password/i);
    expect(callArgs.html).toContain('https://pantryapp.taila29d0.ts.net/?reset_token=token123');
    expect(callArgs.text).toContain('https://pantryapp.taila29d0.ts.net/?reset_token=token123');
  });

  it('sends test email to verify SMTP connection', async () => {
    const mockSendMail = vi.fn().mockResolvedValue({ messageId: 'test-msg-456' });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail: mockSendMail
    } as any);

    const res = await sendTestEmail('alecip88@gmail.com');
    expect(res.sent).toBe(true);
    expect(mockSendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'alecip88@gmail.com',
      subject: expect.stringMatching(/Pantry Hub.*Test/i)
    }));
  });
});
