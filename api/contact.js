const types = new Set(['Geospatial & Data Visualization', 'Scientific Design & Illustration',
  'Thesis Cover', 'Animation & Motion', 'Science Communication', 'Other']);
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
function validEmail(value) {
  return typeof value === 'string' && value.length <= 254 && emailPattern.test(value);
}

module.exports = async function contact(req, res) {
  const env = process.env;
  const recipient = env.CONTACT_TO_EMAIL || 'geostephenakinremi@gmail.com';
  res.setHeader('Cache-Control', 'no-store');
  const error = validEmail(recipient)
    ? 'Your message didn’t send. Please try again, or email us directly at ' + recipient + '.'
    : 'Your message didn’t send. Please try again.';
  const reject = (code, reason = error) => res.status(code).json({error: reason});
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return reject(405);
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return reject(415);
  if (req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.headers.host) return reject(403); }
    catch { return reject(403); }
  }
  if (Number(req.headers['content-length']) > 32768) return reject(413);
  let data;
  try { data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch { return reject(400); }
  if (!data || typeof data !== 'object' || data.website || Array.isArray(data)) return reject(400);
  const {name, email, type, field = '', message} = data;
  if (![name, email, field, message].every(v => typeof v === 'string') ||
      !name.trim() || name.length > 120 || !validEmail(email.trim()) || !types.has(type) ||
      field.length > 160 || message.trim().length < 10 || message.length > 5000) {
    return reject(422, 'Please check your name, email, project type and message.');
  }
  if (!env.RESEND_API_KEY || !validEmail(recipient) || !validEmail(env.CONTACT_FROM_EMAIL)) return reject(503);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: {Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({from: env.CONTACT_FROM_EMAIL, to: [recipient],
        reply_to: email.trim(), subject: 'Akin Visuals enquiry — ' + type,
        text: [name.trim(), email.trim(), type, field.trim(), '', message.trim()].join('\n')})
    });
    const receipt = await response.json();
    if (!response.ok || !receipt.id) return reject(502);
    return res.status(200).json({sent: true});
  } catch {
    return reject(503);
  }
};
