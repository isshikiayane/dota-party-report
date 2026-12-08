FROM node:22-alpine
WORKDIR /app
COPY steam-friends.mjs ./
ENV HOST=0.0.0.0 PORT=9000
EXPOSE 9000
USER node
CMD ["node", "steam-friends.mjs"]
