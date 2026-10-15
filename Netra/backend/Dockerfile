# Dockerfile for Node.js Application
FROM node:20.10-alpine
WORKDIR /usr/src/app
COPY . .
RUN npm install
EXPOSE 3000
CMD ["node", "app.js"]
