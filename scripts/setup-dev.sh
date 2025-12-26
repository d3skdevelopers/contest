#!/bin/bash

# D3SK Developers Platform - Development Setup Script
# This script sets up the development environment

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "╔══════════════════════════════════════════════════════════╗"
echo "║     D3SK Developers Platform - Setup Script              ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# Check if running as root
if [ "$EUID" -eq 0 ]; then 
  echo -e "${YELLOW}⚠️  Warning: Running as root is not recommended.${NC}"
  read -p "Continue anyway? (y/N): " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi

# Function to print colored messages
print_message() {
  echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
  echo -e "${YELLOW}[!]${NC} $1"
}

print_error() {
  echo -e "${RED}[✗]${NC} $1"
}

# Check for required tools
check_requirements() {
  echo "Checking system requirements..."
  
  # Check Node.js
  if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version | cut -d'v' -f2)
    NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)
    if [ $NODE_MAJOR -ge 18 ]; then
      print_message "Node.js $NODE_VERSION detected"
    else
      print_error "Node.js 18+ is required (found $NODE_VERSION)"
      exit 1
    fi
  else
    print_error "Node.js is not installed"
    exit 1
  fi
  
  # Check npm
  if command -v npm &> /dev/null; then
    print_message "npm detected"
  else
    print_error "npm is not installed"
    exit 1
  fi
  
  # Check Docker
  if command -v docker &> /dev/null; then
    print_message "Docker detected"
    
    # Check if Docker is running
    if docker info &> /dev/null; then
      print_message "Docker daemon is running"
    else
      print_error "Docker daemon is not running"
      print_warning "Please start Docker and run this script again"
      exit 1
    fi
  else
    print_warning "Docker is not installed. Some features will not work."
    read -p "Continue without Docker? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      exit 1
    fi
  fi
  
  # Check Docker Compose
  if command -v docker-compose &> /dev/null; then
    print_message "Docker Compose detected"
  else
    print_warning "Docker Compose is not installed"
  fi
  
  print_message "All requirements satisfied"
}

# Setup environment variables
setup_env() {
  echo -e "\nSetting up environment variables..."
  
  if [ ! -f .env ]; then
    if [ -f .env.example ]; then
      cp .env.example .env
      print_message "Created .env file from .env.example"
      
      # Generate secrets
      if command -v openssl &> /dev/null; then
        # Generate NEXTAUTH_SECRET
        NEXTAUTH_SECRET=$(openssl rand -base64 32)
        sed -i.bak "s|your-nextauth-secret-key-here-change-in-production|$NEXTAUTH_SECRET|" .env
        
        # Generate database password
        DB_PASSWORD=$(openssl rand -base64 16 | tr -dc 'a-zA-Z0-9' | head -c 16)
        sed -i.bak "s|password|$DB_PASSWORD|" .env
        
        print_message "Generated secure secrets"
      else
        print_warning "openssl not found, using default secrets (change in production!)"
      fi
    else
      print_error ".env.example not found"
      exit 1
    fi
  else
    print_message ".env file already exists"
  fi
}

# Install dependencies
install_deps() {
  echo -e "\nInstalling dependencies..."
  
  if [ -f package.json ]; then
    npm install
    if [ $? -eq 0 ]; then
      print_message "npm dependencies installed"
    else
      print_error "Failed to install npm dependencies"
      exit 1
    fi
  else
    print_error "package.json not found"
    exit 1
  fi
}

# Setup database
setup_database() {
  echo -e "\nSetting up database..."
  
  # Start Docker services if Docker is available
  if command -v docker &> /dev/null && docker info &> /dev/null; then
    echo "Starting Docker services..."
    
    if [ -f docker-compose.yml ]; then
      docker-compose up -d
      if [ $? -eq 0 ]; then
        print_message "Docker services started"
        
        # Wait for PostgreSQL to be ready
        echo "Waiting for PostgreSQL to be ready..."
        for i in {1..30}; do
          if docker-compose exec postgres pg_isready -U postgres &> /dev/null; then
            print_message "PostgreSQL is ready"
            break
          fi
          if [ $i -eq 30 ]; then
            print_warning "PostgreSQL is taking too long to start"
          fi
          sleep 2
        done
      else
        print_warning "Failed to start Docker services"
      fi
    else
      print_warning "docker-compose.yml not found"
    fi
  else
    print_warning "Skipping Docker setup"
  fi
  
  # Setup Prisma
  echo "Setting up Prisma..."
  if [ -f prisma/schema.prisma ]; then
    # Generate Prisma client
    npx prisma generate
    if [ $? -eq 0 ]; then
      print_message "Prisma client generated"
    else
      print_error "Failed to generate Prisma client"
      exit 1
    fi
    
    # Push database schema
    echo "Pushing database schema..."
    npx prisma db push
    if [ $? -eq 0 ]; then
      print_message "Database schema pushed"
    else
      print_error "Failed to push database schema"
      exit 1
    fi
  else
    print_error "Prisma schema not found"
    exit 1
  fi
}

