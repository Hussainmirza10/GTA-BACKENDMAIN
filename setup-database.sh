#!/bin/bash

# Setup Database Script for Linux/Mac
# This script runs the complete database schema

echo "========================================"
echo "GTA AUTOS Database Setup"
echo "========================================"
echo ""

# Database connection details
DB_HOST=localhost
DB_PORT=5432
DB_NAME=GTA
DB_USER=postgres
DB_PASSWORD=hussain@123
SQL_FILE=migrations/complete_schema.sql

echo "Connecting to database: $DB_NAME"
echo "User: $DB_USER"
echo ""

# Set password for PostgreSQL
export PGPASSWORD=$DB_PASSWORD

# Run the SQL file
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -f $SQL_FILE

if [ $? -eq 0 ]; then
    echo ""
    echo "========================================"
    echo "Database setup completed successfully!"
    echo "========================================"
else
    echo ""
    echo "========================================"
    echo "Database setup failed!"
    echo "Please check the error messages above."
    echo "========================================"
fi

# Unset password
unset PGPASSWORD

