// Enterprise document type definitions and metadata
export interface DocumentTypeConfig {
  id: string;
  name: string;
  description: string;
  category: 'technical' | 'user' | 'operational' | 'business';
  icon: string;
  complexity: 'basic' | 'intermediate' | 'advanced' | 'expert';
  estimatedTime: string;
  prerequisites: string[];
  outputs: string[];
  tags: string[];
  priority: number;
  beta?: boolean;
}

export const DOCUMENT_TYPES: Record<string, DocumentTypeConfig> = {
  'release-notes': {
    id: 'release-notes',
    name: 'Release Notes',
    description:
      'Comprehensive changelog documenting new features, bug fixes, and breaking changes across versions',
    category: 'business',
    icon: '📋',
    complexity: 'basic',
    estimatedTime: '2-3 minutes',
    prerequisites: ['Codebase history', 'Version control'],
    outputs: [
      'Chronological changelog',
      'Breaking changes summary',
      'Feature highlights',
    ],
    tags: ['changelog', 'versioning', 'releases'],
    priority: 1,
  },

  'application-overview': {
    id: 'application-overview',
    name: 'Application Overview',
    description:
      'High-level architectural overview covering system purpose, core modules, and key functionality',
    category: 'technical',
    icon: '🏗️',
    complexity: 'intermediate',
    estimatedTime: '3-5 minutes',
    prerequisites: ['Source code structure', 'Main application files'],
    outputs: ['Architecture summary', 'Module breakdown', 'Technology stack'],
    tags: ['architecture', 'overview', 'onboarding'],
    priority: 2,
  },

  'api-documentation': {
    id: 'api-documentation',
    name: 'API Documentation',
    description:
      'Enterprise-grade REST API documentation with OpenAPI 3.0 compliance, including endpoints, schemas, and examples',
    category: 'technical',
    icon: '🔌',
    complexity: 'expert',
    estimatedTime: '5-8 minutes',
    prerequisites: [
      'API endpoints detected',
      'Route definitions',
      'Request/response schemas',
    ],
    outputs: [
      'OpenAPI specification',
      'Endpoint catalog',
      'Authentication guide',
      'Error handling',
    ],
    tags: ['api', 'rest', 'openapi', 'endpoints'],
    priority: 3,
  },

  'code-reference': {
    id: 'code-reference',
    name: 'Code Reference',
    description:
      'Comprehensive code documentation covering classes, functions, interfaces, and modules with usage examples',
    category: 'technical',
    icon: '📚',
    complexity: 'expert',
    estimatedTime: '8-12 minutes',
    prerequisites: [
      'Source code parsing',
      'Function signatures',
      'Class definitions',
    ],
    outputs: [
      'Function catalog',
      'Class hierarchy',
      'Type definitions',
      'Usage examples',
    ],
    tags: ['code', 'reference', 'functions', 'classes'],
    priority: 4,
  },

  'architecture-guide': {
    id: 'architecture-guide',
    name: 'Architecture Guide',
    description:
      'Enterprise architecture documentation following C4 model with system context, containers, and components',
    category: 'technical',
    icon: '🏛️',
    complexity: 'expert',
    estimatedTime: '10-15 minutes',
    prerequisites: [
      'System analysis',
      'Component mapping',
      'Dependency analysis',
    ],
    outputs: [
      'C4 diagrams',
      'System context',
      'Component catalog',
      'Design principles',
    ],
    tags: ['architecture', 'c4-model', 'design', 'enterprise'],
    priority: 5,
  },

  'security-guide': {
    id: 'security-guide',
    name: 'Security Guide',
    description:
      'Comprehensive security documentation covering authentication, authorization, data protection, and threat mitigation',
    category: 'operational',
    icon: '🔒',
    complexity: 'expert',
    estimatedTime: '6-10 minutes',
    prerequisites: [
      'Security implementations',
      'Authentication code',
      'Authorization logic',
    ],
    outputs: [
      'Security controls',
      'Threat model',
      'Compliance checklist',
      'Security testing',
    ],
    tags: ['security', 'authentication', 'compliance', 'owasp'],
    priority: 6,
  },

  'testing-guide': {
    id: 'testing-guide',
    name: 'Testing Guide',
    description:
      'Complete testing strategy documentation including unit, integration, and end-to-end testing approaches',
    category: 'technical',
    icon: '🧪',
    complexity: 'advanced',
    estimatedTime: '5-8 minutes',
    prerequisites: [
      'Test files detected',
      'Testing framework',
      'Coverage data',
    ],
    outputs: [
      'Testing strategy',
      'Test pyramid',
      'Coverage reports',
      'Quality gates',
    ],
    tags: ['testing', 'quality', 'automation', 'coverage'],
    priority: 7,
  },

  'deployment-guide': {
    id: 'deployment-guide',
    name: 'Deployment Guide',
    description:
      'Production deployment documentation covering CI/CD, infrastructure, monitoring, and operational procedures',
    category: 'operational',
    icon: '🚀',
    complexity: 'expert',
    estimatedTime: '8-12 minutes',
    prerequisites: [
      'Deployment configuration',
      'Infrastructure code',
      'CI/CD setup',
    ],
    outputs: [
      'Deployment procedures',
      'Infrastructure guide',
      'Monitoring setup',
      'Runbooks',
    ],
    tags: ['deployment', 'devops', 'infrastructure', 'operations'],
    priority: 8,
  },

  'user-manual': {
    id: 'user-manual',
    name: 'User Manual',
    description:
      'End-user documentation with step-by-step guides, feature explanations, and troubleshooting for application users',
    category: 'user',
    icon: '👥',
    complexity: 'intermediate',
    estimatedTime: '4-7 minutes',
    prerequisites: [
      'User interface code',
      'Public endpoints',
      'Feature implementations',
    ],
    outputs: [
      'User workflows',
      'Feature guides',
      'FAQ section',
      'Troubleshooting',
    ],
    tags: ['user-guide', 'manual', 'features', 'help'],
    priority: 9,
  },

  'developer-guide': {
    id: 'developer-guide',
    name: 'Developer Guide',
    description:
      'Comprehensive onboarding guide for new developers including setup, contribution guidelines, and coding standards',
    category: 'technical',
    icon: '💻',
    complexity: 'advanced',
    estimatedTime: '6-10 minutes',
    prerequisites: [
      'Development setup',
      'Contribution guidelines',
      'Code standards',
    ],
    outputs: [
      'Onboarding guide',
      'Development setup',
      'Contribution workflow',
      'Code standards',
    ],
    tags: ['onboarding', 'development', 'contribution', 'standards'],
    priority: 10,
  },

  troubleshooting: {
    id: 'troubleshooting',
    name: 'Troubleshooting Guide',
    description:
      'Diagnostic and problem-resolution documentation with common issues, error codes, and solution procedures',
    category: 'operational',
    icon: '🔧',
    complexity: 'advanced',
    estimatedTime: '5-8 minutes',
    prerequisites: ['Error handling code', 'Log analysis', 'Common issues'],
    outputs: [
      'Issue catalog',
      'Diagnostic procedures',
      'Resolution steps',
      'Escalation paths',
    ],
    tags: ['troubleshooting', 'diagnostics', 'support', 'issues'],
    priority: 11,
  },

  'performance-guide': {
    id: 'performance-guide',
    name: 'Performance Guide',
    description:
      'Performance optimization documentation with benchmarks, profiling data, and scaling strategies',
    category: 'technical',
    icon: '⚡',
    complexity: 'expert',
    estimatedTime: '7-11 minutes',
    prerequisites: [
      'Performance metrics',
      'Async operations',
      'Complexity analysis',
    ],
    outputs: [
      'Performance benchmarks',
      'Optimization strategies',
      'Scaling guide',
      'Monitoring',
    ],
    tags: ['performance', 'optimization', 'benchmarks', 'scaling'],
    priority: 12,
  },

  'migration-guide': {
    id: 'migration-guide',
    name: 'Migration Guide',
    description:
      'Version upgrade and migration documentation with breaking changes, compatibility matrix, and migration scripts',
    category: 'technical',
    icon: '🔄',
    complexity: 'expert',
    estimatedTime: '6-9 minutes',
    prerequisites: [
      'Version differences',
      'Deprecated features',
      'Migration requirements',
    ],
    outputs: [
      'Migration procedures',
      'Compatibility matrix',
      'Breaking changes',
      'Migration scripts',
    ],
    tags: ['migration', 'upgrade', 'compatibility', 'versioning'],
    priority: 13,
  },
};

