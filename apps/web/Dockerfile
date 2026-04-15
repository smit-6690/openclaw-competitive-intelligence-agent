FROM node:22-alpine
WORKDIR /app
COPY package.json tsconfig.base.json ./
COPY apps/web ./apps/web
RUN npm install
RUN npm run build --workspace @openclaw/web
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace", "@openclaw/web"]
