const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { mkdir, appendFile } = require('node:fs/promises');
const fastify = require('fastify')({
  logger: true,
  bodyLimit: 10 * 1024 // макс 10 кб
});
const fastifyStatic = require('@fastify/static');

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.jsonl');

fastify.register(fastifyStatic, { // статік файли з паблік
  root: PUBLIC_DIR
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]+$/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

fastify.post('/api/contact', async (request, reply) => {
  const body = request.body;

  if (!isPlainObject(body)) {
    return reply.code(400).send({
      ok: false,
      error: 'Request body must be a JSON object.'
    });
  }

  const { name, email, subject, message, phone } = body;

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' || // перевірка типів полів
    typeof subject !== 'string' ||
    typeof message !== 'string'
  ) {
    return reply.code(400).send({
      ok: false,
      error: 'Fields name, email, subject, and message must be strings.'
    });
  }

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const trimmedSubject = subject.trim();
  const trimmedMessage = message.trim();

  if (!trimmedName || trimmedName.length > 100) { //довжина і порожні значення
    return reply.code(400).send({
      ok: false,
      error: 'Name is required and must be at most 100 characters.'
    });
  }

  if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_REGEX.test(trimmedEmail)) {
    return reply.code(400).send({
      ok: false,
      error: 'A valid email address is required.'
    });
  }

  if (!trimmedSubject || trimmedSubject.length > 150) {
    return reply.code(400).send({
      ok: false,
      error: 'Subject is required and must be at most 150 characters.'
    });
  }

  if (!trimmedMessage || trimmedMessage.length > 2000) {
    return reply.code(400).send({
      ok: false,
      error: 'Message is required and must be at most 2000 characters.'
    });
  }

  let trimmedPhone = '';
  if (phone !== undefined && phone !== null) { //перевірка поля телефону
    if (typeof phone !== 'string') {
      return reply.code(400).send({
        ok: false,
        error: 'Phone must be a string.'
      });
    }

    trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0) {
      if (trimmedPhone.length > 30 || !PHONE_REGEX.test(trimmedPhone)) {
        return reply.code(400).send({
          ok: false,
          error: 'Phone may only contain +, digits, spaces, (, ), and -.'
        });
      }
    }
  }

  const record = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    name: trimmedName,
    email: trimmedEmail,
    subject: trimmedSubject,
    message: trimmedMessage,
    phone: trimmedPhone
  };

  try {
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(FEEDBACK_FILE, JSON.stringify(record) + '\n', 'utf8');

    return reply.code(201).send({
      ok: true,
      message: 'Feedback saved locally.',
      id: record.id
    });
  } catch (err) {
    request.log.error(err, 'Failed to write feedback to file');
    return reply.code(500).send({
      ok: false,
      error: 'Internal server error. Please try again later.'
    });
  }
});

const start = async () => { //сам сервер на порті і хості
  try {
    await fastify.listen({ host: '0.0.0.0', port: 3000 });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();