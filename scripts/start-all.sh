#!/bin/bash
set -e

echo "Starting HDO PRO SERVICES..."

# Start API server in background
PORT=8080 pnpm --filter @workspace/api-server run dev &
API_PID=$!

# Start frontend
PORT=25643 BASE_PATH=/ pnpm --filter @workspace/hdo-pro run dev &
FRONTEND_PID=$!

# Wait for both
wait $API_PID $FRONTEND_PID
