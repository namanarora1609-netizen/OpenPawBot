FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npm run build
ENV PORT=8799
EXPOSE 8799
CMD ["node", "server/index.js"]
