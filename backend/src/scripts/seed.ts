import { PrismaClient } from '../generated/prisma';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting to seed the database...');

  // Clear existing data
  await prisma.message.deleteMany();
  await prisma.chat.deleteMany();
  await prisma.repository.deleteMany();

  // Create sample repositories
  const repositories = await Promise.all([
    prisma.repository.create({
      data: {
        name: 'Project Alpha',
        description: 'Main application repository with TypeScript and React',
        url: 'https://github.com/example/project-alpha',
        type: 'github',
        language: 'TypeScript',
        size: 15728640, // ~15MB
        lastSync: new Date(),
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Project Beta',
        description: 'API backend service built with Python and FastAPI',
        url: 'https://github.com/example/project-beta',
        type: 'github',
        language: 'Python',
        size: 8388608, // ~8MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Smart Analytics',
        description: 'Data analytics and machine learning pipeline',
        url: 'https://github.com/example/smart-analytics',
        type: 'github',
        language: 'Python',
        size: 25165824, // ~24MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Mobile App',
        description: 'React Native mobile application',
        url: 'https://github.com/example/mobile-app',
        type: 'github',
        language: 'JavaScript',
        size: 12582912, // ~12MB
        lastSync: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Documentation Site',
        description: 'Static documentation site built with Next.js',
        type: 'local',
        language: 'MDX',
        size: 2097152, // ~2MB
        lastSync: new Date(),
      },
    }),
    prisma.repository.create({
      data: {
        name: 'E-commerce Platform',
        description:
          'Full-stack e-commerce solution with microservices architecture',
        url: 'https://github.com/example/ecommerce-platform',
        type: 'github',
        language: 'JavaScript',
        size: 45097152, // ~43MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 6), // 6 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Machine Learning Toolkit',
        description: 'Collection of ML utilities and pre-trained models',
        url: 'https://bitbucket.org/example/ml-toolkit',
        type: 'bitbucket',
        language: 'Python',
        size: 67108864, // ~64MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 12), // 12 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'DevOps Scripts',
        description:
          'Collection of automation scripts for deployment and monitoring',
        type: 'local',
        language: 'Shell',
        size: 1048576, // ~1MB
        lastSync: new Date(Date.now() - 1000 * 60 * 15), // 15 minutes ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Legacy System Migration',
        description: 'Tools and scripts for migrating legacy systems to cloud',
        url: 'https://github.com/example/legacy-migration',
        type: 'github',
        language: 'Java',
        size: 87654321, // ~83MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 48), // 2 days ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'UI Component Library',
        description: 'Reusable React components with Storybook documentation',
        url: 'https://github.com/example/ui-components',
        type: 'github',
        language: 'TypeScript',
        size: 18874368, // ~18MB
        lastSync: new Date(Date.now() - 1000 * 60 * 45), // 45 minutes ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Database Migrations',
        description: 'SQL migration scripts and database schema management',
        type: 'local',
        language: 'SQL',
        size: 5242880, // ~5MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 3), // 3 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'API Gateway',
        description:
          'Microservices API gateway with rate limiting and authentication',
        url: 'https://github.com/example/api-gateway',
        type: 'github',
        language: 'Go',
        size: 31457280, // ~30MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 8), // 8 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Monitoring Dashboard',
        description: 'Real-time monitoring and alerting dashboard with Grafana',
        url: 'https://bitbucket.org/example/monitoring-dashboard',
        type: 'bitbucket',
        language: 'JavaScript',
        size: 23592960, // ~22.5MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 4), // 4 hours ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Security Audit Tools',
        description:
          'Automated security scanning and vulnerability assessment tools',
        type: 'local',
        language: 'Python',
        size: 14680064, // ~14MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 24 * 3), // 3 days ago
      },
    }),
    prisma.repository.create({
      data: {
        name: 'Customer Portal',
        description:
          'Self-service customer portal with billing and support features',
        url: 'https://github.com/example/customer-portal',
        type: 'github',
        language: 'Vue.js',
        size: 28311552, // ~27MB
        lastSync: new Date(Date.now() - 1000 * 60 * 60 * 1), // 1 hour ago
        isActive: false, // This one is inactive
      },
    }),
  ]);

  console.log(`✅ Created ${repositories.length} repositories`);

  // Create a sample chat with Project Alpha
  const chat = await prisma.chat.create({
    data: {
      title: 'Documentation Questions',
      repositoryId: repositories[0].id,
    },
  });

  // Create sample messages
  const messages = await Promise.all([
    prisma.message.create({
      data: {
        chatId: chat.id,
        content:
          'Hi! Can you help me understand the authentication flow in this project?',
        role: 'USER',
      },
    }),
    prisma.message.create({
      data: {
        chatId: chat.id,
        content:
          "I'd be happy to help! Based on the Project Alpha repository, the authentication flow uses JWT tokens. The main authentication logic is handled in the auth middleware. Would you like me to explain the specific steps?",
        role: 'ASSISTANT',
      },
    }),
    prisma.message.create({
      data: {
        chatId: chat.id,
        content:
          'Yes, please provide more details about the JWT implementation.',
        role: 'USER',
      },
    }),
  ]);

  console.log(`✅ Created 1 chat with ${messages.length} messages`);

  console.log('🎉 Database seeding completed!');
  console.log('\nSeeded data:');
  console.log(`- ${repositories.length} repositories`);
  console.log(`- 1 chat`);
  console.log(`- ${messages.length} messages`);
  console.log('\nRepository breakdown:');
  console.log(
    `- GitHub: ${repositories.filter((r) => r.type === 'github').length}`
  );
  console.log(
    `- Bitbucket: ${repositories.filter((r) => r.type === 'bitbucket').length}`
  );
  console.log(
    `- Local: ${repositories.filter((r) => r.type === 'local').length}`
  );
  console.log(
    `- Languages: ${[...new Set(repositories.map((r) => r.language))].join(', ')}`
  );
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
