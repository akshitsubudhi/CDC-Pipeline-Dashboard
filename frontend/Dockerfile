FROM node:20-alpine

WORKDIR /app

# Copy dependency manifests
COPY package.json ./
RUN npm install

# Copy source tree
COPY . .

# Compile static distribution bundle
RUN npm run build

EXPOSE 5173

# Run Vite preview server configured for docker host and port 5173
CMD ["npm", "run", "preview", "--", "--port", "5173", "--host", "0.0.0.0"]
