const util = require("util");
const logger = require("./logger");

console.log = (...args) => {
  logger.info(util.format(...args));
};

console.error = (...args) => {
  logger.error(util.format(...args));
};

console.warn = (...args) => {
  logger.warn(util.format(...args));
};

console.info = (...args) => {
  logger.info(util.format(...args));
};

console.debug = (...args) => {
  logger.debug(util.format(...args));
};