import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nodemailerMock = vi.hoisted(() => ({
  createTransport: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: { createTransport: nodemailerMock.createTransport },
  createTransport: nodemailerMock.createTransport,
}));

const transporter = {
  sendMail: vi.fn(),
  verify: vi.fn(),
};

const setEnv = (overrides: Record<string, string> = {}) => {
  const defaults: Record<string, string> = {
    ENVIRONMENT: 'development',
    NODE_ENV: 'test',
    SMTP_HOST: 'localhost',
    SMTP_PORT: '1025',
    SMTP_SECURE: '',
    SMTP_REQUIRE_TLS: '',
    SMTP_USER: '',
    SMTP_PASS: '',
    MAIL_FROM: 'StockFlow <no-reply@stockflow.local>',
  };
  for (const [key, value] of Object.entries({ ...defaults, ...overrides })) {
    vi.stubEnv(key, value);
  }
};

const loadConfig = async () => {
  vi.resetModules();
  return (await import('../src/app/config')).default;
};

const loadMailer = async () => {
  vi.resetModules();
  return import('../src/app/utils/mailer');
};

beforeEach(() => {
  vi.clearAllMocks();
  setEnv();
  nodemailerMock.createTransport.mockReturnValue(transporter);
  transporter.sendMail.mockResolvedValue({ messageId: 'test-message' });
  transporter.verify.mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('SMTP configuration', () => {
  it('configures Mailpit transport without authentication', async () => {
    const config = await loadConfig();
    const { getSmtpOptions } = await loadMailer();

    expect(config.smtp).toMatchObject({
      host: 'localhost',
      port: 1025,
      secure: false,
      requireTls: false,
      user: undefined,
      password: undefined,
      from: 'StockFlow <no-reply@stockflow.local>',
    });
    expect(getSmtpOptions()).toEqual({
      host: 'localhost',
      port: 1025,
      secure: false,
      requireTLS: false,
    });
  });

  it('configures authenticated SMTP transport', async () => {
    setEnv({
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_REQUIRE_TLS: 'true',
      SMTP_USER: 'mailer@example.test',
      SMTP_PASS: 'provider-secret',
      MAIL_FROM: 'StockFlow <no-reply@example.test>',
    });
    const { getSmtpOptions } = await loadMailer();

    expect(getSmtpOptions()).toEqual({
      host: 'smtp.example.test',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'mailer@example.test', pass: 'provider-secret' },
    });
  });

  it('configures unauthenticated SMTP transport with implicit TLS (465)', async () => {
    setEnv({
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_REQUIRE_TLS: 'false',
    });
    const { getSmtpOptions } = await loadMailer();

    expect(getSmtpOptions()).toEqual({
      host: 'smtp.example.test',
      port: 465,
      secure: true,
      requireTLS: false,
    });
  });

  it('defaults secure to true on port 465 and false otherwise', async () => {
    setEnv({ SMTP_PORT: '465' });
    expect((await loadConfig()).smtp.secure).toBe(true);
    setEnv({ SMTP_PORT: '587' });
    expect((await loadConfig()).smtp.secure).toBe(false);
  });

  it('rejects partial SMTP credentials', async () => {
    setEnv({ SMTP_USER: 'user-only' });
    await expect(loadConfig()).rejects.toThrow(
      'SMTP_USER and SMTP_PASS must be configured together',
    );
    setEnv({ SMTP_USER: '', SMTP_PASS: 'pass-only' });
    await expect(loadConfig()).rejects.toThrow(
      'SMTP_USER and SMTP_PASS must be configured together',
    );
  });

  it('rejects invalid ports, booleans, sender addresses, and conflicting TLS flags', async () => {
    setEnv({ SMTP_PORT: '99999' });
    await expect(loadConfig()).rejects.toThrow('SMTP_PORT');
    setEnv({ SMTP_PORT: '1025', SMTP_SECURE: 'yes' });
    await expect(loadConfig()).rejects.toThrow('SMTP_SECURE must be true or false');
    setEnv({ SMTP_SECURE: '', SMTP_REQUIRE_TLS: 'maybe' });
    await expect(loadConfig()).rejects.toThrow('SMTP_REQUIRE_TLS must be true or false');
    setEnv({ SMTP_REQUIRE_TLS: '', MAIL_FROM: 'not-an-address' });
    await expect(loadConfig()).rejects.toThrow('MAIL_FROM must be a valid sender address');
    setEnv({
      MAIL_FROM: 'StockFlow <no-reply@stockflow.local>',
      SMTP_SECURE: 'true',
      SMTP_REQUIRE_TLS: 'true',
    });
    await expect(loadConfig()).rejects.toThrow('cannot both be true');
  });

  it('accepts a bare sender address and the legacy SMTP_FROM alias', async () => {
    setEnv({ MAIL_FROM: '', SMTP_FROM: 'no-reply@stockflow.local' });
    expect((await loadConfig()).smtp.from).toBe('no-reply@stockflow.local');
  });

  it('fails closed in production instead of using local Mailpit defaults', async () => {
    setEnv({ ENVIRONMENT: 'production', NODE_ENV: 'production' });
    await expect(loadConfig()).rejects.toThrow('Production requires');

    setEnv({
      ENVIRONMENT: 'production',
      NODE_ENV: 'production',
      SMTP_HOST: 'mailpit',
      SMTP_PORT: '1025',
      SMTP_SECURE: 'false',
      MAIL_FROM: 'StockFlow <no-reply@stockflow.local>',
    });
    await expect(loadConfig()).rejects.toThrow('must not use local Mailpit');

    setEnv({
      ENVIRONMENT: 'production',
      NODE_ENV: 'production',
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_REQUIRE_TLS: 'true',
      MAIL_FROM: 'StockFlow <no-reply@example.test>',
    });
    expect((await loadConfig()).smtp.host).toBe('smtp.example.test');
  });

  it('throws a service-unavailable error when SMTP host or port is missing', async () => {
    setEnv({ SMTP_HOST: '', SMTP_PORT: '' });
    const { sendRegistrationOtp } = await loadMailer();
    await expect(sendRegistrationOtp('user@example.test', '123456')).rejects.toMatchObject({
      code: 503,
    });
    expect(nodemailerMock.createTransport).not.toHaveBeenCalled();
  });
});

describe('registration OTP email', () => {
  it('uses one reusable transporter and sends text and HTML alternatives', async () => {
    const { getTransporter, sendRegistrationOtp, verifySmtpConnection } = await loadMailer();

    expect(getTransporter()).toBe(getTransporter());
    expect(nodemailerMock.createTransport).toHaveBeenCalledTimes(1);

    await sendRegistrationOtp('User@Example.test', '381049');

    expect(transporter.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'StockFlow <no-reply@stockflow.local>',
        to: 'User@Example.test',
        subject: 'Verify your StockFlow account',
        text: expect.stringContaining('381049'),
        html: expect.stringContaining('381049'),
      }),
    );
    const message = transporter.sendMail.mock.calls[0]?.[0] as {
      text: string;
      html: string;
      from: string;
    };
    expect(message.text).toContain('5 minutes');
    expect(message.html).toContain('<strong>381049</strong>');
    expect(message.from).toBe('StockFlow <no-reply@stockflow.local>');

    await verifySmtpConnection();
    expect(transporter.verify).toHaveBeenCalledTimes(1);
    expect(nodemailerMock.createTransport).toHaveBeenCalledTimes(1);
  });

  it('propagates email delivery failures', async () => {
    transporter.sendMail.mockRejectedValueOnce(new Error('SMTP connection refused'));
    const { sendRegistrationOtp } = await loadMailer();

    await expect(sendRegistrationOtp('user@example.test', '123456')).rejects.toThrow(
      'SMTP connection refused',
    );
  });
});
