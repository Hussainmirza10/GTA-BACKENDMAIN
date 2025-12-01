#!/bin/bash

# Quick Start Script for Backend Server (Linux/Mac)

echo "========================================"
echo "GTA AUTOS Backend Server"
echo "========================================"
echo ""

# Navigate to script directory
cd "$(dirname "$0")"

echo "[1/4] Checking Node.js..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed!"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi
node --version
echo ""

echo "[2/4] Installing dependencies..."
npm install
if [ $? -ne 0 ]; then
    echo "ERROR: Failed to install dependencies!"
    exit 1
fi
echo ""

echo "[3/4] Creating upload directories..."
mkdir -p uploads/{cars,products,blogs,forum,profile,general}
echo ""

echo "[4/4] Starting server..."
echo ""
echo "========================================"
echo "Server starting on http://localhost:5000"
echo "Press Ctrl+C to stop the server"
echo "========================================"
echo ""

npm run dev

