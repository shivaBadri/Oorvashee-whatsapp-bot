import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { findProductByCode } from './productService.js';
import { sendTextMessage, sendImageMessage } from './whatsappService.js';

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'oorvasi_verify_123';
const WEBSITE_URL =
  process.env.WEBSITE_URL ||
  'https://oorvashee-arz7zp4y6-risenexts-projects.vercel.app';

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Oorvasi WhatsApp Bot API Running',
    website: WEBSITE_URL,
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Test product code in browser
app.get('/test/:code', (req, res) => {
  const code = req.params.code;
  const product = findProductByCode(code);

  if (!product) {
    return res.status(404).json({
      status: 'not_found',
      message: 'Product code not found',
      code: code.toUpperCase(),
    });
  }

  return res.status(200).json({
    status: 'success',
    product,
  });
});

// Meta webhook verification
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verified successfully');
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
});

// WhatsApp incoming messages
app.post('/webhook', async (req, res) => {
  try {
    const body = req.body;
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

    if (!message) {
      return res.sendStatus(200);
    }

    const from = message.from;
    const text = message?.text?.body?.trim();

    if (!from || !text) {
      return res.sendStatus(200);
    }

    console.log(`Incoming message from ${from}: ${text}`);

    const lowerText = text.toLowerCase();
    const isGreeting = ['hi', 'hello', 'hey', 'menu', 'start'].includes(lowerText);

    if (isGreeting) {
      await sendTextMessage(
        from,
        `Hi 👋 Welcome to Oorvasi Sarees.\n\nPlease send your Saree Code to get product details instantly.\n\nExample: ORV001\n\nWebsite: ${WEBSITE_URL}`
      );

      return res.sendStatus(200);
    }

    const product = findProductByCode(text);

    if (!product) {
      await sendTextMessage(
        from,
        'Sorry, we could not find this saree code.\n\nPlease check the code and send again.\n\nExample: ORV001'
      );

      return res.sendStatus(200);
    }

    const productCaption = `✨ Oorvasi Sarees ✨\n\nProduct Code: ${product.code}\nProduct Name: ${product.name}\nPrice: ₹${product.price}\n\n🛍 View Product & Order:\n${product.productLink}`;

    if (product.imageUrl) {
      await sendImageMessage(from, product.imageUrl, productCaption);
    } else {
      await sendTextMessage(from, productCaption);
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error?.response?.data || error.message);
    return res.sendStatus(200);
  }
});

app.listen(PORT, () => {
  console.log(`Oorvasi WhatsApp Bot running on port ${PORT}`);
});