// Helper functions for document type management
export function getDocumentTypesByCategory(
  category: DocumentTypeConfig['category']
): DocumentTypeConfig[] {
  return Object.values(DOCUMENT_TYPES).filter(
    (type) => type.category === category
  );
}

export function getDocumentTypesByComplexity(
  complexity: DocumentTypeConfig['complexity']
): DocumentTypeConfig[] {
  return Object.values(DOCUMENT_TYPES).filter(
    (type) => type.complexity === complexity
  );
}

export function getRecommendedDocumentTypes(): DocumentTypeConfig[] {
  return Object.values(DOCUMENT_TYPES)
    .filter((type) => type.priority <= 5)
    .sort((a, b) => a.priority - b.priority);
}

export function getAdvancedDocumentTypes(): DocumentTypeConfig[] {
  return Object.values(DOCUMENT_TYPES)
    .filter(
      (type) => type.complexity === 'expert' || type.complexity === 'advanced'
    )
    .sort((a, b) => a.priority - b.priority);
}

export function searchDocumentTypes(query: string): DocumentTypeConfig[] {
  const lowercaseQuery = query.toLowerCase();
  return Object.values(DOCUMENT_TYPES).filter(
    (type) =>
      type.name.toLowerCase().includes(lowercaseQuery) ||
      type.description.toLowerCase().includes(lowercaseQuery) ||
      type.tags.some((tag) => tag.toLowerCase().includes(lowercaseQuery))
  );
}

