const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Order = require('./models/Order');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
const Razorpay = require('razorpay');


// Connect to MongoDB Atlas
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/smart_crop_store')
  .then(() => console.log('✅ Connected to MongoDB Database'))
  .catch((err) => console.error('❌ MongoDB Connection Error:', err));

// --- Register API ---
app.post('/api/auth/register', async (req, res) => {
  try {
    const { mobile, password } = req.body;
    if (typeof mobile !== 'string' || !/^\d{10}$/.test(mobile)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existingUser = await User.findOne({ mobile });
    if (existingUser) {
      return res.status(400).json({ error: 'User already registered with this mobile number.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({ mobile, password: hashedPassword });
    await newUser.save();
    res.status(201).json({ message: 'Account registered successfully in Database!' });
  } catch (err) {
    console.error('Register error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'User already registered with this mobile number.' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Server error during registration.' });
  }
});

// --- Login API ---
app.post('/api/auth/login', async (req, res) => {
  try {
    const { mobile, password } = req.body;
    if (typeof mobile !== 'string' || !/^\d{10}$/.test(mobile)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    }
    if (typeof password !== 'string' || password.length < 1) {
      return res.status(400).json({ error: 'Please enter your password.' });
    }

    const user = await User.findOne({ mobile });
    if (!user) {
      return res.status(400).json({ error: 'User not found. Please register first.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Incorrect password.' });
    }

    res.status(200).json({ message: 'Successfully logged in!', mobile: user.mobile });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

app.post('/api/assistant/voice', (req, res) => {
  const { transcript, language = 'en' } = req.body || {};
  if (typeof transcript !== 'string' || !transcript.trim() || transcript.length > 500) {
    return res.status(400).json({ error: 'Please provide a voice question under 500 characters.' });
  }

  const text = transcript.trim().toLowerCase();
  const categories = [
    { name: 'seeds', terms: ['seed', 'విత్తన', 'बीज'] },
    { name: 'fertilizers', terms: ['fertilizer', 'pesticide', 'ఎరువ', 'పురుగుమందు', 'उर्वरक', 'कीटनाशक'] },
    { name: 'machines', terms: ['machine', 'tractor', 'యంత్ర', 'ట్రాక్టర్', 'मशीन', 'ट्रैक्टर'] },
    { name: 'waste', terms: ['waste', 'compost', 'వ్యర్థ', 'కంపోస్ట్', 'अपशिष्ट', 'खाद'] },
  ];
  const category = categories.find(({ terms }) => terms.some((term) => text.includes(term)))?.name || null;
  const replies = {
    en: {
      greeting: 'Hello! Ask me about seeds, fertilizers, farm machines, or farm-waste products.',
      category: `Opening the ${category} category for you.`,
      help: 'You can ask about seeds, fertilizers, machines, waste products, or product prices.',
    },
    te: {
      greeting: 'నమస్కారం! విత్తనాలు, ఎరువులు, వ్యవసాయ యంత్రాలు లేదా వ్యర్థ ఉత్పత్తుల గురించి అడగండి.',
      category: `${category} విభాగాన్ని మీ కోసం తెరుస్తున్నాను.`,
      help: 'విత్తనాలు, ఎరువులు, యంత్రాలు, వ్యర్థ ఉత్పత్తులు లేదా వాటి ధరల గురించి అడగండి.',
    },
    hi: {
      greeting: 'नमस्ते! बीज, उर्वरक, कृषि मशीनों या कृषि अपशिष्ट उत्पादों के बारे में पूछें।',
      category: `आपके लिए ${category} श्रेणी खोल रहा हूं।`,
      help: 'आप बीज, उर्वरक, मशीन, अपशिष्ट उत्पाद या उनकी कीमतों के बारे में पूछ सकते हैं।',
    },
  };
  const locale = replies[language] ? language : 'en';
  const isGreeting = /\b(hi|hello|hey)\b/.test(text)
    || ['नमस्ते', 'హలో'].some((term) => text.includes(term));
  const isPriceQuestion = ['price', 'cost', 'rate', 'ధర', 'कीमत'].some((term) => text.includes(term));
  const reply = isGreeting
    ? replies[locale].greeting
    : category
      ? replies[locale].category
      : isPriceQuestion
        ? locale === 'te'
          ? 'ప్రతి ఉత్పత్తి ధర దాని కార్డులో చూపబడుతుంది.'
          : locale === 'hi'
            ? 'हर उत्पाद की कीमत उसके कार्ड पर दिखाई गई है।'
            : 'Each product card shows its current price.'
        : replies[locale].help;

  res.json({ reply, category });
});

// Create Razorpay Order Route
app.post('/api/payment/create-order', async (req, res) => {
  try {
    const { amount } = req.body;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'A valid order amount is required.' });
    }
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ error: 'Online payment is not configured on the server.' });
    }

    const razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
    const options = {
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt: `receipt_${Date.now()}`
    };
    const order = await razorpayInstance.orders.create(options);
    res.status(200).json({ ...order, key: process.env.RAZORPAY_KEY_ID });
  } catch (error) {
    console.error('Payment order error:', error);
    res.status(error?.statusCode || 500).json({
      error: 'Failed to create Razorpay order',
      details: error?.error?.description || error?.message || 'Unknown error',
    });
  }
});

// --- Checkout / Order API ---
app.post('/api/orders/checkout', async (req, res) => {
  try {
    const { mobile, items, totalAmount, paymentMethod } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty.' });
    }

    const newOrder = new Order({
      mobile: mobile || 'Guest User',
      items,
      totalAmount,
      paymentMethod,
      status: paymentMethod === 'razorpay' ? 'Paid via Razorpay' : 'Pending (COD)'
    });

    await newOrder.save();
    res.status(201).json({ success: true, message: 'Order successfully saved to database!' });
  } catch (err) {
    res.status(500).json({ error: 'Server error processing checkout.' });
  }
});
app.get('/', (req, res) => {
  res.send('Smart Crop Backend is running successfully!');
});

app.listen(PORT, () => console.log(`🚀 Backend Server running on port ${PORT}`));