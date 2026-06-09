require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '25kb' })); // Parse JSON bodies
app.use(express.static(__dirname)); // Serve static files from current directory

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const cleanHeader = (value = '') => String(value).replace(/[\r\n]+/g, ' ').trim();

// Configure Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

app.get('/healthz', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// API Endpoint to handle contact form submission
app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, phone, service, budget, msg } = req.body;

    if (!name || !email || !msg) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.error('Email service is not configured. Set EMAIL_USER and EMAIL_PASS.');
      return res.status(500).json({ error: 'Email service is not configured.' });
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone || 'Not provided');
    const safeService = escapeHtml(service || 'General Inquiry');
    const safeBudget = escapeHtml(budget || 'Not applicable/Not selected');
    const safeMessage = escapeHtml(msg).replace(/\n/g, '<br>');
    const headerName = cleanHeader(name);
    const headerService = cleanHeader(service || 'General Inquiry');

    // Build the email content
    const mailOptions = {
      from: `"${headerName}" <${process.env.EMAIL_USER}>`, // Send via authenticated email
      replyTo: email, // Direct replies back to the user
      to: process.env.RECEIVER_EMAIL || process.env.EMAIL_USER,
      subject: `New Lead: ${headerService} from ${headerName}`,
      html: `
        <h2>New Contact Form Submission</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        <p><strong>Phone:</strong> ${safePhone}</p>
        <p><strong>Service Required:</strong> ${safeService}</p>
        <p><strong>Budget Range:</strong> ${safeBudget}</p>
        <h3>Project Brief:</h3>
        <p>${safeMessage}</p>
      `
    };

    // Send the email
    await transporter.sendMail(mailOptions);
    console.log(`Email successfully sent for inquiry from ${name}`);

    return res.status(200).json({ message: 'Email sent successfully!' });
  } catch (error) {
    console.error('Error sending email:', error);
    return res.status(500).json({ error: 'Failed to send email. Please try again later.' });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
