FROM node:22-alpine
WORKDIR /app
COPY package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN npm install
RUN npm run db:generate --workspace @openclaw/api
RUN npm run build --workspace @openclaw/shared && npm run build --workspace @openclaw/api
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@openclaw/api"]
