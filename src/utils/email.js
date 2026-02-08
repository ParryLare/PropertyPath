const nodemailer = require('nodemailer');
const { logger } = require('./logger');

// Create email transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Send email function
const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || '"PropertyPath" <noreply@propertypath.com>',
      to,
      subject,
      text,
      html
    });

    logger.info(`Email sent: ${info.messageId}`);
    return info;
  } catch (error) {
    logger.error('Email sending failed:', error);
    throw error;
  }
};

// Email templates
const emailTemplates = {
  welcome: (name) => ({
    subject: 'Welcome to PropertyPath!',
    html: `
      <h1>Welcome ${name}!</h1>
      <p>Thank you for joining PropertyPath. Start building your property investment portfolio today.</p>
      <p>Get started by:</p>
      <ul>
        <li>Adding your existing properties</li>
        <li>Setting your investment goals</li>
        <li>Connecting with professionals</li>
      </ul>
    `
  }),

  propertyAdded: (propertyAddress) => ({
    subject: 'Property Added to Portfolio',
    html: `
      <h2>Property Successfully Added</h2>
      <p>Your property at <strong>${propertyAddress}</strong> has been added to your portfolio.</p>
      <p>You can now track its performance and manage documents.</p>
    `
  }),

  connectionRequest: (professionalName, userFirst Name) => ({
    subject: 'New Connection Request',
    html: `
      <h2>New Connection Request</h2>
      <p>${userName} has requested to connect with you on PropertyPath.</p>
      <p>Login to review and respond to this request.</p>
    `
  }),

  documentShared: (documentName, sharedBy) => ({
    subject: 'Document Shared With You',
    html: `
      <h2>New Document Shared</h2>
      <p>${sharedBy} has shared a document with you: <strong>${documentName}</strong></p>
      <p>Login to PropertyPath to view it.</p>
    `
  })
};

module.exports = {
  sendEmail,
  emailTemplates
};