# Seed database
seed_database() {
  echo -e "\nSeeding database..."
  
  read -p "Do you want to seed the database with sample data? (Y/n): " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Nn]$ ]]; then
    print_message "Skipping database seeding"
    return
  fi
  
  npm run db:seed
  if [ $? -eq 0 ]; then
    print_message "Database seeded successfully"
  else
    print_warning "Database seeding failed or partially completed"
  fi
}

# Create admin user manually
create_admin_user() {
  echo -e "\nCreating admin user..."
  
  read -p "Do you want to create an admin user? (Y/n): " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Nn]$ ]]; then
    print_message "Skipping admin user creation"
    return
  fi
  
  echo "Admin user will be created with the following credentials:"
  echo "  Email: admin@d3skdevelopers.com"
  echo "  Alias: admin_lion"
  echo ""
  read -p "Press Enter to continue or Ctrl+C to cancel..."
  
  # Check if user already exists
  if npx tsx -e "
    import { PrismaClient } from '@prisma/client';
    const prisma = new PrismaClient();
    
    async function checkAdmin() {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@d3skdevelopers.com' }
      });
      if (admin) {
        console.log('Admin user already exists');
        process.exit(0);
      } else {
        process.exit(1);
      }
    }
    
    checkAdmin().catch(() => process.exit(1));
  " &> /dev/null; then
    print_message "Admin user already exists"
    return
  fi
  
  # Create admin user
  if npx tsx -e "
    import { PrismaClient } from '@prisma/client';
    const prisma = new PrismaClient();
    
    async function createAdmin() {
      try {
        const admin = await prisma.user.create({
          data: {
            email: 'admin@d3skdevelopers.com',
            name: 'Admin User',
            animalAlias: 'admin_lion',
            bio: 'System administrator',
            isAdmin: true,
            adminLevel: 3,
            acceptedTermsAt: new Date(),
            acceptedPrivacyAt: new Date(),
          }
        });
        console.log('Admin user created successfully');
        console.log('Email: admin@d3skdevelopers.com');
        console.log('Alias: admin_lion');
        process.exit(0);
      } catch (error) {
        console.error('Failed to create admin user:', error);
        process.exit(1);
      }
    }
    
    createAdmin();
  "; then
    print_message "Admin user created successfully"
  else
    print_warning "Failed to create admin user"
  fi
}

# Build the application
build_app() {
  echo -e "\nBuilding the application..."
  
  npm run build
  if [ $? -eq 0 ]; then
    print_message "Application built successfully"
  else
    print_error "Build failed"
    exit 1
  fi
}

# Display setup completion
show_completion() {
  echo -e "\n${GREEN}══════════════════════════════════════════════════════════${NC}"
  echo -e "${GREEN}            Setup Completed Successfully!                ${NC}"
  echo -e "${GREEN}══════════════════════════════════════════════════════════${NC}"
  echo ""
  echo -e "${BLUE}Next Steps:${NC}"
  echo "  1. Start the development server:"
  echo -e "     ${YELLOW}npm run dev${NC}"
  echo ""
  echo "  2. Open your browser and visit:"
  echo -e "     ${YELLOW}http://localhost:3000${NC}"
  echo ""
  echo "  3. Default admin credentials:"
  echo -e "     ${YELLOW}Email: admin@d3skdevelopers.com${NC}"
  echo -e "     ${YELLOW}Alias: admin_lion${NC}"
  echo ""
  echo "  4. To stop Docker services:"
  echo -e "     ${YELLOW}npm run docker:down${NC}"
  echo ""
  echo -e "${BLUE}Development Commands:${NC}"
  echo "  • Start dev server:    npm run dev"
  echo "  • Run tests:           npm test"
  echo "  • Open Prisma Studio:  npm run db:studio"
  echo "  • Reset database:      npm run db:reset"
  echo "  • View logs:           docker-compose logs -f"
  echo ""
  echo -e "${BLUE}Need Help?${NC}"
  echo "  • Check README.md for detailed documentation"
  echo "  • Visit: https://github.com/d3skdevelopers/contest"
  echo ""
}

# Main execution
main() {
  check_requirements
  setup_env
  install_deps
  setup_database
  seed_database
  create_admin_user
  build_app
  show_completion
}

# Run main function
main