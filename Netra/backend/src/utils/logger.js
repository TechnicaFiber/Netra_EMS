const winston = require("winston");
const DailyRotateFile = require("winston-daily-rotate-file");
const path = require("path");
const fs = require("fs");

const logDir = path.join(__dirname, "../../logs");

if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const logger = winston.createLogger({
  level: "info",

  format: winston.format.combine(
    winston.format.timestamp({
      format: "YYYY-MM-DD HH:mm:ss",
    }),

    winston.format.errors({ stack: true }),

    winston.format.printf(
      ({ timestamp, level, message, stack }) => {
        return `${timestamp} [${level.toUpperCase()}]: ${
          stack || message
        }`;
      }
    )
  ),

  transports: [
    new winston.transports.Console(),

    new DailyRotateFile({
      filename: path.join(
        logDir,
        "backend-%DATE%.log"
      ),

      datePattern: "YYYY-MM-DD",

      zippedArchive: true,

      maxSize: "25m",

      maxFiles: "30d",
    }),
  ],
});

module.exports = logger;