export function getDocumentType(id: string): DocumentTypeConfig | undefined {
  return DOCUMENT_TYPES[id];
}

// Categories for UI organization
export const DOCUMENT_CATEGORIES = {
  technical: {
    name: 'Technical Documentation',
    description:
      'Developer-focused documentation covering code, architecture, and implementation details',
    icon: '🔧',
    color: 'blue',
  },
  user: {
    name: 'User Documentation',
    description:
      'End-user guides and manuals for application usage and features',
    icon: '👥',
    color: 'green',
  },
  operational: {
    name: 'Operational Documentation',
    description:
      'Deployment, monitoring, and maintenance procedures for system operations',
    icon: '⚙️',
    color: 'orange',
  },
  business: {
    name: 'Business Documentation',
    description:
      'Business-oriented documentation including release notes and project overviews',
    icon: '📊',
    color: 'purple',
  },
} as const;

// Complexity levels for filtering
export const COMPLEXITY_LEVELS = {
  basic: {
    name: 'Basic',
    description: 'Quick to generate, minimal prerequisites',
    icon: '🟢',
    timeRange: '1-3 minutes',
  },
  intermediate: {
    name: 'Intermediate',
    description: 'Moderate complexity, some code analysis required',
    icon: '🟡',
    timeRange: '3-6 minutes',
  },
  advanced: {
    name: 'Advanced',
    description: 'Complex analysis, multiple code elements',
    icon: '🟠',
    timeRange: '5-10 minutes',
  },
  expert: {
    name: 'Expert',
    description: 'Comprehensive analysis, enterprise-grade output',
    icon: '🔴',
    timeRange: '8-15 minutes',
  },
} as const;
