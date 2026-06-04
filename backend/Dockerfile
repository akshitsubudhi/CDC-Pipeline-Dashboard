FROM golang:1.22-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY go.mod go.sum* ./
RUN go mod download

# Copy source tree
COPY . .

# Compile Go server binary named "server"
RUN CGO_ENABLED=0 GOOS=linux go build -o server cmd/server/main.go

# Production Final Stage
FROM alpine:latest

RUN apk --no-cache add ca-certificates curl

WORKDIR /root/

# Copy compiled binary from builder stage
COPY --from=builder /app/server .

EXPOSE 8080

CMD ["./server"]
