const nodemailer = require("nodemailer");
const emailconfig = require("../models/emailconfig"); // Adjust the path as necessary
const fs = require("fs");
const path = require("path");

async function sendEmail(to, html, subject) {
  try {
    // Fetch email configuration from the database
    const config = await emailconfig.findOne();
    console.log(config);
    if (!config) {
      throw new Error("Email configuration not found!");
    }
    // Create a reusable transporter object using the default SMTP transport
    let transporter = await nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure, // true for 465, false for other ports
      auth: {
        user: config.auth_user,
        pass: config.auth_password,
      },
      tls: {
        rejectUnauthorized: config.tls_rejectUnauthorized,
      },
    });
    // Send mail with defined transport object
    let info = await transporter.sendMail({
      from: config.senderAddress, // sender address
      to: to, // list of receivers
      subject: subject, // Subject line
      // text: text, // plain text body
      html: html, // html body
    });
    console.log("Message sent: %s", info.messageId);
    return info;
  } catch (error) {
    console.error("Failed to send email:", error);
    throw error;
  }
}

function readTemplateFile(templatePath) {
  try {
    // Calculate the absolute path based on the caller's location and provided relative path
    const fullPath = path.join(__dirname, "../emailservice/html", templatePath);
    return fs.readFileSync(fullPath, "utf8");
  } catch (error) {
    console.error("Error reading template file:", error);
    throw new Error("Failed to read template file.");
  }
}

module.exports = { sendEmail, readTemplateFile };
