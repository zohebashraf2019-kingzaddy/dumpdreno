// Vercel serverless function: emails quote requests to DUMPD via Resend.
// Set these in Vercel → Project → Settings → Environment Variables:
//   RESEND_API_KEY   – from resend.com
//   QUOTE_TO_EMAIL   – where leads go (DUMPD's inbox)
//   QUOTE_FROM_EMAIL – optional, a verified sender (defaults to onboarding@resend.dev)
// If not configured, the site automatically falls back to "Text it to DUMPD".

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { RESEND_API_KEY, QUOTE_TO_EMAIL, QUOTE_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !QUOTE_TO_EMAIL) return res.status(503).json({ error: 'Email not configured' });

  const d = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (!d.name || !d.phone || !d.details) return res.status(400).json({ error: 'Missing fields' });

  const rows = [
    ['Name', d.name], ['Phone', d.phone], ['Email', d.email], ['Area / ZIP', d.area],
    ['Job type', d.jobType], ['Timing', d.timing], ['Contact via', d.contactPref],
    ['Online estimate', d.estimate || '—'], ['Details', d.details],
  ];
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px">
    <h2 style="background:#000;color:#9BE22A;padding:16px;margin:0">🚛 New DUMPD Quote Request</h2>
    <table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) =>
      `<tr><td style="padding:10px;border-bottom:1px solid #eee;font-weight:bold;width:150px">${k}</td><td style="padding:10px;border-bottom:1px solid #eee">${esc(v)}</td></tr>`).join('')}
    </table>
    <p style="color:#666;font-size:12px">Sent from the DUMPD website quote form.</p></div>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: QUOTE_FROM_EMAIL || 'DUMPD Website <onboarding@resend.dev>',
        to: QUOTE_TO_EMAIL.split(',').map(s => s.trim()),
        reply_to: d.email || undefined,
        subject: `New quote: ${d.name} — ${d.jobType || 'Junk removal'} (${d.area || 'Reno/Sparks'})`,
        html,
      }),
    });
    if (!r.ok) return res.status(502).json({ error: 'Email failed' });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
}
