// OTP / notification delivery. Pluggable: uses SMTP (nodemailer) for email and a
// generic HTTP gateway for SMS when configured via env; otherwise logs the code to
// the server console (dev fallback) so the flow is fully testable without a provider.

type Channel = 'email' | 'sms';

export function maskDestination(channel: Channel, dest: string): string {
  if (!dest) return '';
  if (channel === 'email') {
    const [u, d] = dest.split('@');
    return (u ? u.slice(0, 2) : '') + '***@' + (d ?? '');
  }
  return dest.length > 3 ? dest.slice(0, 2) + '****' + dest.slice(-2) : '****';
}

export async function deliverOtp(channel: Channel, destination: string, otp: string): Promise<void> {
  const text = `Urban Tax WebGIS: your one-time password is ${otp}. It expires in 10 minutes. Do not share it with anyone.`;
  try {
    if (channel === 'email' && process.env.SMTP_HOST) {
      // Optional dependency: only used if `nodemailer` is installed. The non-literal
      // specifier keeps TypeScript from requiring the module at build time.
      const spec = 'nodemailer';
      const nm: any = await import(spec).catch(() => null);
      if (nm) {
        const transport = nm.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT ?? 587),
          secure: process.env.SMTP_SECURE === 'true',
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        });
        await transport.sendMail({
          from: process.env.SMTP_FROM ?? 'no-reply@urban-tax.local',
          to: destination, subject: 'Your Urban Tax WebGIS OTP', text,
        });
        return;
      }
    }
    if (channel === 'sms' && process.env.SMS_API_URL) {
      await fetch(process.env.SMS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: destination, message: text, apiKey: process.env.SMS_API_KEY }),
      });
      return;
    }
  } catch (e) {
    console.error('[OTP] provider delivery failed, falling back to log:', (e as Error).message);
  }
  // Dev fallback — read the code from the server console.
  console.log(`[OTP][${channel}] -> ${destination}: ${otp}`);
}
